//! Small helpers shared with the old launcher: config dir and request-origin validation.

use std::path::PathBuf;

/// `%LOCALAPPDATA%\Tono` (None when the variable is missing). Same folder as the old launcher,
/// so the WebView2 profile (`WebView2` subfolder) and its localStorage are shared.
pub fn config_dir() -> Option<PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA")?;
    if base.is_empty() {
        return None;
    }
    Some(PathBuf::from(base).join("Tono"))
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

    #[test]
    fn origin_check() {
        let app = "http://127.0.0.1:5173";
        assert!(origin_allowed(None, app));
        assert!(origin_allowed(Some("http://127.0.0.1:5173"), app));
        assert!(!origin_allowed(Some("http://evil.example"), app));
        assert!(!origin_allowed(Some("http://127.0.0.1:5174"), app));
        assert!(!origin_allowed(Some("null"), app));
    }

    #[test]
    fn config_dir_ends_with_tono() {
        if let Some(d) = config_dir() {
            assert!(d.ends_with("Tono"));
        }
    }
}
