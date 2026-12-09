//! Request guard (CSRF + DNS rebinding) applied to every launcher route.
//! Copy of the logic in `src-tauri/src/server.rs` (the launcher is a separate crate).

use crate::settings;

/// - `Host` must be `127.0.0.1:<port>` or `localhost:<port>`.
/// - `Sec-Fetch-Site`, when present, must be `same-origin` or `none`; exception: GET/HEAD
///   top-level navigation (`Sec-Fetch-Mode: navigate`, dest `document`/absent) to a non-`/api/` path
///   (OAuth redirect back from accounts.spotify.com only receives embedded static files).
/// - Non-GET/HEAD methods require an allowed `Origin` (absent = rejected).
/// - `GET /api/migrate` without `Origin` requires `Sec-Fetch-Site: same-origin`.
/// - A present `Origin` must always match the app origin.
pub fn request_allowed(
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
    if path_only == "/api/migrate" && origin.is_none() && sec_fetch_site.map(str::trim) != Some("same-origin") {
        return false;
    }
    true
}

pub fn header_value(request: &tiny_http::Request, name: &'static str) -> Option<String> {
    request
        .headers()
        .iter()
        .find(|h| h.field.equiv(name))
        .map(|h| h.value.as_str().to_string())
}

/// Port of `BIND_ADDR` (`host:port`).
pub fn bind_port(bind_addr: &str) -> u16 {
    bind_addr.rsplit(':').next().and_then(|p| p.parse().ok()).unwrap_or(5173)
}

#[cfg(test)]
mod tests {
    use super::*;

    const P: u16 = 5173;
    const HOST: Option<&str> = Some("127.0.0.1:5173");
    const ORIGIN: Option<&str> = Some("http://127.0.0.1:5173");

    #[test]
    fn rejects_foreign_host() {
        assert!(!request_allowed("GET", "/", Some("evil.example:5173"), None, None, None, None, P));
        assert!(!request_allowed("GET", "/", None, None, None, None, None, P));
        assert!(request_allowed("GET", "/", Some("localhost:5173"), None, None, None, None, P));
    }

    #[test]
    fn rejects_cross_site_post_and_requires_origin() {
        assert!(!request_allowed("POST", "/api/shutdown", HOST, Some("http://evil.example"), Some("cross-site"), None, None, P));
        assert!(!request_allowed("POST", "/api/shutdown", HOST, None, Some("same-origin"), None, None, P));
        assert!(!request_allowed("POST", "/api/window/show", HOST, None, None, None, None, P));
        assert!(request_allowed("POST", "/api/window/show", HOST, ORIGIN, None, None, None, P));
        assert!(request_allowed("POST", "/api/remote/state", HOST, ORIGIN, Some("same-origin"), None, None, P));
    }

    #[test]
    fn localhost_origin_accepted_for_localhost_host() {
        let host = Some("localhost:5173");
        assert!(request_allowed("POST", "/api/window/show", host, Some("http://localhost:5173"), None, None, None, P));
        assert!(!request_allowed("POST", "/api/window/show", host, Some("http://localhost:9999"), None, None, None, P));
    }

    #[test]
    fn migrate_requires_same_origin_proof() {
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, None, None, None, P));
        assert!(!request_allowed("GET", "/api/migrate", HOST, None, Some("cross-site"), None, None, P));
        assert!(request_allowed("GET", "/api/migrate", HOST, None, Some("same-origin"), None, None, P));
    }

    #[test]
    fn allows_top_level_navigation_to_static_paths_only() {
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
    fn initial_page_get_allowed() {
        assert!(request_allowed("GET", "/", HOST, None, Some("none"), None, None, P));
        assert!(request_allowed("GET", "/api/health", HOST, None, None, None, None, P));
    }
}
