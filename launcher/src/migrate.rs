//! One-shot, in-memory hand-over of the page's settings between window hosts
//! (Chrome profile <-> WebView2 profile have separate localStorage).

use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const MAX_BODY: usize = 2 * 1024 * 1024;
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
}
