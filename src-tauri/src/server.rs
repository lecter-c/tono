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

/// `/api/update/check`: runs on its own thread so a slow network never stalls the page server.
fn spawn_update_check(app: AppHandle, request: tiny_http::Request) {
    std::thread::spawn(move || {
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
    std::thread::spawn(move || {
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
    for request in server.incoming_requests() {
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

    #[test]
    fn app_url_matches_bind_addr() {
        assert_eq!(APP_URL, format!("http://{BIND_ADDR}"));
    }
}
