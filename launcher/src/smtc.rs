//! Windows media overlay (System Media Transport Controls) registration for Tono.
//!
//! The UI runs inside a Chrome `--app` window whose audio (Spotify SDK iframe) makes Windows show
//! Chrome's identity in the media flyout. This module registers Tono's own SMTC session with the
//! current track, the Tono logo and working transport buttons. Everything is best-effort: on any
//! failure the feature silently disables itself.

use std::sync::Mutex;

/// Tono logo used as the media thumbnail: the largest PNG image inside the app icon.
const ICON_BYTES: &[u8] = include_bytes!("../../public/tono.ico");

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Button {
    Play,
    Pause,
    Next,
    Previous,
}

/// Maps a media-flyout button press to the remote command to broadcast.
/// Play/Pause both map to `toggle`, but a press that contradicts the known state is ignored
/// so a stale flyout cannot flip playback twice.
pub fn button_to_command(button: Button, is_playing: bool) -> Option<&'static str> {
    match button {
        Button::Play if is_playing => None,
        Button::Play => Some("toggle"),
        Button::Pause if !is_playing => None,
        Button::Pause => Some("toggle"),
        Button::Next => Some("next"),
        Button::Previous => Some("prev"),
    }
}

/// The flyout entry is visible only while a Tono window is connected and a track is known.
pub fn should_enable(subscribers: usize, title: &str) -> bool {
    subscribers > 0 && !title.trim().is_empty()
}

/// Returns the bytes of the largest PNG image stored in an ICO file, if any.
/// BMP-encoded entries are skipped (they lack a file header and cannot be handed to SMTC as is).
pub fn largest_png_in_ico(ico: &[u8]) -> Option<&[u8]> {
    const PNG_SIG: &[u8] = &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
    if ico.len() < 6 || ico[0] != 0 || ico[1] != 0 || ico[2] != 1 || ico[3] != 0 {
        return None;
    }
    let count = u16::from_le_bytes([ico[4], ico[5]]) as usize;
    let mut best: Option<(u32, &[u8])> = None;
    for i in 0..count {
        let o = 6 + i * 16;
        let entry = ico.get(o..o + 16)?;
        // A width/height byte of 0 means 256.
        let w = if entry[0] == 0 { 256 } else { entry[0] as u32 };
        let h = if entry[1] == 0 { 256 } else { entry[1] as u32 };
        let size = u32::from_le_bytes([entry[8], entry[9], entry[10], entry[11]]) as usize;
        let off = u32::from_le_bytes([entry[12], entry[13], entry[14], entry[15]]) as usize;
        let Some(data) = off.checked_add(size).and_then(|end| ico.get(off..end)) else {
            continue;
        };
        if !data.starts_with(PNG_SIG) {
            continue;
        }
        let area = w * h;
        if best.is_none_or(|(a, _)| area > a) {
            best = Some((area, data));
        }
    }
    best.map(|(_, d)| d)
}

#[derive(Clone, Default)]
struct Track {
    title: String,
    artist: String,
    is_playing: bool,
}

static TRACK: Mutex<Track> = Mutex::new(Track {
    title: String::new(),
    artist: String::new(),
    is_playing: false,
});

fn current_track() -> Track {
    TRACK.lock().map(|t| t.clone()).unwrap_or_default()
}

/// Stores the latest playback state and asks the tray thread to apply it.
pub fn set_state(title: &str, artist: &str, is_playing: bool) {
    if let Ok(mut t) = TRACK.lock() {
        t.title = title.trim().to_string();
        t.artist = artist.trim().to_string();
        t.is_playing = is_playing;
    }
    crate::tray::refresh_smtc();
}

#[cfg(not(windows))]
pub fn apply(_subscribers: usize) {}
#[cfg(not(windows))]
pub fn disable() {}

#[cfg(windows)]
pub use win::{apply, disable, init};

#[cfg(windows)]
mod win {
    use super::{button_to_command, current_track, largest_png_in_ico, should_enable, Button, ICON_BYTES};
    use crate::remote::RemoteBus;
    use std::cell::RefCell;
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};
    use windows::core::{factory, HSTRING};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::{
        MediaPlaybackStatus, MediaPlaybackType, SystemMediaTransportControls,
        SystemMediaTransportControlsButtonPressedEventArgs,
        SystemMediaTransportControlsButton as Btn,
    };
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream, RandomAccessStreamReference};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::System::WinRT::{
        ISystemMediaTransportControlsInterop, RoInitialize, RO_INIT_SINGLETHREADED,
    };
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DestroyWindow, WS_EX_TOOLWINDOW, WS_POPUP,
    };

    struct Smtc {
        controls: SystemMediaTransportControls,
        thumbnail: Option<RandomAccessStreamReference>,
        enabled: bool,
        /// Fallback top-level window owned by this controller (null when the tray window is used).
        own_window: *mut c_void,
    }

    thread_local! {
        static CTRL: RefCell<Option<Smtc>> = const { RefCell::new(None) };
    }

    fn log(message: &str) {
        eprintln!("smtc: {message}");
        if let Ok(exe) = std::env::current_exe() {
            crate::append_update_log(&exe, &format!("smtc: {message}"));
        }
    }

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn controls_for(hwnd: *mut c_void) -> windows::core::Result<SystemMediaTransportControls> {
        let interop = factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>()?;
        // SAFETY: hwnd is a live window owned by the calling thread.
        unsafe { interop.GetForWindow::<SystemMediaTransportControls>(HWND(hwnd)) }
    }

    /// Hidden, never-shown top-level tool window (not listed in the taskbar).
    fn create_hidden_window() -> *mut c_void {
        let class = wide("STATIC");
        let title = wide("Tono");
        // SAFETY: standard window creation with a system class; the window is never shown.
        unsafe {
            CreateWindowExW(
                WS_EX_TOOLWINDOW,
                class.as_ptr(),
                title.as_ptr(),
                WS_POPUP,
                0,
                0,
                0,
                0,
                null_mut(),
                null_mut(),
                GetModuleHandleW(null()),
                null(),
            )
        }
    }

    fn make_thumbnail() -> windows::core::Result<Option<RandomAccessStreamReference>> {
        let Some(png) = largest_png_in_ico(ICON_BYTES) else {
            return Ok(None);
        };
        let stream = InMemoryRandomAccessStream::new()?;
        let writer = DataWriter::CreateDataWriter(&stream)?;
        writer.WriteBytes(png)?;
        writer.StoreAsync()?.join()?;
        writer.DetachStream()?;
        Ok(Some(RandomAccessStreamReference::CreateFromStream(&stream)?))
    }

    fn configure(controls: &SystemMediaTransportControls, bus: RemoteBus) -> windows::core::Result<()> {
        controls.SetIsEnabled(false)?;
        controls.SetIsPlayEnabled(true)?;
        controls.SetIsPauseEnabled(true)?;
        controls.SetIsNextEnabled(true)?;
        controls.SetIsPreviousEnabled(true)?;
        let handler = TypedEventHandler::<
            SystemMediaTransportControls,
            SystemMediaTransportControlsButtonPressedEventArgs,
        >::new(move |_, args| {
            if let Some(args) = args.as_ref() {
                let button = match args.Button()? {
                    Btn::Play => Some(Button::Play),
                    Btn::Pause => Some(Button::Pause),
                    Btn::Next => Some(Button::Next),
                    Btn::Previous => Some(Button::Previous),
                    _ => None,
                };
                if let Some(button) = button {
                    if let Some(cmd) = button_to_command(button, current_track().is_playing) {
                        bus.broadcast(cmd);
                    }
                }
            }
            Ok(())
        });
        controls.ButtonPressed(&handler)?;
        Ok(())
    }

    fn try_create(hwnd: *mut c_void, bus: &RemoteBus) -> Option<SystemMediaTransportControls> {
        match controls_for(hwnd).and_then(|c| configure(&c, bus.clone()).map(|_| c)) {
            Ok(c) => Some(c),
            Err(e) => {
                log(&format!("GetForWindow/configure failed: {e}"));
                None
            }
        }
    }

    /// Creates the controller on the calling (tray) thread. Tries the message-only window first,
    /// then a hidden top-level window. Returns which window kind worked, or None if disabled.
    pub fn init(message_hwnd: *mut c_void, bus: RemoteBus) -> Option<&'static str> {
        // SAFETY: COM/WinRT initialisation for this thread; failure (e.g. already initialised) is non-fatal.
        unsafe {
            let _ = RoInitialize(RO_INIT_SINGLETHREADED);
        }
        let thumbnail = make_thumbnail().unwrap_or_else(|e| {
            log(&format!("thumbnail failed: {e}"));
            None
        });
        let (controls, own_window, kind) = if let Some(c) = try_create(message_hwnd, &bus) {
            (c, null_mut(), "message-only window")
        } else {
            let hidden = create_hidden_window();
            if hidden.is_null() {
                log("hidden window creation failed; media overlay disabled");
                return None;
            }
            match try_create(hidden, &bus) {
                Some(c) => (c, hidden, "hidden top-level window"),
                None => {
                    // SAFETY: hidden was created above by this thread.
                    unsafe { DestroyWindow(hidden) };
                    log("media overlay disabled");
                    return None;
                }
            }
        };
        CTRL.with(|c| {
            *c.borrow_mut() = Some(Smtc {
                controls,
                thumbnail,
                enabled: false,
                own_window,
            })
        });
        Some(kind)
    }

    fn apply_inner(s: &mut Smtc, subscribers: usize) -> windows::core::Result<()> {
        let track = current_track();
        let enable = should_enable(subscribers, &track.title);
        if !enable {
            if s.enabled {
                s.controls.SetIsEnabled(false)?;
                s.enabled = false;
            }
            return Ok(());
        }
        let status = if track.is_playing {
            MediaPlaybackStatus::Playing
        } else {
            MediaPlaybackStatus::Paused
        };
        s.controls.SetPlaybackStatus(status)?;
        let updater = s.controls.DisplayUpdater()?;
        updater.SetType(MediaPlaybackType::Music)?;
        let music = updater.MusicProperties()?;
        music.SetTitle(&HSTRING::from(track.title.as_str()))?;
        music.SetArtist(&HSTRING::from(track.artist.as_str()))?;
        music.SetAlbumTitle(&HSTRING::new())?;
        if let Some(t) = &s.thumbnail {
            updater.SetThumbnail(t)?;
        }
        updater.Update()?;
        if !s.enabled {
            s.controls.SetIsEnabled(true)?;
            s.enabled = true;
        }
        Ok(())
    }

    /// Applies the latest track state; must run on the thread that called `init`.
    pub fn apply(subscribers: usize) {
        CTRL.with(|c| {
            if let Some(s) = c.borrow_mut().as_mut() {
                if let Err(e) = apply_inner(s, subscribers) {
                    log(&format!("update failed: {e}"));
                }
            }
        });
    }

    /// Hides the flyout entry and releases the controller; must run on the `init` thread.
    pub fn disable() {
        CTRL.with(|c| {
            if let Some(s) = c.borrow_mut().take() {
                let _ = s.controls.SetIsEnabled(false);
                if !s.own_window.is_null() {
                    // SAFETY: the window was created by this thread.
                    unsafe { DestroyWindow(s.own_window) };
                }
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn play_pause_ignored_when_state_already_matches() {
        assert_eq!(button_to_command(Button::Play, false), Some("toggle"));
        assert_eq!(button_to_command(Button::Play, true), None);
        assert_eq!(button_to_command(Button::Pause, true), Some("toggle"));
        assert_eq!(button_to_command(Button::Pause, false), None);
    }

    #[test]
    fn next_previous_always_forwarded() {
        for playing in [true, false] {
            assert_eq!(button_to_command(Button::Next, playing), Some("next"));
            assert_eq!(button_to_command(Button::Previous, playing), Some("prev"));
        }
    }

    #[test]
    fn enable_requires_subscriber_and_title() {
        assert!(should_enable(1, "Song"));
        assert!(should_enable(3, " x "));
        assert!(!should_enable(0, "Song"));
        assert!(!should_enable(1, ""));
        assert!(!should_enable(1, "   "));
    }

    fn entry(w: u8, h: u8, size: u32, off: u32) -> Vec<u8> {
        let mut e = vec![w, h, 0, 0, 1, 0, 32, 0];
        e.extend_from_slice(&size.to_le_bytes());
        e.extend_from_slice(&off.to_le_bytes());
        e
    }

    fn png(tag: u8) -> Vec<u8> {
        let mut d = vec![0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
        d.push(tag);
        d
    }

    fn build_ico(images: &[(u8, Vec<u8>)]) -> Vec<u8> {
        let mut out = vec![0, 0, 1, 0];
        out.extend_from_slice(&(images.len() as u16).to_le_bytes());
        let mut off = 6 + 16 * images.len() as u32;
        for (dim, data) in images {
            out.extend(entry(*dim, *dim, data.len() as u32, off));
            off += data.len() as u32;
        }
        for (_, data) in images {
            out.extend_from_slice(data);
        }
        out
    }

    #[test]
    fn ico_picks_largest_png_with_zero_meaning_256() {
        let ico = build_ico(&[(16, png(1)), (0, png(2)), (128, png(3))]);
        assert_eq!(largest_png_in_ico(&ico).unwrap().last(), Some(&2));
        let ico = build_ico(&[(48, png(7)), (32, png(8))]);
        assert_eq!(largest_png_in_ico(&ico).unwrap().last(), Some(&7));
    }

    #[test]
    fn ico_rejects_garbage_and_non_png_entries() {
        assert!(largest_png_in_ico(&[]).is_none());
        assert!(largest_png_in_ico(b"not an icon").is_none());
        let bmp = build_ico(&[(32, vec![0x28, 0, 0, 0, 1])]);
        assert!(largest_png_in_ico(&bmp).is_none());
        // Entry pointing outside the file is skipped, not a panic.
        let mut bad = build_ico(&[(32, png(1))]);
        bad.truncate(bad.len() - 3);
        assert!(largest_png_in_ico(&bad).is_none());
    }

    #[test]
    fn embedded_icon_has_a_png_thumbnail() {
        let png = largest_png_in_ico(ICON_BYTES).expect("tono.ico contains a PNG image");
        assert!(png.len() > 1000);
    }

    /// Manual probe (needs a desktop session): `cargo test probe_smtc -- --ignored --nocapture`.
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn probe_smtc_window_kind() {
        use std::ptr::{null, null_mut};
        use windows_sys::Win32::UI::WindowsAndMessaging::{CreateWindowExW, HWND_MESSAGE};
        let kind = std::thread::spawn(|| unsafe {
            let class: Vec<u16> = "STATIC ".encode_utf16().collect();
            let hwnd = CreateWindowExW(0, class.as_ptr(), class.as_ptr(), 0, 0, 0, 0, 0, HWND_MESSAGE, null_mut(), null_mut(), null());
            assert!(!hwnd.is_null());
            let kind = win::init(hwnd, crate::remote::RemoteBus::new());
            set_state("Probe", "Artist", true);
            win::apply(1);
            win::disable();
            kind
        })
        .join()
        .unwrap();
        println!("SMTC window kind: {kind:?}");
        assert!(kind.is_some());
    }
}
