#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod guard;
mod migrate;
mod remote;
mod settings;
mod smtc;
mod tray;
mod window;

use remote::RemoteBus;
use rust_embed::Embed;
use serde::{Deserialize, Serialize};
use std::env;
use std::ffi::OsString;
use std::fs;
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::thread;
use std::time::Duration;
use tiny_http::{Header, Method, Response, Server, StatusCode};

const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
const BIND_ADDR: &str = "127.0.0.1:5173";
const APP_URL: &str = "http://127.0.0.1:5173";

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

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    html_url: Option<String>,
    body: Option<String>,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize, Clone)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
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

fn parse_semver(raw: &str) -> (u64, u64, u64) {
    let clean = raw
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V')
        .split('-')
        .next()
        .unwrap_or("0.0.0");
    let mut parts = clean.split('.').map(|s| s.parse::<u64>().unwrap_or(0));
    let major = parts.next().unwrap_or(0);
    let minor = parts.next().unwrap_or(0);
    let patch = parts.next().unwrap_or(0);
    (major, minor, patch)
}

pub fn is_newer_version(latest: &str, current: &str) -> bool {
    parse_semver(latest) > parse_semver(current)
}

pub fn is_valid_pe_binary(bytes: &[u8]) -> bool {
    bytes.len() >= 64 * 1024 && bytes.starts_with(b"MZ")
}

/// The self-update only ever swaps in an asset named exactly `Tono.exe` (never another `.exe`,
/// e.g. the Tauri installer that is published next to it).
fn pick_launcher_asset(assets: &[GitHubAsset]) -> Option<&GitHubAsset> {
    assets.iter().find(|a| a.name.eq_ignore_ascii_case("Tono.exe"))
}

/// The installer of the new Tauri app: an asset whose name ends with `-setup.exe`.
fn pick_setup_asset(assets: &[GitHubAsset]) -> Option<&GitHubAsset> {
    assets.iter().find(|a| a.name.to_lowercase().ends_with("-setup.exe"))
}

/// Download URLs are used as returned by the GitHub API, but only over https from GitHub hosts.
fn is_trusted_download_url(url: &str) -> bool {
    url.starts_with("https://github.com/")
}

fn fetch_successor_setup() -> Result<Option<GitHubAsset>, String> {
    let repo = github_repo();
    if repo.is_empty() || repo.starts_with("OWNER/") {
        return Ok(None);
    }
    let release: GitHubRelease = ureq::get(&format!("https://api.github.com/repos/{repo}/releases/latest"))
        .set("User-Agent", &format!("Tono-Launcher/{APP_VERSION}"))
        .set("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(6))
        .call()
        .map_err(|e| format!("GitHub kontrolü başarısız: {e}"))?
        .into_json()
        .map_err(|e| format!("GitHub yanıtı okunamadı: {e}"))?;
    Ok(pick_setup_asset(&release.assets)
        .filter(|a| is_trusted_download_url(&a.browser_download_url))
        .cloned())
}

/// Downloads the Tauri installer to `%TEMP%` and starts it passively (`/P`) with restart (`/R`:
/// the new app opens when done). The same flags `tauri-plugin-updater` uses for NSIS.
fn install_successor() -> Result<(), String> {
    let asset = fetch_successor_setup()?.ok_or_else(|| "Yeni Tono kurulum dosyası bulunamadı.".to_string())?;
    let resp = ureq::get(&asset.browser_download_url)
        .set("User-Agent", &format!("Tono-Launcher/{APP_VERSION}"))
        .timeout(Duration::from_secs(180))
        .call()
        .map_err(|e| format!("Kurulum dosyası indirilemedi: {e}"))?;
    let mut bytes = Vec::with_capacity(8 * 1024 * 1024);
    resp.into_reader()
        .take(200 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("İndirme akışı kesildi: {e}"))?;
    if !is_valid_pe_binary(&bytes) {
        return Err("İndirilen dosya geçerli bir kurulum dosyası değil.".into());
    }
    let safe_name: String = asset
        .name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    let path = env::temp_dir().join(safe_name);
    fs::write(&path, &bytes).map_err(|e| classify_io_error("Kurulum dosyası yazılamadı", &path, &e))?;
    Command::new(&path)
        .args(["/P", "/R"])
        .spawn()
        .map_err(|e| format!("Kurulum başlatılamadı: {e}"))?;
    Ok(())
}

pub fn sanitize_asset_path(raw_url: &str) -> String {
    let path_only = raw_url.split('?').next().unwrap_or("/");
    let trimmed = path_only.trim_start_matches('/');
    if trimmed.is_empty() || trimmed.contains("..") {
        return "index.html".to_string();
    }
    trimmed.to_string()
}

pub fn sibling_path(base: &Path, suffix: &str) -> PathBuf {
    let mut os = OsString::from(base.as_os_str());
    os.push(suffix);
    PathBuf::from(os)
}

pub fn classify_io_error(context: &str, path: &Path, err: &std::io::Error) -> String {
    let code = err.raw_os_error();
    let detail = match err.kind() {
        ErrorKind::NotFound => "Dosya veya klasör bulunamadı",
        ErrorKind::PermissionDenied => "Erişim reddedildi (antivirüs veya yazma izni engelliyor olabilir)",
        _ if code == Some(32) || code == Some(33) => "Dosya başka bir süreç tarafından kullanılıyor",
        _ => "G/Ç hatası",
    };
    format!("{context} ({detail}) [{}]: {err}", path.display())
}

fn append_update_log(target_exe: &Path, message: &str) {
    let log_path = target_exe
        .parent()
        .map(|p| p.join("tono-update.log"))
        .unwrap_or_else(|| PathBuf::from("tono-update.log"));
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(log_path) {
        let _ = writeln!(f, "{message}");
    }
}

fn cleanup_old_binary() {
    if let Ok(exe) = env::current_exe() {
        for suffix in [".old", ".new", ".updater.exe"] {
            let candidate = sibling_path(&exe, suffix);
            if candidate.exists() {
                let _ = fs::remove_file(candidate);
            }
        }
    }
}

fn is_already_running() -> bool {
    let url = format!("{APP_URL}/api/health");
    ureq::get(&url)
        .timeout(Duration::from_millis(350))
        .call()
        .is_ok()
}

fn find_chromium_browser() -> Option<PathBuf> {
    let program_files = env::var("ProgramFiles").unwrap_or_else(|_| r"C:\Program Files".into());
    let program_files_x86 =
        env::var("ProgramFiles(x86)").unwrap_or_else(|_| r"C:\Program Files (x86)".into());
    let local_app_data = env::var("LOCALAPPDATA").unwrap_or_default();

    let candidates = [
        format!(r"{program_files}\Google\Chrome\Application\chrome.exe"),
        format!(r"{program_files_x86}\Google\Chrome\Application\chrome.exe"),
        format!(r"{local_app_data}\Google\Chrome\Application\chrome.exe"),
        format!(r"{program_files_x86}\Microsoft\Edge\Application\msedge.exe"),
        format!(r"{program_files}\Microsoft\Edge\Application\msedge.exe"),
        format!(r"{program_files}\BraveSoftware\Brave-Browser\Application\brave.exe"),
        format!(r"{local_app_data}\BraveSoftware\Brave-Browser\Application\brave.exe"),
    ];

    candidates
        .into_iter()
        .map(PathBuf::from)
        .find(|p| p.is_file())
}

fn launch_app_window(url: &str) {
    if let Some(browser) = find_chromium_browser() {
        let _ = Command::new(browser)
            .arg(format!("--app={url}"))
            .arg("--window-size=1280,820")
            .spawn();
    } else {
        // Fallback: open default OS browser
        let _ = Command::new("cmd").args(["/C", "start", "", url]).spawn();
    }
}

fn fetch_latest_release() -> Result<UpdateCheckResponse, String> {
    let repo = github_repo();
    if repo.is_empty() || repo.starts_with("OWNER/") {
        return Ok(UpdateCheckResponse {
            current_version: APP_VERSION.to_string(),
            latest_version: APP_VERSION.to_string(),
            update_available: false,
            release_url: None,
            download_url: None,
            release_notes: None,
        });
    }

    let api_url = format!("https://api.github.com/repos/{repo}/releases/latest");
    let resp = ureq::get(&api_url)
        .set("User-Agent", &format!("Tono-Launcher/{APP_VERSION}"))
        .set("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(6))
        .call()
        .map_err(|e| format!("GitHub kontrolü başarısız: {e}"))?;

    let release: GitHubRelease = resp
        .into_json()
        .map_err(|e| format!("GitHub yanıtı okunamadı: {e}"))?;

    let latest_clean = release
        .tag_name
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V')
        .to_string();

    let download_url = pick_launcher_asset(&release.assets).map(|a| a.browser_download_url.clone());

    let update_available =
        is_newer_version(&latest_clean, APP_VERSION) && download_url.is_some();

    Ok(UpdateCheckResponse {
        current_version: APP_VERSION.to_string(),
        latest_version: latest_clean,
        update_available,
        release_url: release.html_url,
        download_url,
        release_notes: release.body,
    })
}

pub fn swap_binary_with_backup(
    target: &Path,
    new_exe: &Path,
    old_exe: &Path,
    retry_attempts: usize,
    retry_delay: Duration,
) -> Result<(), String> {
    if !target.is_file() {
        return Err(format!(
            "Mevcut uygulama dosyası bulunamadı [{}]",
            target.display()
        ));
    }
    if !new_exe.is_file() {
        return Err(format!(
            "İndirilen yeni sürüm dosyası bulunamadı [{}]",
            new_exe.display()
        ));
    }
    if old_exe.exists() {
        fs::remove_file(old_exe)
            .map_err(|e| classify_io_error("Önceki yedek silinemedi", old_exe, &e))?;
    }

    let mut last_err: Option<std::io::Error> = None;
    for attempt in 0..retry_attempts.max(1) {
        match fs::rename(target, old_exe) {
            Ok(()) => {
                last_err = None;
                break;
            }
            Err(e) => {
                let code = e.raw_os_error();
                let transient = e.kind() == ErrorKind::PermissionDenied
                    || code == Some(32)
                    || code == Some(33);
                last_err = Some(e);
                if !transient || attempt + 1 >= retry_attempts.max(1) {
                    break;
                }
                thread::sleep(retry_delay);
            }
        }
    }
    if let Some(e) = last_err {
        return Err(classify_io_error("Mevcut sürüm yedeklenemedi", target, &e));
    }

    if let Err(e) = fs::rename(new_exe, target) {
        let _ = fs::rename(old_exe, target);
        return Err(classify_io_error("Yeni sürüm yerleştirilemedi", target, &e));
    }

    Ok(())
}

fn run_update_worker(target: &Path, new_exe: &Path) {
    let old_exe = sibling_path(target, ".old");
    append_update_log(
        target,
        &format!("update-worker started: target={} new={}", target.display(), new_exe.display()),
    );
    thread::sleep(Duration::from_millis(220));
    match swap_binary_with_backup(target, new_exe, &old_exe, 25, Duration::from_millis(150)) {
        Ok(()) => {
            append_update_log(target, "swap succeeded, relaunching target");
            if let Err(e) = Command::new(target).arg("--relaunch").spawn() {
                append_update_log(target, &format!("relaunch failed: {e}; rolling back"));
                let _ = fs::rename(&old_exe, target);
                let _ = Command::new(target).arg("--relaunch").spawn();
            }
        }
        Err(msg) => {
            append_update_log(target, &format!("swap failed: {msg}"));
            if target.is_file() {
                let _ = Command::new(target).arg("--relaunch").spawn();
            }
        }
    }
}

fn perform_self_update() -> Result<(), String> {
    let current_exe =
        env::current_exe().map_err(|e| format!("Çalışan dosya yolu bulunamadı: {e}"))?;
    if !current_exe.is_file() {
        let msg = format!(
            "Çalışan dosya diskte bulunamadı [{}]. Lütfen Tono'yu kapatıp son sürümü manuel indirin.",
            current_exe.display()
        );
        append_update_log(&current_exe, &msg);
        return Err(msg);
    }

    let info = fetch_latest_release()?;
    if !info.update_available {
        return Err("Yeni bir sürüm bulunamadı.".into());
    }
    let url = info
        .download_url
        .ok_or_else(|| "İndirilebilir Tono.exe dosyası bulunamadı.".to_string())?;

    let resp = ureq::get(&url)
        .set("User-Agent", &format!("Tono-Launcher/{APP_VERSION}"))
        .timeout(Duration::from_secs(60))
        .call()
        .map_err(|e| format!("Güncelleme indirilemedi: {e}"))?;

    let mut bytes = Vec::with_capacity(4 * 1024 * 1024);
    resp.into_reader()
        .take(80 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("İndirme akışı kesildi: {e}"))?;

    if !is_valid_pe_binary(&bytes) {
        return Err("İndirilen dosya geçerli bir Windows uygulaması değil.".into());
    }

    let new_exe = sibling_path(&current_exe, ".new");
    let updater_exe = sibling_path(&current_exe, ".updater.exe");

    fs::write(&new_exe, &bytes)
        .map_err(|e| classify_io_error("Geçici dosya yazılamadı", &new_exe, &e))?;
    fs::write(&updater_exe, &bytes)
        .map_err(|e| classify_io_error("Güncelleme yardımcısı yazılamadı", &updater_exe, &e))?;

    append_update_log(
        &current_exe,
        &format!("spawning update-worker for v{}", info.latest_version),
    );
    Command::new(&updater_exe)
        .arg("--update-worker")
        .arg("--target")
        .arg(&current_exe)
        .arg("--new")
        .arg(&new_exe)
        .spawn()
        .map_err(|e| format!("Güncelleme yardımcısı başlatılamadı: {e}"))?;

    Ok(())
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
        Response::from_string("Tono embedded assets not found")
            .with_status_code(StatusCode(404))
    }
}

fn bind_server_with_retry(is_relaunch: bool) -> Result<Server, String> {
    let attempts = if is_relaunch { 15 } else { 1 };
    for _ in 0..attempts {
        if let Ok(srv) = Server::http(BIND_ADDR) {
            return Ok(srv);
        }
        thread::sleep(Duration::from_millis(200));
    }
    Err(format!("Port {BIND_ADDR} dinlenemedi"))
}

fn main() {
    let args: Vec<OsString> = env::args_os().collect();
    if args.iter().any(|a| a == "--update-worker") {
        let mut target: Option<PathBuf> = None;
        let mut new_exe: Option<PathBuf> = None;
        let mut i = 1;
        while i < args.len() {
            if args[i] == "--target" && i + 1 < args.len() {
                target = Some(PathBuf::from(&args[i + 1]));
                i += 2;
            } else if args[i] == "--new" && i + 1 < args.len() {
                new_exe = Some(PathBuf::from(&args[i + 1]));
                i += 2;
            } else {
                i += 1;
            }
        }
        if let (Some(t), Some(n)) = (target, new_exe) {
            run_update_worker(&t, &n);
        }
        return;
    }

    let is_relaunch = args.iter().any(|a| a == "--relaunch");

    if !is_relaunch && is_already_running() {
        if settings::load_mode() == settings::WindowMode::Webview {
            // Ask the running instance to show its own window instead of opening Chrome.
            let _ = ureq::post(&format!("{APP_URL}/api/window/show"))
                .set("Origin", APP_URL)
                .timeout(Duration::from_secs(2))
                .send_string("");
        } else {
            launch_app_window(APP_URL);
        }
        return;
    }

    let server = match bind_server_with_retry(is_relaunch) {
        Ok(s) => s,
        Err(_) => {
            launch_app_window(APP_URL);
            return;
        }
    };

    cleanup_old_binary();

    let bus = RemoteBus::new();
    tray::start(bus.clone());
    window::init(bus.clone());

    let use_webview = window::effective_webview();
    if !is_relaunch && !use_webview {
        thread::spawn(|| {
            thread::sleep(Duration::from_millis(160));
            launch_app_window(APP_URL);
        });
    }

    // The HTTP server runs on its own thread; the main thread hosts the window event loop.
    thread::spawn(move || {
        serve(server, bus);
        tray::remove_icon();
        std::process::exit(0);
    });
    window::run(use_webview)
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
fn handle_window_api(mut request: tiny_http::Request) -> Option<tiny_http::Request> {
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
        let body = serde_json::json!({
            "mode": window::configured_mode().as_str(),
            "webviewAvailable": window::webview_available(),
        });
        let _ = request.respond(json_response(200, &body));
    } else if method == Method::Post && url == "/api/window/mode" {
        let mut body = String::new();
        let parsed = request
            .as_reader()
            .take(4 * 1024)
            .read_to_string(&mut body)
            .ok()
            .and_then(|_| settings::parse_mode_body(&body));
        match parsed {
            None => respond_status(request, 400),
            Some(mode) => {
                if mode == settings::WindowMode::Webview && !window::webview_available() {
                    respond_status(request, 409);
                } else if let Err(e) = settings::save_mode(mode) {
                    window::log(&format!("could not save launcher.json: {e}"));
                    respond_status(request, 500);
                } else if window::switch_mode(mode).is_err() {
                    respond_status(request, 409);
                } else {
                    respond_status(request, 204);
                }
            }
        }
    } else if method == Method::Post && url == "/api/window/show" {
        window::show();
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
            if let Some(dir) = settings::config_dir() {
                // For the installed Tauri app, which reads (and deletes) this file on first start.
                if let Err(e) = migrate::write_pending(&dir, &body) {
                    window::log(&format!("could not write pending-migrate.json: {e}"));
                }
            }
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

fn serve(server: Server, bus: RemoteBus) {
    let port = guard::bind_port(BIND_ADDR);
    for request in server.incoming_requests() {
        let allowed = guard::request_allowed(
            request.method().as_str(),
            request.url(),
            guard::header_value(&request, "Host").as_deref(),
            guard::header_value(&request, "Origin").as_deref(),
            guard::header_value(&request, "Sec-Fetch-Site").as_deref(),
            guard::header_value(&request, "Sec-Fetch-Mode").as_deref(),
            guard::header_value(&request, "Sec-Fetch-Dest").as_deref(),
            port,
        );
        if !allowed {
            let _ = request.respond(Response::from_string("forbidden").with_status_code(StatusCode(403)));
            continue;
        }
        let Some(mut request) = handle_window_api(request) else {
            continue;
        };
        let url = request.url().to_string();
        let method = request.method().clone();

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
            };
            let _ = request.respond(json_response(200, &body));
            continue;
        }

        if method == Method::Get && url == "/api/update/check" {
            match fetch_latest_release() {
                Ok(info) => {
                    let _ = request.respond(json_response(200, &info));
                }
                Err(_) => {
                    let fallback = UpdateCheckResponse {
                        current_version: APP_VERSION.to_string(),
                        latest_version: APP_VERSION.to_string(),
                        update_available: false,
                        release_url: None,
                        download_url: None,
                        release_notes: None,
                    };
                    let _ = request.respond(json_response(200, &fallback));
                }
            }
            continue;
        }

        if method == Method::Post && url == "/api/update/apply" {
            match perform_self_update() {
                Ok(()) => {
                    let _ = request.respond(
                        Response::from_string("ok").with_status_code(StatusCode(200)),
                    );
                    thread::sleep(Duration::from_millis(120));
                    tray::remove_icon();
                    std::process::exit(0);
                }
                Err(msg) => {
                    let _ = request.respond(
                        Response::from_string(msg).with_status_code(StatusCode(400)),
                    );
                }
            }
            continue;
        }

        if url == "/api/app/successor" || url == "/api/app/install-successor" {
            if !settings::origin_allowed(request_origin(&request).as_deref(), APP_URL) {
                respond_status(request, 403);
                continue;
            }
            if method == Method::Get && url == "/api/app/successor" {
                let body = match fetch_successor_setup() {
                    Ok(Some(a)) => serde_json::json!({ "available": true, "setupUrl": a.browser_download_url }),
                    _ => serde_json::json!({ "available": false }),
                };
                let _ = request.respond(json_response(200, &body));
            } else if method == Method::Post && url == "/api/app/install-successor" {
                match install_successor() {
                    Ok(()) => {
                        let _ = request.respond(json_response(200, &serde_json::json!({ "ok": true })));
                        thread::sleep(Duration::from_millis(300));
                        tray::remove_icon();
                        std::process::exit(0);
                    }
                    Err(error) => {
                        let _ = request.respond(json_response(
                            500,
                            &serde_json::json!({ "ok": false, "error": error }),
                        ));
                    }
                }
            } else {
                respond_status(request, 405);
            }
            continue;
        }

        if method == Method::Post && url == "/api/shutdown" {
            let _ = request.respond(Response::from_string("bye").with_status_code(StatusCode(200)));
            tray::remove_icon();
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
    fn semver_comparison_handles_prefixes_and_multidigit() {
        assert!(!is_newer_version("1.0.0", "1.0.0"));
        assert!(!is_newer_version("v1.0.0", "1.0.0"));
        assert!(is_newer_version("v1.0.1", "1.0.0"));
        assert!(is_newer_version("1.10.0", "1.2.0"));
        assert!(!is_newer_version("1.2.0", "1.10.0"));
        assert!(is_newer_version("v2.0.0-beta.1", "1.9.9"));
    }

    fn asset(name: &str) -> GitHubAsset {
        GitHubAsset {
            name: name.to_string(),
            browser_download_url: format!("https://github.com/o/r/releases/download/v1/{name}"),
        }
    }

    #[test]
    fn launcher_update_matches_only_exact_tono_exe() {
        let assets = [asset("Tono_1.5.0_x64-setup.exe"), asset("other.exe"), asset("Tono.exe.sig")];
        assert!(pick_launcher_asset(&assets).is_none());
        let assets = [asset("Tono_1.5.0_x64-setup.exe"), asset("tono.EXE"), asset("Tono.exe")];
        assert_eq!(pick_launcher_asset(&assets).unwrap().name, "tono.EXE");
        assert!(pick_launcher_asset(&[]).is_none());
    }

    #[test]
    fn successor_picks_setup_exe_only() {
        let assets = [asset("Tono.exe"), asset("latest.json"), asset("Tono_1.5.0_x64-setup.exe.sig"), asset("Tono_1.5.0_x64-setup.exe")];
        assert_eq!(pick_setup_asset(&assets).unwrap().name, "Tono_1.5.0_x64-setup.exe");
        assert!(pick_setup_asset(&[asset("Tono.exe"), asset("Tono_1.5.0_x64_en-US.msi")]).is_none());
        assert!(is_trusted_download_url("https://github.com/o/r/x"));
        assert!(!is_trusted_download_url("http://github.com/o/r/x"));
        assert!(!is_trusted_download_url("https://evil.example/github.com/"));
    }

    #[test]
    fn pe_validation_rejects_html_and_small_files() {
        assert!(!is_valid_pe_binary(b"<html>404</html>"));
        assert!(!is_valid_pe_binary(b"MZtiny"));
        let mut valid = vec![0u8; 70 * 1024];
        valid[0] = b'M';
        valid[1] = b'Z';
        assert!(is_valid_pe_binary(&valid));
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
    fn swap_binary_succeeds_across_consecutive_updates_with_spaces_and_turkish_chars() {
        let dir = env::temp_dir().join(format!("Tono Güncelleme Testi {}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let target = dir.join("Tono.exe");
        let new_exe = sibling_path(&target, ".new");
        let old_exe = sibling_path(&target, ".old");

        fs::write(&target, b"v1").unwrap();
        fs::write(&new_exe, b"v2").unwrap();
        swap_binary_with_backup(&target, &new_exe, &old_exe, 3, Duration::from_millis(10)).unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"v2");
        assert_eq!(fs::read(&old_exe).unwrap(), b"v1");

        // Second consecutive update with leftover .old present
        fs::write(&new_exe, b"v3").unwrap();
        swap_binary_with_backup(&target, &new_exe, &old_exe, 3, Duration::from_millis(10)).unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"v3");
        assert_eq!(fs::read(&old_exe).unwrap(), b"v2");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn swap_binary_reports_missing_target_and_preserves_target_if_new_missing() {
        let dir = env::temp_dir().join(format!("tono_missing_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let target = dir.join("Tono.exe");
        let new_exe = sibling_path(&target, ".new");
        let old_exe = sibling_path(&target, ".old");

        fs::write(&new_exe, b"v2").unwrap();
        let err1 = swap_binary_with_backup(&target, &new_exe, &old_exe, 1, Duration::from_millis(5)).unwrap_err();
        assert!(err1.contains("bulunamadı"));

        fs::write(&target, b"v1").unwrap();
        let _ = fs::remove_file(&new_exe);
        let err2 = swap_binary_with_backup(&target, &new_exe, &old_exe, 1, Duration::from_millis(5)).unwrap_err();
        assert!(err2.contains("yeni sürüm"));
        assert_eq!(fs::read(&target).unwrap(), b"v1");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn classify_io_error_distinguishes_not_found_permission_and_lock() {
        let p = Path::new("C:\\Tono\\Tono.exe");
        let e_nf = std::io::Error::from(ErrorKind::NotFound);
        assert!(classify_io_error("Test", p, &e_nf).contains("bulunamadı"));

        let e_perm = std::io::Error::from(ErrorKind::PermissionDenied);
        assert!(classify_io_error("Test", p, &e_perm).contains("Erişim reddedildi"));

        let e_lock = std::io::Error::from_raw_os_error(32);
        assert!(classify_io_error("Test", p, &e_lock).contains("kullanılıyor"));
    }
}
