#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rust_embed::Embed;
use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::io::Read;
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

#[derive(Deserialize)]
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

pub fn sanitize_asset_path(raw_url: &str) -> String {
    let path_only = raw_url.split('?').next().unwrap_or("/");
    let trimmed = path_only.trim_start_matches('/');
    if trimmed.is_empty() || trimmed.contains("..") {
        return "index.html".to_string();
    }
    trimmed.to_string()
}

fn cleanup_old_binary() {
    if let Ok(exe) = env::current_exe() {
        let old = PathBuf::from(format!("{}.old", exe.display()));
        if old.exists() {
            let _ = fs::remove_file(old);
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

    let download_url = release
        .assets
        .iter()
        .find(|a| a.name.eq_ignore_ascii_case("Tono.exe") || a.name.to_lowercase().ends_with(".exe"))
        .map(|a| a.browser_download_url.clone());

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

fn perform_self_update() -> Result<(), String> {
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

    let current_exe =
        env::current_exe().map_err(|e| format!("Çalışan dosya yolu bulunamadı: {e}"))?;
    let new_exe = PathBuf::from(format!("{}.new", current_exe.display()));
    let old_exe = PathBuf::from(format!("{}.old", current_exe.display()));

    fs::write(&new_exe, &bytes).map_err(|e| format!("Geçici dosya yazılamadı: {e}"))?;
    if old_exe.exists() {
        let _ = fs::remove_file(&old_exe);
    }
    fs::rename(&current_exe, &old_exe)
        .map_err(|e| format!("Mevcut sürüm yedeklenemedi: {e}"))?;
    if let Err(e) = fs::rename(&new_exe, &current_exe) {
        // Rollback on failure
        let _ = fs::rename(&old_exe, &current_exe);
        return Err(format!("Yeni sürüm yerleştirilemedi: {e}"));
    }

    // Spawn the newly swapped binary; it will retry bind briefly after we exit
    let _ = Command::new(&current_exe).arg("--relaunch").spawn();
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
    cleanup_old_binary();

    let is_relaunch = env::args().any(|a| a == "--relaunch");

    if !is_relaunch && is_already_running() {
        launch_app_window(APP_URL);
        return;
    }

    let server = match bind_server_with_retry(is_relaunch) {
        Ok(s) => s,
        Err(_) => {
            launch_app_window(APP_URL);
            return;
        }
    };

    if !is_relaunch {
        thread::spawn(|| {
            thread::sleep(Duration::from_millis(160));
            launch_app_window(APP_URL);
        });
    }

    for request in server.incoming_requests() {
        let url = request.url().to_string();
        let method = request.method().clone();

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

        if method == Method::Post && url == "/api/shutdown" {
            let _ = request.respond(Response::from_string("bye").with_status_code(StatusCode(200)));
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
}
