//! One-shot, in-memory hand-over of the page's settings between window hosts
//! (Chrome profile <-> WebView2 profile have separate localStorage).

use std::path::Path;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime};

pub const MAX_BODY: usize = 8 * 1024 * 1024;
pub const TTL: Duration = Duration::from_secs(10 * 60);

pub struct MigrateStore {
    slot: Mutex<Option<(String, Instant)>>,
}

impl MigrateStore {
    pub const fn new() -> Self {
        Self { slot: Mutex::new(None) }
    }

    pub fn put_at(&self, body: String, now: Instant) {
        if let Ok(mut s) = self.slot.lock() {
            *s = Some((body, now));
        }
    }

    /// Returns the stored body once (and clears it) unless it is older than `TTL`.
    pub fn take_at(&self, now: Instant) -> Option<String> {
        let (body, at) = self.slot.lock().ok()?.take()?;
        (now.saturating_duration_since(at) <= TTL).then_some(body)
    }

    pub fn put(&self, body: String) {
        self.put_at(body, Instant::now());
    }

    pub fn take(&self) -> Option<String> {
        self.take_at(Instant::now())
    }
}

pub static STORE: MigrateStore = MigrateStore::new();

/// File the old launcher leaves (`%LOCALAPPDATA%\Tono\pending-migrate.json`) when the user
/// moves to the installed app: its settings payload, picked up once on the first start.
pub const PENDING_FILE: &str = "pending-migrate.json";

/// Files older than this are discarded without being loaded (stale leftovers).
pub const PENDING_MAX_AGE: Duration = Duration::from_secs(60 * 60);

/// Loads `<dir>/pending-migrate.json` into `store` and always deletes the file.
/// Returns true when a payload was loaded.
pub fn load_pending(dir: &Path, store: &MigrateStore) -> bool {
    let path = dir.join(PENDING_FILE);
    let Ok(meta) = std::fs::metadata(&path) else {
        return false;
    };
    let fresh = meta
        .modified()
        .ok()
        .and_then(|m| SystemTime::now().duration_since(m).ok())
        .is_none_or(|age| age <= PENDING_MAX_AGE);
    let body = std::fs::read_to_string(&path).ok();
    let _ = std::fs::remove_file(&path);
    match body {
        Some(b) if fresh && !b.trim().is_empty() && b.len() <= MAX_BODY => {
            store.put(b);
            true
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn read_once() {
        let s = MigrateStore::new();
        let t0 = Instant::now();
        assert_eq!(s.take_at(t0), None);
        s.put_at("{\"a\":1}".into(), t0);
        assert_eq!(s.take_at(t0 + Duration::from_secs(5)).as_deref(), Some("{\"a\":1}"));
        assert_eq!(s.take_at(t0 + Duration::from_secs(6)), None);
    }

    #[test]
    fn expires_after_ttl_and_is_cleared() {
        let s = MigrateStore::new();
        let t0 = Instant::now();
        s.put_at("x".into(), t0);
        assert_eq!(s.take_at(t0 + TTL + Duration::from_secs(1)), None);
        assert_eq!(s.take_at(t0), None);
        s.put_at("y".into(), t0);
        assert_eq!(s.take_at(t0 + TTL).as_deref(), Some("y"));
    }

    #[test]
    fn newer_put_replaces_older() {
        let s = MigrateStore::new();
        let t0 = Instant::now();
        s.put_at("old".into(), t0);
        s.put_at("new".into(), t0);
        assert_eq!(s.take_at(t0).as_deref(), Some("new"));
    }

    fn temp_dir(tag: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("tono_pending_{tag}_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn pending_file_is_loaded_once_and_deleted() {
        let dir = temp_dir("ok");
        std::fs::write(dir.join(PENDING_FILE), "{\"format\":\"tono-migrate\"}").unwrap();
        let s = MigrateStore::new();
        assert!(load_pending(&dir, &s));
        assert!(!dir.join(PENDING_FILE).exists());
        assert_eq!(s.take().as_deref(), Some("{\"format\":\"tono-migrate\"}"));
        assert!(!load_pending(&dir, &s));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn missing_or_empty_pending_file_loads_nothing() {
        let dir = temp_dir("empty");
        let s = MigrateStore::new();
        assert!(!load_pending(&dir, &s));
        std::fs::write(dir.join(PENDING_FILE), "  ").unwrap();
        assert!(!load_pending(&dir, &s));
        assert!(!dir.join(PENDING_FILE).exists());
        assert_eq!(s.take(), None);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn stale_pending_file_is_deleted_but_not_loaded() {
        let dir = temp_dir("stale");
        let path = dir.join(PENDING_FILE);
        std::fs::write(&path, "{}").unwrap();
        let old = SystemTime::now() - PENDING_MAX_AGE - Duration::from_secs(60);
        std::fs::File::options().write(true).open(&path).unwrap().set_modified(old).unwrap();
        let s = MigrateStore::new();
        assert!(!load_pending(&dir, &s));
        assert!(!path.exists());
        assert_eq!(s.take(), None);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
