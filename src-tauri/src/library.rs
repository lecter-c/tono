//! Native music library: folders registered in `library.json`, recursive scan, ranged file
//! streaming from disk and a debounced folder watcher (`libraryChanged` events on the bus).
//!
//! Endpoints (all under `/api/library/`, origin-checked, handled on worker threads so a slow
//! dialog / large scan / long stream never blocks the main HTTP loop).

use crate::remote::RemoteBus;
use crate::settings;
use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, UNIX_EPOCH};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tiny_http::{Header, Method, Request, Response, StatusCode};

pub const AUDIO_EXTENSIONS: [&str; 8] = ["mp3", "flac", "ogg", "opus", "m4a", "aac", "wav", "webm"];
const DEBOUNCE: Duration = Duration::from_millis(1500);
const MAX_DEBOUNCE_WAIT: Duration = Duration::from_secs(10);

static LIB_LOCK: Mutex<()> = Mutex::new(());
static WATCH: Mutex<Option<WatchState>> = Mutex::new(None);

// ---------------------------------------------------------------------------------------------
// library.json
// ---------------------------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LibraryFolder {
    pub id: String,
    pub path: String,
    pub name: String,
    pub added_at: u64,
}

fn library_file() -> Option<PathBuf> {
    settings::config_dir().map(|d| d.join("library.json"))
}

/// Reads the folder list; a missing or corrupt file yields an empty list.
pub fn load_from(file: &Path) -> Vec<LibraryFolder> {
    fs::read_to_string(file)
        .ok()
        .and_then(|raw| serde_json::from_str::<Vec<LibraryFolder>>(&raw).ok())
        .unwrap_or_default()
}

/// Writes atomically (temp file + rename).
pub fn save_to(file: &Path, folders: &[LibraryFolder]) -> std::io::Result<()> {
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    let tmp = file.with_extension("json.tmp");
    let json = serde_json::to_vec_pretty(folders).map_err(std::io::Error::other)?;
    fs::write(&tmp, json)?;
    fs::rename(&tmp, file)
}

/// Stable id for a folder path (FNV-1a 64 over the path string, hex).
pub fn folder_id(path: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for b in path.as_bytes() {
        hash ^= u64::from(*b);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{hash:016x}")
}

/// Drops the Windows verbatim prefix (`\\?\C:\x` -> `C:\x`, `\\?\UNC\s\x` -> `\\s\x`).
pub fn display_path(p: &Path) -> String {
    let s = p.to_string_lossy();
    if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
        return format!(r"\\{rest}");
    }
    if let Some(rest) = s.strip_prefix(r"\\?\") {
        return rest.to_string();
    }
    s.into_owned()
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Adds a folder (idempotent by id) and returns its entry.
pub fn add_folder(file: &Path, dir: &Path) -> std::io::Result<LibraryFolder> {
    let canon = dir.canonicalize()?;
    let path = display_path(&canon);
    let id = folder_id(&path);
    let _guard = LIB_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut folders = load_from(file);
    if let Some(existing) = folders.iter().find(|f| f.id == id) {
        return Ok(existing.clone());
    }
    let name = canon
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| path.clone());
    let entry = LibraryFolder { id, path, name, added_at: now_ms() };
    folders.push(entry.clone());
    save_to(file, &folders)?;
    Ok(entry)
}

/// Removes a folder; returns whether it was registered.
pub fn remove_folder(file: &Path, id: &str) -> std::io::Result<bool> {
    let _guard = LIB_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let mut folders = load_from(file);
    let before = folders.len();
    folders.retain(|f| f.id != id);
    if folders.len() == before {
        return Ok(false);
    }
    save_to(file, &folders)?;
    Ok(true)
}

// ---------------------------------------------------------------------------------------------
// Path safety, scan, ranges
// ---------------------------------------------------------------------------------------------

#[derive(Debug, PartialEq, Eq)]
pub enum SafeError {
    Forbidden,
    NotFound,
}

pub fn is_audio_ext(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| AUDIO_EXTENSIONS.iter().any(|a| a.eq_ignore_ascii_case(e)))
        .unwrap_or(false)
}

/// Resolves `rel` (a `/`-separated path from the page) below `root`. Rejects `..`, absolute
/// paths, drive letters / stream syntax and anything whose canonical path leaves the canonical
/// root (symlinks, junctions).
pub fn resolve_safe(root: &Path, rel: &str) -> Result<PathBuf, SafeError> {
    if rel.is_empty() || rel.contains('\0') || rel.contains(':') {
        return Err(SafeError::Forbidden);
    }
    if rel.starts_with('/') || rel.starts_with('\\') {
        return Err(SafeError::Forbidden);
    }
    let mut joined = root.to_path_buf();
    let mut any = false;
    for part in rel.split(['/', '\\']) {
        match part {
            "" | "." => continue,
            ".." => return Err(SafeError::Forbidden),
            p => {
                joined.push(p);
                any = true;
            }
        }
    }
    if !any {
        return Err(SafeError::Forbidden);
    }
    let canon_root = root.canonicalize().map_err(|_| SafeError::NotFound)?;
    let canon = joined.canonicalize().map_err(|_| SafeError::NotFound)?;
    if !canon.starts_with(&canon_root) {
        return Err(SafeError::Forbidden);
    }
    if !canon.is_file() {
        return Err(SafeError::NotFound);
    }
    Ok(canon)
}

#[derive(Serialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ScanEntry {
    pub relative_path: String,
    pub size: u64,
    pub mtime_ms: u64,
}

#[cfg(windows)]
fn is_hidden_or_system(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    meta.file_attributes() & 0x6 != 0
}

#[cfg(not(windows))]
fn is_hidden_or_system(_meta: &fs::Metadata) -> bool {
    false
}

fn skip_name(name: &str) -> bool {
    name.starts_with('.')
        || name.eq_ignore_ascii_case("$RECYCLE.BIN")
        || name.eq_ignore_ascii_case("System Volume Information")
}

/// Recursively lists audio files below `root` (symlinks, hidden and system entries skipped).
pub fn scan_dir(root: &Path) -> std::io::Result<Vec<ScanEntry>> {
    fs::read_dir(root)?; // surface "does not exist" to the caller
    let mut out = Vec::new();
    let mut stack: Vec<(PathBuf, String)> = vec![(root.to_path_buf(), String::new())];
    while let Some((dir, prefix)) = stack.pop() {
        let Ok(read) = fs::read_dir(&dir) else { continue };
        for entry in read.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if skip_name(&name) {
                continue;
            }
            let Ok(ft) = entry.file_type() else { continue };
            if ft.is_symlink() {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if is_hidden_or_system(&meta) {
                continue;
            }
            let rel = if prefix.is_empty() { name.clone() } else { format!("{prefix}/{name}") };
            if ft.is_dir() {
                stack.push((entry.path(), rel));
            } else if ft.is_file() && is_audio_ext(Path::new(&name)) {
                let mtime_ms = meta
                    .modified()
                    .ok()
                    .and_then(|m| m.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                out.push(ScanEntry { relative_path: rel, size: meta.len(), mtime_ms });
            }
        }
    }
    out.sort_by(|a, b| a.relative_path.cmp(&b.relative_path));
    Ok(out)
}

#[derive(Debug, PartialEq, Eq)]
pub enum RangeResult {
    Full,
    /// Inclusive byte range.
    Partial(u64, u64),
    Unsatisfiable,
}

/// Single-range `Range: bytes=` parsing. Multiple ranges are ignored (full body).
pub fn parse_range(header: Option<&str>, len: u64) -> RangeResult {
    let Some(raw) = header else { return RangeResult::Full };
    let Some(spec) = raw.trim().strip_prefix("bytes=") else {
        return RangeResult::Unsatisfiable;
    };
    if spec.contains(',') {
        return RangeResult::Full;
    }
    let Some((a, b)) = spec.trim().split_once('-') else {
        return RangeResult::Unsatisfiable;
    };
    let (a, b) = (a.trim(), b.trim());
    if len == 0 {
        return RangeResult::Unsatisfiable;
    }
    if a.is_empty() {
        // suffix: last N bytes
        let Ok(n) = b.parse::<u64>() else { return RangeResult::Unsatisfiable };
        if n == 0 {
            return RangeResult::Unsatisfiable;
        }
        return RangeResult::Partial(len.saturating_sub(n), len - 1);
    }
    let Ok(start) = a.parse::<u64>() else { return RangeResult::Unsatisfiable };
    if start >= len {
        return RangeResult::Unsatisfiable;
    }
    let end = if b.is_empty() {
        len - 1
    } else {
        match b.parse::<u64>() {
            Ok(e) if e >= start => e.min(len - 1),
            _ => return RangeResult::Unsatisfiable,
        }
    };
    RangeResult::Partial(start, end)
}

pub fn content_type_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .as_deref()
    {
        Some("mp3") => "audio/mpeg",
        Some("flac") => "audio/flac",
        Some("ogg") | Some("opus") => "audio/ogg",
        Some("m4a") => "audio/mp4",
        Some("aac") => "audio/aac",
        Some("wav") => "audio/wav",
        Some("webm") => "audio/webm",
        _ => "application/octet-stream",
    }
}

/// Minimal percent-decoding (UTF-8 result required).
pub fn percent_decode(s: &str) -> Option<String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = s.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

// ---------------------------------------------------------------------------------------------
// HTTP handling
// ---------------------------------------------------------------------------------------------

fn header(name: &str, value: &str) -> Header {
    Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("valid header")
}

fn respond_json(request: Request, status: u16, body: &serde_json::Value) {
    let payload = serde_json::to_vec(body).unwrap_or_else(|_| b"null".to_vec());
    let _ = request.respond(
        Response::from_data(payload)
            .with_status_code(StatusCode(status))
            .with_header(header("Content-Type", "application/json; charset=utf-8")),
    );
}

fn respond_code(request: Request, code: u16) {
    let _ = request.respond(Response::empty(StatusCode(code)));
}

fn find_folder(id: &str) -> Option<LibraryFolder> {
    let file = library_file()?;
    load_from(&file).into_iter().find(|f| f.id == id)
}

/// Entry point from the main loop: checks the origin, then handles the request on a worker thread.
pub fn handle(app: AppHandle, request: Request, app_url: &'static str) {
    if !settings::origin_allowed(
        request
            .headers()
            .iter()
            .find(|h| h.field.equiv("Origin"))
            .map(|h| h.value.as_str().to_string())
            .as_deref(),
        app_url,
    ) {
        respond_code(request, 403);
        return;
    }
    let _ = std::thread::Builder::new()
        .name("tono-library".into())
        .spawn(move || route(&app, request));
}

fn route(app: &AppHandle, request: Request) {
    let method = request.method().clone();
    let full = request.url().to_string();
    let path = full.split('?').next().unwrap_or("").to_string();

    if method == Method::Post && path == "/api/library/pick" {
        return pick(app, request);
    }
    if method == Method::Get && path == "/api/library/folders" {
        return list_folders(request);
    }
    if let Some(id) = path.strip_prefix("/api/library/folders/") {
        if method == Method::Delete {
            return delete_folder(request, id);
        }
    }
    if let Some(id) = path.strip_prefix("/api/library/scan/") {
        if method == Method::Get {
            return scan(request, id);
        }
    }
    if let Some(rest) = path.strip_prefix("/api/library/file/") {
        if method == Method::Get {
            return serve_file(request, rest);
        }
    }
    respond_code(request, 404);
}

fn pick(app: &AppHandle, request: Request) {
    let mut dialog = app.dialog().file().set_title("Müzik klasörü seç");
    if let Some(w) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&w);
    }
    let Some(picked) = dialog.blocking_pick_folder() else {
        return respond_code(request, 204);
    };
    let Ok(dir) = picked.into_path() else {
        return respond_code(request, 204);
    };
    let Some(file) = library_file() else {
        return respond_code(request, 500);
    };
    match add_folder(&file, &dir) {
        Ok(entry) => {
            watch_add(Path::new(&entry.path), &entry.id);
            respond_json(request, 200, &serde_json::json!({ "id": entry.id, "name": entry.name }));
        }
        Err(e) => {
            crate::log_line(&format!("library pick failed: {e}"));
            respond_code(request, 500);
        }
    }
}

fn list_folders(request: Request) {
    let folders = library_file().map(|f| load_from(&f)).unwrap_or_default();
    let body: Vec<serde_json::Value> = folders
        .iter()
        .map(|f| {
            serde_json::json!({
                "id": f.id, "path": f.path, "name": f.name, "addedAt": f.added_at,
                "exists": Path::new(&f.path).is_dir(),
            })
        })
        .collect();
    respond_json(request, 200, &serde_json::Value::Array(body));
}

fn delete_folder(request: Request, id: &str) {
    let Some(file) = library_file() else {
        return respond_code(request, 500);
    };
    match remove_folder(&file, id) {
        Ok(true) => {
            watch_remove(id);
            respond_code(request, 204);
        }
        Ok(false) => respond_code(request, 404),
        Err(_) => respond_code(request, 500),
    }
}

fn scan(request: Request, id: &str) {
    let Some(folder) = find_folder(id) else {
        return respond_code(request, 404);
    };
    match scan_dir(Path::new(&folder.path)) {
        Ok(entries) => {
            let body = serde_json::to_value(entries).unwrap_or_default();
            respond_json(request, 200, &body);
        }
        Err(_) => respond_code(request, 404),
    }
}

fn serve_file(request: Request, rest: &str) {
    let Some((id, encoded)) = rest.split_once('/') else {
        return respond_code(request, 404);
    };
    let Some(rel) = percent_decode(encoded) else {
        return respond_code(request, 400);
    };
    let Some(folder) = find_folder(id) else {
        return respond_code(request, 404);
    };
    let resolved = match resolve_safe(Path::new(&folder.path), &rel) {
        Ok(p) => p,
        Err(SafeError::Forbidden) => return respond_code(request, 403),
        Err(SafeError::NotFound) => return respond_code(request, 404),
    };
    respond_with_file(request, &resolved);
}

/// Streams `resolved` (already validated) with `Range` support.
fn respond_with_file(request: Request, resolved: &Path) {
    if !is_audio_ext(resolved) {
        return respond_code(request, 403);
    }
    let Ok(mut file) = File::open(resolved) else {
        return respond_code(request, 404);
    };
    let len = file.metadata().map(|m| m.len()).unwrap_or(0);
    let range = request
        .headers()
        .iter()
        .find(|h| h.field.equiv("Range"))
        .map(|h| h.value.as_str().to_string());
    let ct = header("Content-Type", content_type_for(resolved));
    let accept = header("Accept-Ranges", "bytes");
    let cache = header("Cache-Control", "no-cache");

    match parse_range(range.as_deref(), len) {
        RangeResult::Full => {
            let resp = Response::new(StatusCode(200), vec![ct, accept, cache], file, Some(len as usize), None);
            let _ = request.respond(resp);
        }
        RangeResult::Partial(start, end) => {
            if file.seek(SeekFrom::Start(start)).is_err() {
                return respond_code(request, 500);
            }
            let n = end - start + 1;
            let cr = header("Content-Range", &format!("bytes {start}-{end}/{len}"));
            let resp = Response::new(
                StatusCode(206),
                vec![ct, accept, cache, cr],
                file.take(n),
                Some(n as usize),
                None,
            );
            let _ = request.respond(resp);
        }
        RangeResult::Unsatisfiable => {
            let cr = header("Content-Range", &format!("bytes */{len}"));
            let _ = request.respond(Response::empty(StatusCode(416)).with_header(cr));
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Watcher
// ---------------------------------------------------------------------------------------------

type Roots = Arc<Mutex<Vec<(PathBuf, String)>>>;

struct WatchState {
    watcher: RecommendedWatcher,
    roots: Roots,
}

/// Maps an event path to every registered folder containing it (roots may be nested).
pub fn folders_for_path(roots: &[(PathBuf, String)], p: &Path) -> Vec<String> {
    roots.iter().filter(|(root, _)| p.starts_with(root)).map(|(_, id)| id.clone()).collect()
}

/// Audio files and directories are interesting. A path that no longer exists (deleted or
/// moved) with a non-audio extension may have been a directory ("Vol. 2"), so it counts too;
/// an extra rescan is harmless. Existing non-audio files are ignored.
pub fn is_relevant_path(p: &Path) -> bool {
    if is_audio_ext(p) {
        return true;
    }
    if p.is_dir() {
        return true;
    }
    !p.exists()
}

/// Starts the watcher + debounce thread and watches all registered folders.
pub fn init(bus: RemoteBus) {
    let roots: Roots = Arc::new(Mutex::new(Vec::new()));
    let (tx, rx) = channel::<String>();
    let handler_roots = roots.clone();
    let handler_tx: Sender<String> = tx;
    let watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        let Ok(event) = res else { return };
        if matches!(event.kind, EventKind::Access(_) | EventKind::Other) {
            return;
        }
        let Ok(roots) = handler_roots.lock() else { return };
        for p in &event.paths {
            if !is_relevant_path(p) {
                continue;
            }
            for id in folders_for_path(&roots, p) {
                let _ = handler_tx.send(id);
            }
        }
    });
    let watcher = match watcher {
        Ok(w) => w,
        Err(e) => {
            crate::log_line(&format!("library watcher unavailable: {e}"));
            return;
        }
    };

    let _ = std::thread::Builder::new().name("tono-library-debounce".into()).spawn(move || {
        while let Ok(first) = rx.recv() {
            let mut pending: HashSet<String> = HashSet::from([first]);
            let started = Instant::now();
            loop {
                if started.elapsed() >= MAX_DEBOUNCE_WAIT {
                    break;
                }
                match rx.recv_timeout(DEBOUNCE) {
                    Ok(id) => {
                        pending.insert(id);
                    }
                    Err(RecvTimeoutError::Timeout) => break,
                    Err(RecvTimeoutError::Disconnected) => return,
                }
            }
            for id in pending {
                bus.broadcast_value(serde_json::json!({ "cmd": "libraryChanged", "folderId": id }));
            }
        }
    });

    if let Ok(mut guard) = WATCH.lock() {
        *guard = Some(WatchState { watcher, roots });
    }
    if let Some(file) = library_file() {
        for f in load_from(&file) {
            watch_add(Path::new(&f.path), &f.id);
        }
    }
}

pub fn watch_add(path: &Path, id: &str) {
    let Ok(mut guard) = WATCH.lock() else { return };
    let Some(state) = guard.as_mut() else { return };
    if !path.is_dir() {
        // No retry mechanism exists; the folder is picked up on the next app start / re-add.
        crate::log_line(&format!("library watch skipped (path missing): {} [{id}]", path.display()));
        return;
    }
    if let Ok(mut roots) = state.roots.lock() {
        if roots.iter().any(|(_, rid)| rid == id) {
            return;
        }
        roots.push((path.to_path_buf(), id.to_string()));
    }
    if let Err(e) = state.watcher.watch(path, RecursiveMode::Recursive) {
        crate::log_line(&format!("library watch failed for {}: {e}", path.display()));
    }
}

pub fn watch_remove(id: &str) {
    let Ok(mut guard) = WATCH.lock() else { return };
    let Some(state) = guard.as_mut() else { return };
    let removed = state.roots.lock().ok().and_then(|mut roots| {
        let idx = roots.iter().position(|(_, rid)| rid == id)?;
        Some(roots.remove(idx).0)
    });
    if let Some(path) = removed {
        let _ = state.watcher.unwatch(&path);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU32, Ordering};

    static COUNTER: AtomicU32 = AtomicU32::new(0);

    fn temp_dir(tag: &str) -> PathBuf {
        let n = COUNTER.fetch_add(1, Ordering::SeqCst);
        let dir = std::env::temp_dir().join(format!("tono-lib-test-{}-{tag}-{n}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn safe_path_accepts_valid_subpaths() {
        let root = temp_dir("ok");
        fs::create_dir_all(root.join("Album")).unwrap();
        fs::write(root.join("Album").join("a b.mp3"), b"x").unwrap();
        fs::write(root.join("top.flac"), b"x").unwrap();
        assert!(resolve_safe(&root, "Album/a b.mp3").is_ok());
        assert!(resolve_safe(&root, "top.flac").is_ok());
        assert!(resolve_safe(&root, "Album\\a b.mp3").is_ok());
        assert_eq!(resolve_safe(&root, "missing.mp3"), Err(SafeError::NotFound));
        assert_eq!(resolve_safe(&root, "Album"), Err(SafeError::NotFound));
    }

    #[test]
    fn safe_path_rejects_traversal_absolute_and_drive() {
        let root = temp_dir("bad");
        let outside = root.parent().unwrap().join(format!("tono-outside-{}.mp3", std::process::id()));
        fs::write(&outside, b"x").unwrap();
        let name = outside.file_name().unwrap().to_string_lossy().into_owned();
        assert_eq!(resolve_safe(&root, &format!("../{name}")), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, &format!("a/../../{name}")), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "..\\x.mp3"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "/etc/passwd"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "\\windows\\x.mp3"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "C:/Windows/x.mp3"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "C:\\x.mp3"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "a.mp3:stream"), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, ""), Err(SafeError::Forbidden));
        assert_eq!(resolve_safe(&root, "x\0.mp3"), Err(SafeError::Forbidden));
        let _ = fs::remove_file(outside);
    }

    #[test]
    fn safe_path_rejects_symlink_escape() {
        let root = temp_dir("sym");
        let outside = temp_dir("sym-out");
        fs::write(outside.join("secret.mp3"), b"x").unwrap();
        let link = root.join("link");
        #[cfg(windows)]
        let made = std::os::windows::fs::symlink_dir(&outside, &link).is_ok();
        #[cfg(unix)]
        let made = std::os::unix::fs::symlink(&outside, &link).is_ok();
        if !made {
            eprintln!("symlink creation not permitted; skipping");
            return;
        }
        assert_eq!(resolve_safe(&root, "link/secret.mp3"), Err(SafeError::Forbidden));
    }

    #[test]
    fn range_parsing() {
        use RangeResult::*;
        assert_eq!(parse_range(None, 1000), Full);
        assert_eq!(parse_range(Some("bytes=0-"), 1000), Partial(0, 999));
        assert_eq!(parse_range(Some("bytes=10-20"), 1000), Partial(10, 20));
        assert_eq!(parse_range(Some("bytes=-500"), 1000), Partial(500, 999));
        assert_eq!(parse_range(Some("bytes=-5000"), 1000), Partial(0, 999));
        assert_eq!(parse_range(Some("bytes=990-5000"), 1000), Partial(990, 999));
        assert_eq!(parse_range(Some("bytes=1000-"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=5000-6000"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=20-10"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=-0"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=abc"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=a-b"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("items=0-5"), 1000), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=0-"), 0), Unsatisfiable);
        assert_eq!(parse_range(Some("bytes=0-1,5-6"), 1000), Full);
    }

    #[test]
    fn library_json_roundtrip_and_corruption() {
        let dir = temp_dir("json");
        let file = dir.join("library.json");
        assert!(load_from(&file).is_empty());
        let music = dir.join("Music");
        fs::create_dir_all(&music).unwrap();
        let a = add_folder(&file, &music).unwrap();
        let again = add_folder(&file, &music).unwrap();
        assert_eq!(a, again);
        assert_eq!(load_from(&file).len(), 1);
        assert_eq!(a.id, folder_id(&a.path));
        assert_eq!(a.name, "Music");
        assert!(!a.path.starts_with(r"\\?\"));
        assert!(remove_folder(&file, &a.id).unwrap());
        assert!(!remove_folder(&file, &a.id).unwrap());
        assert!(load_from(&file).is_empty());

        fs::write(&file, "{ not json").unwrap();
        assert!(load_from(&file).is_empty());
        fs::write(&file, "[{\"id\":1}]").unwrap();
        assert!(load_from(&file).is_empty());
    }

    #[test]
    fn folder_id_is_stable_and_distinct() {
        assert_eq!(folder_id("C:\\Music"), folder_id("C:\\Music"));
        assert_ne!(folder_id("C:\\Music"), folder_id("C:\\Music2"));
        assert_eq!(folder_id("x").len(), 16);
    }

    #[test]
    fn scan_filters_extensions_and_hidden() {
        let root = temp_dir("scan");
        fs::create_dir_all(root.join("sub/deep")).unwrap();
        fs::create_dir_all(root.join(".hidden")).unwrap();
        for name in ["a.mp3", "b.FLAC", "c.ogg", "d.opus", "e.m4a", "f.aac", "g.wav", "h.webm", "sub/i.mp3", "sub/deep/j.mp3"] {
            fs::write(root.join(name), b"abc").unwrap();
        }
        for name in ["notes.txt", "cover.jpg", "z.mp3.bak", ".hidden/k.mp3", ".dot.mp3"] {
            fs::write(root.join(name), b"abc").unwrap();
        }
        let entries = scan_dir(&root).unwrap();
        let names: Vec<&str> = entries.iter().map(|e| e.relative_path.as_str()).collect();
        assert_eq!(
            names,
            vec!["a.mp3", "b.FLAC", "c.ogg", "d.opus", "e.m4a", "f.aac", "g.wav", "h.webm", "sub/deep/j.mp3", "sub/i.mp3"]
        );
        assert!(entries.iter().all(|e| e.size == 3));
        assert!(scan_dir(&root.join("nope")).is_err());
    }

    #[test]
    fn scan_handles_many_files() {
        let root = temp_dir("many");
        for i in 0..10_500 {
            fs::write(root.join(format!("t{i}.mp3")), b"x").unwrap();
        }
        assert_eq!(scan_dir(&root).unwrap().len(), 10_500);
    }

    fn http_get(addr: std::net::SocketAddr, range: Option<&str>) -> (String, Vec<u8>) {
        use std::io::Write as _;
        let mut stream = std::net::TcpStream::connect(addr).unwrap();
        stream.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
        let range_line = range.map(|r| format!("Range: {r}\r\n")).unwrap_or_default();
        write!(stream, "GET /f HTTP/1.1\r\nHost: x\r\n{range_line}Connection: close\r\n\r\n").unwrap();
        let mut raw = Vec::new();
        let _ = stream.read_to_end(&mut raw);
        let split = raw.windows(4).position(|w| w == b"\r\n\r\n").unwrap();
        (String::from_utf8_lossy(&raw[..split]).into_owned(), raw[split + 4..].to_vec())
    }

    #[test]
    fn file_streaming_supports_ranges() {
        let dir = temp_dir("http");
        let file = dir.join("t.mp3");
        let data: Vec<u8> = (0..=255u8).cycle().take(1000).collect();
        fs::write(&file, &data).unwrap();
        let server = tiny_http::Server::http("127.0.0.1:0").unwrap();
        let addr = server.server_addr().to_ip().unwrap();
        std::thread::spawn(move || {
            for request in server.incoming_requests() {
                respond_with_file(request, &file);
            }
        });

        let (head, body) = http_get(addr, None);
        assert!(head.starts_with("HTTP/1.1 200"), "{head}");
        assert!(head.to_lowercase().contains("accept-ranges: bytes"));
        assert!(head.to_lowercase().contains("content-type: audio/mpeg"));
        assert_eq!(body, data);

        let (head, body) = http_get(addr, Some("bytes=10-19"));
        assert!(head.starts_with("HTTP/1.1 206"), "{head}");
        assert!(head.to_lowercase().contains("content-range: bytes 10-19/1000"), "{head}");
        assert_eq!(body, data[10..20]);

        let (head, body) = http_get(addr, Some("bytes=-100"));
        assert!(head.to_lowercase().contains("content-range: bytes 900-999/1000"), "{head}");
        assert_eq!(body, data[900..]);

        let (head, body) = http_get(addr, Some("bytes=990-"));
        assert!(head.starts_with("HTTP/1.1 206"), "{head}");
        assert_eq!(body, data[990..]);

        let (head, _) = http_get(addr, Some("bytes=5000-"));
        assert!(head.starts_with("HTTP/1.1 416"), "{head}");
        assert!(head.to_lowercase().contains("content-range: bytes */1000"), "{head}");

        let (head, _) = http_get(addr, Some("bytes=oops"));
        assert!(head.starts_with("HTTP/1.1 416"), "{head}");
    }

    #[test]
    fn ext_and_content_type() {
        assert!(is_audio_ext(Path::new("x.MP3")));
        assert!(!is_audio_ext(Path::new("x.txt")));
        assert!(!is_audio_ext(Path::new("noext")));
        assert_eq!(content_type_for(Path::new("a.mp3")), "audio/mpeg");
        assert_eq!(content_type_for(Path::new("a.M4A")), "audio/mp4");
        assert_eq!(content_type_for(Path::new("a.bin")), "application/octet-stream");
    }

    #[test]
    fn percent_decoding() {
        assert_eq!(percent_decode("a%20b/%C5%9F.mp3").as_deref(), Some("a b/ş.mp3"));
        assert_eq!(percent_decode("%2e%2e/x").as_deref(), Some("../x"));
        assert_eq!(percent_decode("%zz"), None);
        assert_eq!(percent_decode("%"), None);
        assert_eq!(percent_decode("%ff"), None);
    }

    #[test]
    fn watcher_helpers() {
        let roots = vec![(PathBuf::from("/m/a"), "A".to_string()), (PathBuf::from("/m/b"), "B".to_string())];
        assert_eq!(folders_for_path(&roots, Path::new("/m/b/x/y.mp3")), vec!["B".to_string()]);
        assert!(folders_for_path(&roots, Path::new("/m/c/y.mp3")).is_empty());
        assert!(is_relevant_path(Path::new("/m/a/x.mp3")));
        assert!(is_relevant_path(Path::new("/m/a/newdir")));
        // Missing path with non-audio extension: may be a deleted dotted folder.
        assert!(is_relevant_path(Path::new("/m/a/x.txt")));
    }

    #[test]
    fn nested_roots_return_both() {
        let roots = vec![(PathBuf::from("/m"), "OUTER".to_string()), (PathBuf::from("/m/a"), "INNER".to_string())];
        let ids = folders_for_path(&roots, Path::new("/m/a/x.mp3"));
        assert_eq!(ids, vec!["OUTER".to_string(), "INNER".to_string()]);
    }

    #[test]
    fn relevant_path_handles_dotted_dirs_and_files() {
        let root = temp_dir("rel");
        let dotted = root.join("Vol. 2");
        fs::create_dir_all(&dotted).unwrap();
        let txt = root.join("notes.txt");
        fs::write(&txt, b"x").unwrap();
        let mp3 = root.join("a.mp3");
        fs::write(&mp3, b"x").unwrap();
        assert!(is_relevant_path(&dotted));
        assert!(is_relevant_path(&mp3));
        assert!(!is_relevant_path(&txt));
        assert!(is_relevant_path(&root.join("Album v1.0")));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn display_path_strips_verbatim() {
        assert_eq!(display_path(Path::new(r"\\?\C:\Music")), r"C:\Music");
        assert_eq!(display_path(Path::new(r"\\?\UNC\srv\share")), r"\\srv\share");
        assert_eq!(display_path(Path::new(r"C:\Music")), r"C:\Music");
    }
}
