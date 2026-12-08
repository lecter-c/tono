//! Launcher settings (`%LOCALAPPDATA%\Tono\launcher.json`) and small request validators.

use serde::Deserialize;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WindowMode {
    Chrome,
    Webview,
}

impl WindowMode {
    pub fn as_str(self) -> &'static str {
        match self {
            WindowMode::Chrome => "chrome",
            WindowMode::Webview => "webview",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        match s {
            "chrome" => Some(WindowMode::Chrome),
            "webview" => Some(WindowMode::Webview),
            _ => None,
        }
    }
}

/// `%LOCALAPPDATA%\Tono` (None when the variable is missing).
pub fn config_dir() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    if base.is_empty() {
        return None;
    }
    Some(PathBuf::from(base).join("Tono"))
}

pub fn config_path() -> Option<PathBuf> {
    config_dir().map(|d| d.join("launcher.json"))
}

/// Missing, unreadable or corrupt file -> Chrome (the default).
pub fn read_mode(path: &Path) -> WindowMode {
    let Ok(text) = fs::read_to_string(path) else {
        return WindowMode::Chrome;
    };
    serde_json::from_str::<serde_json::Value>(&text)
        .ok()
        .and_then(|v| v.get("windowMode").and_then(|m| m.as_str()).and_then(WindowMode::parse))
        .unwrap_or(WindowMode::Chrome)
}

/// Writes `windowMode`, keeping any other keys of a valid existing file.
pub fn write_mode(path: &Path, mode: WindowMode) -> io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let mut root = fs::read_to_string(path)
        .ok()
        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
        .filter(|v| v.is_object())
        .unwrap_or_else(|| serde_json::json!({}));
    root["windowMode"] = serde_json::Value::String(mode.as_str().to_string());
    fs::write(path, serde_json::to_vec_pretty(&root).unwrap_or_default())
}

pub fn load_mode() -> WindowMode {
    config_path().map(|p| read_mode(&p)).unwrap_or(WindowMode::Chrome)
}

pub fn save_mode(mode: WindowMode) -> io::Result<()> {
    let path = config_path().ok_or_else(|| io::Error::other("LOCALAPPDATA is not set"))?;
    write_mode(&path, mode)
}

#[derive(Deserialize)]
struct ModeBody {
    mode: String,
}

/// Parses `{ "mode": "chrome" | "webview" }`.
pub fn parse_mode_body(body: &str) -> Option<WindowMode> {
    serde_json::from_str::<ModeBody>(body)
        .ok()
        .and_then(|b| WindowMode::parse(&b.mode))
}

/// A request without an `Origin` header (curl, same-process tools) is allowed; one that has it
/// must come from the app's own origin.
pub fn origin_allowed(origin: Option<&str>, app_url: &str) -> bool {
    match origin {
        None => true,
        Some(o) => o.trim() == app_url,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("tono_settings_{name}_{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn missing_or_corrupt_file_means_chrome() {
        let d = tmp("missing");
        assert_eq!(read_mode(&d.join("launcher.json")), WindowMode::Chrome);
        fs::create_dir_all(&d).unwrap();
        let p = d.join("launcher.json");
        for bad in ["", "not json", "[]", r#"{"windowMode":5}"#, r#"{"windowMode":"firefox"}"#] {
            fs::write(&p, bad).unwrap();
            assert_eq!(read_mode(&p), WindowMode::Chrome, "{bad}");
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn write_then_read_roundtrip_keeps_other_keys() {
        let d = tmp("roundtrip");
        let p = d.join("sub").join("launcher.json");
        write_mode(&p, WindowMode::Webview).unwrap();
        assert_eq!(read_mode(&p), WindowMode::Webview);
        fs::write(&p, r#"{"other":1,"windowMode":"webview"}"#).unwrap();
        write_mode(&p, WindowMode::Chrome).unwrap();
        assert_eq!(read_mode(&p), WindowMode::Chrome);
        assert!(fs::read_to_string(&p).unwrap().contains("\"other\""));
        fs::write(&p, "garbage").unwrap();
        write_mode(&p, WindowMode::Webview).unwrap();
        assert_eq!(read_mode(&p), WindowMode::Webview);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn mode_body_parsing() {
        assert_eq!(parse_mode_body(r#"{"mode":"webview"}"#), Some(WindowMode::Webview));
        assert_eq!(parse_mode_body(r#"{"mode":"chrome"}"#), Some(WindowMode::Chrome));
        assert_eq!(parse_mode_body(r#"{"mode":"x"}"#), None);
        assert_eq!(parse_mode_body(r#"{}"#), None);
        assert_eq!(parse_mode_body("nope"), None);
    }

    #[test]
    fn origin_check() {
        let app = "http://127.0.0.1:5173";
        assert!(origin_allowed(None, app));
        assert!(origin_allowed(Some("http://127.0.0.1:5173"), app));
        assert!(!origin_allowed(Some("http://evil.example"), app));
        assert!(!origin_allowed(Some("http://127.0.0.1:5174"), app));
        assert!(!origin_allowed(Some("null"), app));
    }
}
