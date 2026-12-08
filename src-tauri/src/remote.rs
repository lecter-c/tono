//! Remote-control event bus: tray / global hotkeys -> page (SSE), page -> tray tooltip.

use serde::Deserialize;
use std::io::Write;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tiny_http::Request;

const PING_INTERVAL: Duration = Duration::from_secs(20);
/// Windows NOTIFYICONDATAW.szTip holds 128 UTF-16 units including the terminator.
const MAX_TOOLTIP_UNITS: usize = 127;

type Subscriber = (u64, Sender<String>);

#[derive(Clone, Default)]
pub struct RemoteBus {
    subscribers: Arc<Mutex<Vec<Subscriber>>>,
    next_id: Arc<AtomicU64>,
    tooltip: Arc<Mutex<String>>,
}

impl RemoteBus {
    pub fn new() -> Self {
        let bus = Self::default();
        if let Ok(mut t) = bus.tooltip.lock() {
            *t = "Tono".to_string();
        }
        bus
    }

    #[allow(dead_code)]
    pub fn subscribe(&self) -> Receiver<String> {
        self.subscribe_tracked().1
    }

    /// Like `subscribe`, but also returns an id for `unsubscribe`.
    pub fn subscribe_tracked(&self) -> (u64, Receiver<String>) {
        let (tx, rx) = channel();
        let id = self.next_id.fetch_add(1, Ordering::SeqCst);
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.push((id, tx));
        }
        (id, rx)
    }

    pub fn unsubscribe(&self, id: u64) {
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.retain(|(sid, _)| *sid != id);
        }
    }

    /// Sends the SSE-formatted event to every subscriber, dropping dead ones.
    /// Returns the number of subscribers that received it.
    pub fn broadcast(&self, cmd: &str) -> usize {
        let payload = format_event(cmd);
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.retain(|(_, tx)| tx.send(payload.clone()).is_ok());
            subs.len()
        } else {
            0
        }
    }

    /// Like `broadcast`, for events that carry extra fields (e.g. `libraryChanged`).
    pub fn broadcast_value(&self, value: serde_json::Value) -> usize {
        let payload = format!("data: {value}\n\n");
        if let Ok(mut subs) = self.subscribers.lock() {
            subs.retain(|(_, tx)| tx.send(payload.clone()).is_ok());
            subs.len()
        } else {
            0
        }
    }

    pub fn subscriber_count(&self) -> usize {
        self.subscribers.lock().map(|s| s.len()).unwrap_or(0)
    }

    pub fn set_tooltip(&self, text: String) {
        if let Ok(mut t) = self.tooltip.lock() {
            *t = text;
        }
    }

    pub fn tooltip(&self) -> String {
        self.tooltip
            .lock()
            .map(|t| t.clone())
            .unwrap_or_else(|_| "Tono".to_string())
    }
}

/// Answers `GET /api/remote/events` on its own thread so the main loop is not blocked.
///
/// Bypasses tiny_http's response writer (chunked output is buffered and would delay small
/// events): headers are written by hand, the body is an unframed stream that ends when the
/// connection closes, and every write is flushed. A write error ends the loop and drops the
/// receiver, so the bus prunes the subscriber on its next broadcast.
pub fn serve_events(bus: &RemoteBus, request: Request) {
    let (id, rx) = bus.subscribe_tracked();
    crate::tray::refresh_smtc();
    let bus = bus.clone();
    std::thread::spawn(move || {
        stream_events(&rx, request);
        // Connection ended: drop the subscriber right away so the media overlay can hide.
        bus.unsubscribe(id);
        crate::tray::refresh_smtc();
    });
}

fn stream_events(rx: &Receiver<String>, request: Request) {
    {
        let mut writer = request.into_writer();
        let head = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\nConnection: keep-alive\r\n\r\n: ok\n\n";
        if writer.write_all(head.as_bytes()).is_err() || writer.flush().is_err() {
            return;
        }
        loop {
            let frame = match rx.recv_timeout(PING_INTERVAL) {
                Ok(msg) => msg,
                Err(RecvTimeoutError::Timeout) => ": ping\n\n".to_string(),
                Err(RecvTimeoutError::Disconnected) => return,
            };
            if writer.write_all(frame.as_bytes()).is_err() || writer.flush().is_err() {
                return;
            }
        }
    }
}

pub fn format_event(cmd: &str) -> String {
    let json = serde_json::json!({ "cmd": cmd });
    format!("data: {json}\n\n")
}

fn truncate_utf16(s: &str, max_units: usize) -> String {
    let mut units = 0;
    let mut out = String::new();
    for ch in s.chars() {
        units += ch.len_utf16();
        if units > max_units {
            break;
        }
        out.push(ch);
    }
    out
}

pub fn tooltip_for(title: &str, artist: &str, is_playing: bool) -> String {
    let title = title.trim();
    let artist = artist.trim();
    let text = if title.is_empty() {
        "Tono".to_string()
    } else if !is_playing {
        "Tono — Duraklatıldı".to_string()
    } else if artist.is_empty() {
        format!("Tono — {title}")
    } else {
        format!("Tono — {title} · {artist}")
    };
    truncate_utf16(&text, MAX_TOOLTIP_UNITS)
}

#[derive(Deserialize)]
struct StateBody {
    #[serde(default)]
    title: String,
    #[serde(default)]
    artist: String,
    #[serde(default, rename = "isPlaying")]
    is_playing: bool,
}

pub fn parse_state(body: &str) -> Option<(String, String, bool)> {
    serde_json::from_str::<StateBody>(body)
        .ok()
        .map(|s| (s.title, s.artist, s.is_playing))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn format_event_matches_protocol() {
        assert_eq!(format_event("toggle"), "data: {\"cmd\":\"toggle\"}\n\n");
        assert_eq!(format_event("volUp"), "data: {\"cmd\":\"volUp\"}\n\n");
    }

    #[test]
    fn broadcast_value_carries_extra_fields() {
        let bus = RemoteBus::new();
        let rx = bus.subscribe();
        bus.broadcast_value(serde_json::json!({ "cmd": "libraryChanged", "folderId": "ab12" }));
        assert_eq!(
            rx.recv().unwrap(),
            "data: {\"cmd\":\"libraryChanged\",\"folderId\":\"ab12\"}\n\n"
        );
    }

    #[test]
    fn tooltip_variants() {
        assert_eq!(tooltip_for("Song", "Band", true), "Tono — Song · Band");
        assert_eq!(tooltip_for("Song", "Band", false), "Tono — Duraklatıldı");
        assert_eq!(tooltip_for("", "Band", true), "Tono");
        assert_eq!(tooltip_for("  ", "", false), "Tono");
    }

    #[test]
    fn tooltip_truncates_on_char_boundary() {
        let long = "ş".repeat(300);
        let t = tooltip_for(&long, "x", true);
        assert!(t.encode_utf16().count() <= 127);
        assert!(t.starts_with("Tono — ş"));
        let emoji = "🎵".repeat(200);
        let t = tooltip_for(&emoji, "", true);
        assert!(t.encode_utf16().count() <= 127);
        assert!(t.ends_with('🎵'));
    }

    #[test]
    fn parse_state_valid_and_invalid() {
        assert_eq!(
            parse_state(r#"{"title":"A","artist":"B","isPlaying":true}"#),
            Some(("A".into(), "B".into(), true))
        );
        assert_eq!(parse_state("not json"), None);
        assert_eq!(parse_state(r#"{"title":5}"#), None);
    }

    #[test]
    fn bus_broadcast_prunes_dead_subscribers() {
        let bus = RemoteBus::new();
        let rx1 = bus.subscribe();
        let rx2 = bus.subscribe();
        assert_eq!(bus.subscriber_count(), 2);
        drop(rx2);
        bus.broadcast("next");
        assert_eq!(bus.subscriber_count(), 1);
        assert_eq!(rx1.recv().unwrap(), "data: {\"cmd\":\"next\"}\n\n");
    }

    fn read_until(stream: &mut std::net::TcpStream, needle: &str) -> Result<String, String> {
        use std::io::Read as _;
        let deadline = std::time::Instant::now() + Duration::from_secs(2);
        let mut acc = Vec::new();
        let mut chunk = [0u8; 1024];
        while std::time::Instant::now() < deadline {
            match stream.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    acc.extend_from_slice(&chunk[..n]);
                    if String::from_utf8_lossy(&acc).contains(needle) {
                        return Ok(String::from_utf8_lossy(&acc).into_owned());
                    }
                }
                Err(e) => return Err(format!("read error: {e}; got {:?}", String::from_utf8_lossy(&acc))),
            }
        }
        Err(format!("needle {needle:?} not received; got {:?}", String::from_utf8_lossy(&acc)))
    }

    #[test]
    fn sse_events_are_delivered_immediately_over_http() {
        use std::io::Write as _;
        let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
        let addr = server.server_addr().to_ip().unwrap();
        let bus = RemoteBus::new();
        let bus_srv = bus.clone();
        std::thread::spawn(move || {
            for request in server.incoming_requests() {
                if request.url() == "/api/remote/events" {
                    serve_events(&bus_srv, request);
                }
            }
        });

        let mut stream = std::net::TcpStream::connect(addr).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        stream
            .write_all(b"GET /api/remote/events HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
            .unwrap();

        let head = read_until(&mut stream, ": ok").unwrap();
        assert!(head.contains("text/event-stream"), "{head}");
        bus.broadcast("toggle");
        let got = read_until(&mut stream, "data: {\"cmd\":\"toggle\"}").unwrap();
        assert!(got.contains("toggle"));
    }
}
