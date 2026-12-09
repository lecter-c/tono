//! Embedded localhost HTTP server: serves the built web app (rust-embed `../dist`) and the
//! `/api/*` endpoints. Ported from the old launcher (`launcher/src/main.rs`).

use crate::remote::{self, RemoteBus};
use crate::{library, migrate, settings, smtc, tray};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_updater::UpdaterExt;
use rust_embed::Embed;
use serde::Serialize;
use std::env;
use std::io::Read;
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;
use tauri::AppHandle;
use tiny_http::{Header, Method, Response, Server, StatusCode};

pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const BIND_ADDR: &str = "127.0.0.1:5173";
pub const APP_URL: &str = "http://127.0.0.1:5173";

/// Configure your GitHub repository slug here ("username/tono") or override via
/// `TONO_GITHUB_REPO` environment variable at build time or runtime.
const DEFAULT_GITHUB_REPO: &str = "lecter-c/tono";

#[derive(Embed)]
#[folder = "../dist"]
struct EmbeddedDist;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HealthResponse {
    app: &'static str,
    version: &'static str,
    repo: String,
    shell: &'static str,
    features: [&'static str; 2],
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct UpdateCheckResponse {
    current_version: String,
    latest_version: String,
    update_available: bool,
    release_url: Option<String>,
    download_url: Option<String>,
    release_notes: Option<String>,
}

fn github_repo() -> String {
    if let Ok(runtime) = env::var("TONO_GITHUB_REPO") {
        let trimmed = runtime.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if let Some(compile_time) = option_env!("TONO_GITHUB_REPO") {
        let trimmed = compile_time.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    DEFAULT_GITHUB_REPO.to_string()
}

pub fn sanitize_asset_path(raw_url: &str) -> String {
    let path_only = raw_url.split('?').next().unwrap_or("/");
    let trimmed = path_only.trim_start_matches('/');
    if trimmed.is_empty() || trimmed.contains("..") {
        return "index.html".to_string();
    }
    trimmed.to_string()
}

/// True when something answering `/api/health` as Tono already listens on the app port.
pub fn tono_already_running() -> bool {
    ureq::get(&format!("{APP_URL}/api/health"))
        .timeout(Duration::from_millis(500))
        .call()
        .ok()
        .and_then(|r| r.into_json::<serde_json::Value>().ok())
        .is_some_and(|v| v.get("app").and_then(|a| a.as_str()) == Some("tono"))
}

/// Asks an already running Tono (new app or old launcher) to show its window.
pub fn ask_running_instance_to_show() {
    let _ = ureq::post(&format!("{APP_URL}/api/window/show"))
        .set("Origin", APP_URL)
        .timeout(Duration::from_secs(2))
        .send_string("");
}

fn fallback_update_info() -> UpdateCheckResponse {
    UpdateCheckResponse {
        current_version: APP_VERSION.to_string(),
        latest_version: APP_VERSION.to_string(),
        update_available: false,
        release_url: None,
        download_url: None,
        release_notes: None,
    }
}

/// Maps the updater result onto the `/api/update/check` contract of the web app.
fn update_info(latest: Option<(&str, Option<&str>)>) -> UpdateCheckResponse {
    match latest {
        Some((version, notes)) => UpdateCheckResponse {
            current_version: APP_VERSION.to_string(),
            latest_version: version.trim_start_matches(['v', 'V']).to_string(),
            update_available: true,
            release_url: None,
            download_url: None,
            release_notes: notes.map(str::to_string),
        },
        None => fallback_update_info(),
    }
}

fn build_updater(app: &AppHandle) -> Result<tauri_plugin_updater::Updater, String> {
    app.updater_builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("Güncelleyici hazırlanamadı: {e}"))
}

fn check_update(app: &AppHandle) -> Result<Option<tauri_plugin_updater::Update>, String> {
    let updater = build_updater(app)?;
    tauri::async_runtime::block_on(updater.check())
        .map_err(|e| format!("Güncelleme kontrolü başarısız: {e}"))
}

/// Max concurrent `/api/remote/events` streams.
const MAX_SSE_STREAMS: usize = 16;
/// Max concurrent `/api/update/check` workers.
const MAX_UPDATE_CHECKS: usize = 1;

/// Max concurrent `/api/update/apply` workers.
const MAX_UPDATE_APPLY: usize = 1;

static UPDATE_CHECKS: AtomicUsize = AtomicUsize::new(0);
static UPDATE_APPLIES: AtomicUsize = AtomicUsize::new(0);

/// RAII slot in a concurrency counter; released on drop.
struct SlotGuard(&'static AtomicUsize);

impl SlotGuard {
    fn acquire(counter: &'static AtomicUsize, max: usize) -> Option<SlotGuard> {
        let previous = counter.fetch_add(1, Ordering::SeqCst);
        if previous >= max {
            counter.fetch_sub(1, Ordering::SeqCst);
            None
        } else {
            Some(SlotGuard(counter))
        }
    }
}

impl Drop for SlotGuard {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::SeqCst);
    }
}

fn header_value(request: &tiny_http::Request, name: &'static str) -> Option<String> {
    request
        .headers()
        .iter()
        .find(|h| h.field.equiv(name))
        .map(|h| h.value.as_str().to_string())
}

/// Port of `BIND_ADDR`.
fn bind_port() -> u16 {
    BIND_ADDR
        .rsplit(':')
        .next()
        .and_then(|p| p.parse().ok())
        .unwrap_or(5173)
}

/// Pure request guard (CSRF + DNS rebinding) applied to every route.
///
/// - `Host` must be `127.0.0.1:<port>` or `localhost:<port>`.
/// - `Sec-Fetch-Site`, when present, must be `same-origin` or `none`; exception: GET/HEAD
///   top-level navigation (`Sec-Fetch-Mode: navigate`, dest `document`/absent) to a non-`/api/` path.
/// - Non-GET/HEAD methods require an allowed `Origin` (absent = rejected).
/// - `GET /api/migrate` without `Origin` requires `Sec-Fetch-Site: same-origin`.
/// - A present `Origin` must always match the app origin.
fn request_allowed(
    method: &str,
    path: &str,
    host: Option<&str>,
    origin: Option<&str>,
    sec_fetch_site: Option<&str>,
    sec_fetch_mode: Option<&str>,
    sec_fetch_dest: Option<&str>,
    port: u16,
) -> bool {
    let Some(host) = host.map(str::trim) else {
        return false;
    };
    let host_ok = host.eq_ignore_ascii_case(&format!("127.0.0.1:{port}"))
        || host.eq_ignore_ascii_case(&format!("localhost:{port}"));
    if !host_ok {
        return false;
    }
    let path_only = path.split('?').next().unwrap_or("");
    let is_safe_method = method.eq_ignore_ascii_case("GET") || method.eq_ignore_ascii_case("HEAD");
    // Top-level navigations to static (non-API) paths may be cross-site (OAuth redirect back
    // from accounts.spotify.com); they only ever return embedded static files. Frames are refused.
    let top_level_nav = is_safe_method
        && !path_only.starts_with("/api/")
        && sec_fetch_mode.map(str::trim) == Some("navigate")
        && matches!(sec_fetch_dest.map(str::trim), None | Some("document"));
    if let Some(site) = sec_fetch_site {
        let site = site.trim();
        if site != "same-origin" && site != "none" && !top_level_nav {
            return false;
        }
    }
    let app_origin = format!("http://127.0.0.1:{port}");
    let alt_origin = format!("http://localhost:{port}");
    if let Some(o) = origin {
        if !settings::origin_allowed(Some(o), &app_origin) && !settings::origin_allowed(Some(o), &alt_origin) {
            return false;
        }
    }
    if !is_safe_method && origin.is_none() {
        return false;
    }
    // GET /api/migrate hands out the migration payload: without Origin (browsers omit it on
    // same-origin GET) the fetch metadata must prove a same-origin request.
    if path_only == "/api/migrate" && origin.is_none() && sec_fetch_site.map(str::trim) != Some("same-origin") {
        return false;
    }
    true
}

/// `/api/update/check`: runs on its own thread so a slow network never stalls the page server.
fn spawn_update_check(app: AppHandle, request: tiny_http::Request) {
    let Some(guard) = SlotGuard::acquire(&UPDATE_CHECKS, MAX_UPDATE_CHECKS) else {
        respond_status(request, 429);
        return;
    };
    std::thread::spawn(move || {
        let _guard = guard;
        let info = match check_update(&app) {
            Ok(update) => update_info(update.as_ref().map(|u| (u.version.as_str(), u.body.as_deref()))),
            Err(e) => {
                crate::log_line(&e);
                fallback_update_info()
            }
        };
        let _ = request.respond(json_response(200, &info));
    });
}

/// `/api/update/apply`: check + download (errors -> 500 `{ok:false,error}`), then answer
/// `{ok:true}` *before* the installer starts. On Windows `install` launches the passive NSIS
/// installer and exits the app (the installer restarts it); elsewhere we restart ourselves.
fn spawn_update_apply(app: AppHandle, request: tiny_http::Request) {
    let Some(guard) = SlotGuard::acquire(&UPDATE_APPLIES, MAX_UPDATE_APPLY) else {
        respond_status(request, 429);
        return;
    };
    std::thread::spawn(move || {
        let _guard = guard;
        let prepared = (|| -> Result<(tauri_plugin_updater::Update, Vec<u8>), String> {
            let update = check_update(&app)?.ok_or_else(|| "Yeni bir sürüm bulunamadı.".to_string())?;
            let bytes = tauri::async_runtime::block_on(update.download(|_, _| {}, || {}))
                .map_err(|e| format!("Güncelleme indirilemedi: {e}"))?;
            Ok((update, bytes))
        })();
        match prepared {
            Err(error) => {
                crate::log_line(&error);
                let _ = request.respond(json_response(500, &serde_json::json!({ "ok": false, "error": error })));
            }
            Ok((update, bytes)) => {
                let _ = request.respond(json_response(200, &serde_json::json!({ "ok": true })));
                std::thread::sleep(Duration::from_millis(150));
                match update.install(bytes) {
                    Ok(()) => app.restart(),
                    Err(e) => crate::log_line(&format!("update install failed: {e}")),
                }
            }
        }
    });
}

fn json_response<T: Serialize>(status: u16, body: &T) -> Response<std::io::Cursor<Vec<u8>>> {
    let payload = serde_json::to_vec(body).unwrap_or_else(|_| b"{}".to_vec());
    let header = Header::from_bytes("Content-Type", "application/json; charset=utf-8").unwrap();
    Response::from_data(payload)
        .with_status_code(StatusCode(status))
        .with_header(header)
}

fn serve_embedded(path: &str) -> Response<std::io::Cursor<Vec<u8>>> {
    let target = if EmbeddedDist::get(path).is_some() {
        path
    } else {
        "index.html"
    };

    if let Some(file) = EmbeddedDist::get(target) {
        let mime = mime_guess::from_path(Path::new(target))
            .first_or_octet_stream()
            .essence_str()
            .to_string();
        let ct = Header::from_bytes("Content-Type", mime.as_bytes()).unwrap();
        let cc = if target == "index.html" {
            Header::from_bytes("Cache-Control", "no-cache").unwrap()
        } else {
            Header::from_bytes("Cache-Control", "public, max-age=31536000, immutable").unwrap()
        };
        Response::from_data(file.data.into_owned())
            .with_status_code(StatusCode(200))
            .with_header(ct)
            .with_header(cc)
    } else {
        Response::from_string("Tono embedded assets not found").with_status_code(StatusCode(404))
    }
}

fn request_origin(request: &tiny_http::Request) -> Option<String> {
    request
        .headers()
        .iter()
        .find(|h| h.field.equiv("Origin"))
        .map(|h| h.value.as_str().to_string())
}

fn respond_status(request: tiny_http::Request, code: u16) {
    let _ = request.respond(Response::empty(StatusCode(code)));
}

/// Handles `/api/window/*` and `/api/migrate`. Returns the request back when it is not one of them.
///
/// In the Tauri app the window mode is fixed: `GET /api/window/mode` always reports `webview`
/// and `POST` is an accepted no-op (the page's Chrome/WebView switch has nothing to switch).
fn handle_window_api(app: &AppHandle, mut request: tiny_http::Request) -> Option<tiny_http::Request> {
    let url = request.url().to_string();
    let method = request.method().clone();
    let is_window = url == "/api/window/mode" || url == "/api/window/show";
    if !is_window && url != "/api/migrate" {
        return Some(request);
    }
    if !settings::origin_allowed(request_origin(&request).as_deref(), APP_URL) {
        respond_status(request, 403);
        return None;
    }

    if method == Method::Get && url == "/api/window/mode" {
        let body = serde_json::json!({ "mode": "webview", "webviewAvailable": true });
        let _ = request.respond(json_response(200, &body));
    } else if method == Method::Post && url == "/api/window/mode" {
        respond_status(request, 204);
    } else if method == Method::Post && url == "/api/window/show" {
        tray::show_main(app);
        respond_status(request, 204);
    } else if method == Method::Post && url == "/api/migrate" {
        let mut body = String::new();
        let read = request
            .as_reader()
            .take(migrate::MAX_BODY as u64 + 1)
            .read_to_string(&mut body);
        if read.is_err() {
            respond_status(request, 400);
        } else if body.len() > migrate::MAX_BODY {
            respond_status(request, 413);
        } else {
            migrate::STORE.put(body);
            respond_status(request, 204);
        }
    } else if method == Method::Get && url == "/api/migrate" {
        match migrate::STORE.take() {
            Some(body) => {
                let header =
                    Header::from_bytes("Content-Type", "application/json; charset=utf-8").unwrap();
                let _ = request.respond(Response::from_string(body).with_header(header));
            }
            None => respond_status(request, 204),
        }
    } else {
        respond_status(request, 405);
    }
    None
}

/// `GET/POST /api/app/autostart`. Returns the request back when the URL is not this endpoint.
fn handle_autostart(app: &AppHandle, mut request: tiny_http::Request) -> Option<tiny_http::Request> {
    let url = request.url().split('?').next().unwrap_or("").to_string();
    if url != "/api/app/autostart" {
        return Some(request);
    }
    if !settings::origin_allowed(request_origin(&request).as_deref(), APP_URL) {
        respond_status(request, 403);
        return None;
    }
    let method = request.method().clone();
    if method == Method::Get {
        let enabled = app.autolaunch().is_enabled().unwrap_or(false);
        let _ = request.respond(json_response(200, &serde_json::json!({ "enabled": enabled })));
    } else if method == Method::Post {
        let mut body = String::new();
        let enabled = request
            .as_reader()
            .take(1024)
            .read_to_string(&mut body)
            .ok()
            .and_then(|_| serde_json::from_str::<serde_json::Value>(&body).ok())
            .and_then(|v| v.get("enabled").and_then(|e| e.as_bool()));
        match enabled {
            Some(on) => {
                let manager = app.autolaunch();
                let result = if on { manager.enable() } else { manager.disable() };
                match result {
                    Ok(()) => respond_status(request, 204),
                    Err(e) => {
                        crate::log_line(&format!("autostart change failed: {e}"));
                        respond_status(request, 500);
                    }
                }
            }
            None => respond_status(request, 400),
        }
    } else {
        respond_status(request, 405);
    }
    None
}

pub fn serve(server: Server, bus: RemoteBus, app: AppHandle) {
    let port = bind_port();
    for request in server.incoming_requests() {
        let allowed = request_allowed(
            request.method().as_str(),
            request.url(),
            header_value(&request, "Host").as_deref(),
            header_value(&request, "Origin").as_deref(),
            header_value(&request, "Sec-Fetch-Site").as_deref(),
            header_value(&request, "Sec-Fetch-Mode").as_deref(),
            header_value(&request, "Sec-Fetch-Dest").as_deref(),
            port,
        );
        if !allowed {
            let _ = request.respond(Response::from_string("forbidden").with_status_code(StatusCode(403)));
            continue;
        }
        let Some(request) = handle_window_api(&app, request) else {
            continue;
        };
        let Some(mut request) = handle_autostart(&app, request) else {
            continue;
        };
        let url = request.url().to_string();
        let method = request.method().clone();

        if url.starts_with("/api/library/") {
            library::handle(app.clone(), request, APP_URL);
            continue;
        }

        if method == Method::Get && url == "/api/remote/events" {
            // Subscribers are removed when their stream thread ends, so the live count is the
            // concurrent-thread count (the accept loop is single-threaded: no race).
            if bus.subscriber_count() >= MAX_SSE_STREAMS {
                respond_status(request, 503);
                continue;
            }
            remote::serve_events(&bus, request);
            continue;
        }

        if method == Method::Post && url == "/api/remote/state" {
            let mut body = String::new();
            let parsed = request
                .as_reader()
                .take(64 * 1024)
                .read_to_string(&mut body)
                .ok()
                .and_then(|_| remote::parse_state(&body));
            match parsed {
                Some((title, artist, is_playing)) => {
                    bus.set_tooltip(remote::tooltip_for(&title, &artist, is_playing));
                    tray::update_tooltip();
                    smtc::set_state(&title, &artist, is_playing);
                    let _ = request.respond(Response::empty(StatusCode(204)));
                }
                None => {
                    let _ = request.respond(
                        Response::from_string("invalid state").with_status_code(StatusCode(400)),
                    );
                }
            }
            continue;
        }

        if method == Method::Get && url == "/api/health" {
            let body = HealthResponse {
                app: "tono",
                version: APP_VERSION,
                repo: github_repo(),
                shell: "tauri",
                features: ["nativeFiles", "autostart"],
            };
            let _ = request.respond(json_response(200, &body));
            continue;
        }

        if method == Method::Get && url == "/api/update/check" {
            spawn_update_check(app.clone(), request);
            continue;
        }

        if method == Method::Post && url == "/api/update/apply" {
            spawn_update_apply(app.clone(), request);
            continue;
        }

        if method == Method::Post && url == "/api/shutdown" {
            let _ = request.respond(Response::from_string("bye").with_status_code(StatusCode(200)));
            app.exit(0);
            break;
        }

        let clean_path = sanitize_asset_path(&url);
        let _ = request.respond(serve_embedded(&clean_path));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn update_info_maps_updater_result_to_web_contract() {
        let none = serde_json::to_value(update_info(None)).unwrap();
        assert_eq!(none["updateAvailable"], false);
        assert_eq!(none["latestVersion"], none["currentVersion"]);

        let some = serde_json::to_value(update_info(Some(("v9.9.9", Some("notlar"))))).unwrap();
        assert_eq!(some["updateAvailable"], true);
        assert_eq!(some["latestVersion"], "9.9.9");
        assert_eq!(some["releaseNotes"], "notlar");
        assert_eq!(some["currentVersion"], APP_VERSION);
    }

    #[test]
    fn asset_path_sanitizes_queries_and_traversal() {
        assert_eq!(sanitize_asset_path("/"), "index.html");
        assert_eq!(sanitize_asset_path("/callback?code=abc"), "callback");
        assert_eq!(sanitize_asset_path("/../../etc/passwd"), "index.html");
        assert_eq!(sanitize_asset_path("/assets/index.js?v=1"), "assets/index.js");
    }

    #[test]
    fn embedded_dist_contains_index_html() {
        assert!(EmbeddedDist::get("index.html").is_some());
    }

    #[test]
    fn health_payload_announces_tauri_shell() {
        let body = serde_json::to_value(HealthResponse {
            app: "tono",
            version: APP_VERSION,
            repo: String::new(),
            shell: "tauri",
            features: ["nativeFiles", "autostart"],
        })
        .unwrap();
        assert_eq!(body["app"], "tono");
        assert_eq!(body["shell"], "tauri");
        assert_eq!(body["features"], serde_json::json!(["nativeFiles", "autostart"]));
    }

    const P: u16 = 5173;
    const HOST: Option<&str> = Some("127.0.0.1:5173");
    const ORIGIN: Option<&str> = Some("http://127.0.0.1:5173");

    #[test]
    fn guard_rejects_foreign_host() {
        assert!(!request_allowed("GET", "/", Some("evil.example:5173"), None, None, None, None, P));
        assert!(!request_allowed("GET", "/api/health", Some("evil.example"), None, Some("same-origin"), None, None, P));
        assert!(!request_allowed("GET", "/", None, None, None, None, None, P));
        assert!(request_allowed("GET", "/", Some("localhost:5173"), None, None, None, None, P));
    }

    #[test]
    fn guard_accepts_localhost_origin_for_localhost_host() {
        let host = Some("localhost:5173");
        assert!(request_allowed("POST", "/api/remote/state", host, Some("http://localhost:5173"), None, None, None, P));
        assert!(!request_allowed("POST", "/api/remote/state", host, Some("http://localhost:9999"), None, None, None, P));
    }

    #[test]
    fn guard_rejects_cross_site_post() {
        assert!(!request_allowed("POST", "/api/shutdown", HOST, Some("http://evil.example"), Some("cross-site"), None, None, P));
        assert!(!request_allowed("POST", "/api/library/x", HOST, ORIGIN, Some("same-site"), None, None, P));
        assert!(!request_allowed("POST", "/api/app/autostart", HOST, Some("http://evil.example"), Some("same-origin"), None, None, P));
    }

    #[test]
    fn guard_requires_origin_for_unsafe_methods_and_migrate_get() {
        assert!(!request_allowed("POST", "/api/shutdown", HOST, None, None, None, None, P));
        assert!(!request_allowed("POST", "/api/update/apply", HOST, None, Some("same-origin"), None, None, P));
        assert!(!request_allowed("DELETE", "/api/library/x", HOST, None, None, None, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, None, None, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, Some("none"), None, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, Some("cross-site"), None, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, Some("http://evil.example"), Some("same-origin"), None, None, P));
        assert!(request_allowed("GET", "/api/migrate", HOST, None, Some("same-origin"), None, None, P));
        assert!(request_allowed("GET", "/api/migrate?x=1", HOST, None, Some("same-origin"), None, None, P));
        assert!(request_allowed("GET", "/api/migrate", HOST, ORIGIN, Some("same-origin"), None, None, P));
    }

    #[test]
    fn guard_accepts_same_origin_post_and_initial_page_get() {
        assert!(request_allowed("POST", "/api/shutdown", HOST, ORIGIN, Some("same-origin"), None, None, P));
        assert!(request_allowed("POST", "/api/remote/state", HOST, ORIGIN, None, None, None, P));
        assert!(request_allowed("GET", "/", HOST, None, Some("none"), None, None, P));
        assert!(request_allowed("GET", "/assets/index.js", HOST, None, Some("same-origin"), None, None, P));
    }

    #[test]
    fn guard_allows_top_level_navigation_to_static_paths_only() {
        let nav = Some("navigate");
        let doc = Some("document");
        assert!(request_allowed("GET", "/callback?code=x", HOST, None, Some("cross-site"), nav, doc, P));
        assert!(request_allowed("GET", "/callback?code=x", HOST, None, Some("same-site"), nav, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, Some("cross-site"), nav, doc, P));
        assert!(!request_allowed("GET", "/api/health", HOST, None, Some("cross-site"), nav, doc, P));
        assert!(!request_allowed("POST", "/api/shutdown", HOST, None, Some("cross-site"), nav, doc, P));
        assert!(!request_allowed("POST", "/callback", HOST, None, Some("cross-site"), nav, doc, P));
        assert!(!request_allowed("GET", "/", HOST, None, Some("cross-site"), nav, Some("iframe"), P));
        assert!(!request_allowed("GET", "/", HOST, None, Some("cross-site"), nav, Some("frame"), P));
        assert!(!request_allowed("GET", "/", HOST, None, Some("cross-site"), Some("no-cors"), Some("image"), P));
    }

    #[test]
    fn update_apply_slot_is_exclusive() {
        let a = SlotGuard::acquire(&UPDATE_APPLIES, MAX_UPDATE_APPLY).expect("first slot");
        assert!(SlotGuard::acquire(&UPDATE_APPLIES, MAX_UPDATE_APPLY).is_none());
        drop(a);
        assert!(SlotGuard::acquire(&UPDATE_APPLIES, MAX_UPDATE_APPLY).is_some());
    }

    #[test]
    fn slot_guard_limits_and_releases() {
        static C: AtomicUsize = AtomicUsize::new(0);
        let a = SlotGuard::acquire(&C, 1).expect("first slot");
        assert!(SlotGuard::acquire(&C, 1).is_none());
        drop(a);
        assert!(SlotGuard::acquire(&C, 1).is_some());
    }

    #[test]
    fn app_url_matches_bind_addr() {
        assert_eq!(APP_URL, format!("http://{BIND_ADDR}"));
    }
}
