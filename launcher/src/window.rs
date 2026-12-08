//! Window host: Chrome `--app` (default) or an own WebView2 window.
//! The main thread always runs the tao event loop; the HTTP server and tray live on other threads.

use crate::remote::RemoteBus;
use crate::settings::{self, WindowMode};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};

static BUS: OnceLock<RemoteBus> = OnceLock::new();
static MODE: Mutex<WindowMode> = Mutex::new(WindowMode::Chrome);
/// Set when WebView2 could not be used; Chrome is used for the rest of this session.
static FALLBACK: AtomicBool = AtomicBool::new(false);
static WEBVIEW_AVAILABLE: AtomicBool = AtomicBool::new(false);

pub fn log(message: &str) {
    if let Ok(exe) = std::env::current_exe() {
        crate::append_update_log(&exe, &format!("window: {message}"));
    }
}

pub fn configured_mode() -> WindowMode {
    MODE.lock().map(|m| *m).unwrap_or(WindowMode::Chrome)
}

pub fn set_configured_mode(mode: WindowMode) {
    if let Ok(mut m) = MODE.lock() {
        *m = mode;
    }
}

pub fn webview_available() -> bool {
    WEBVIEW_AVAILABLE.load(Ordering::SeqCst)
}

/// True when the UI is (or should be) hosted by the WebView2 window right now.
pub fn effective_webview() -> bool {
    configured_mode() == WindowMode::Webview && !FALLBACK.load(Ordering::SeqCst)
}

pub fn set_fallback(value: bool) {
    FALLBACK.store(value, Ordering::SeqCst);
}

/// Loads the saved mode and probes the WebView2 runtime. Call once on the main thread.
pub fn init(bus: RemoteBus) {
    let _ = BUS.set(bus);
    let available = imp::probe_runtime();
    WEBVIEW_AVAILABLE.store(available, Ordering::SeqCst);
    let mode = settings::load_mode();
    set_configured_mode(mode);
    if mode == WindowMode::Webview && !available {
        log("windowMode=webview but WebView2 runtime is missing; using Chrome for this session");
        set_fallback(true);
    }
}

/// Brings the UI to the front: shows/recreates the WebView2 window, or wakes/reopens Chrome.
pub fn show() {
    if effective_webview() {
        send(UiCmd::Show);
    } else if let Some(bus) = BUS.get() {
        // No live subscriber means the app window is closed: reopen it.
        if bus.broadcast("show") == 0 {
            crate::launch_app_window(crate::APP_URL);
        }
    }
}

/// Applies a mode change requested over HTTP. Err(()) = webview requested but unavailable.
pub fn switch_mode(mode: WindowMode) -> Result<(), ()> {
    if mode == WindowMode::Webview && !webview_available() {
        return Err(());
    }
    let was_webview = effective_webview();
    set_configured_mode(mode);
    set_fallback(false);
    match mode {
        WindowMode::Webview => send(UiCmd::Show),
        WindowMode::Chrome => {
            if was_webview {
                send(UiCmd::Close);
                crate::launch_app_window(crate::APP_URL);
            }
        }
    }
    Ok(())
}

#[derive(Debug, Clone, Copy)]
pub enum UiCmd {
    Show,
    Close,
    Quit,
}

#[cfg(not(windows))]
mod imp {
    use super::UiCmd;
    pub fn probe_runtime() -> bool {
        false
    }
    pub fn send(_cmd: UiCmd) {}
    pub fn run(_open_webview: bool) -> ! {
        loop {
            std::thread::park();
        }
    }
    pub fn runtime_version() -> Option<String> {
        None
    }
}

#[cfg(windows)]
mod imp {
    use super::{log, UiCmd};
    use std::sync::{Mutex, OnceLock};
    use tao::dpi::LogicalSize;
    use tao::event::{Event, WindowEvent};
    use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget};
    use tao::platform::windows::IconExtWindows;
    use tao::window::{Icon, Window, WindowBuilder};
    use wry::{WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows};

    static PROXY: OnceLock<Mutex<EventLoopProxy<UiCmd>>> = OnceLock::new();

    const BROWSER_ARGS: &str =
        "--disable-features=HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required";

    pub fn runtime_version() -> Option<String> {
        wry::webview_version().ok()
    }

    pub fn probe_runtime() -> bool {
        runtime_version().is_some()
    }

    pub fn send(cmd: UiCmd) {
        match PROXY.get().and_then(|p| p.lock().ok()) {
            Some(p) => {
                if p.send_event(cmd).is_err() {
                    log("event loop is gone");
                }
            }
            None => log("event loop not ready"),
        }
    }

    struct Ui {
        window: Window,
        _webview: WebView,
    }

    fn create(target: &EventLoopWindowTarget<UiCmd>, ctx: &mut WebContext) -> Result<Ui, String> {
        let mut builder = WindowBuilder::new()
            .with_title("Tono")
            .with_inner_size(LogicalSize::new(1280.0, 820.0));
        if let Ok(icon) = Icon::from_resource(1, None) {
            builder = builder.with_window_icon(Some(icon));
        }
        let window = builder.build(target).map_err(|e| format!("window: {e}"))?;
        let webview = WebViewBuilder::new_with_web_context(ctx)
            .with_url(crate::APP_URL)
            .with_additional_browser_args(BROWSER_ARGS)
            .build(&window)
            .map_err(|e| format!("webview: {e}"))?;
        Ok(Ui { window, _webview: webview })
    }

    fn fall_back_to_chrome(reason: &str) {
        log(&format!("WebView2 failed ({reason}); using Chrome for this session"));
        super::set_fallback(true);
        crate::launch_app_window(crate::APP_URL);
    }

    pub fn run(open_webview: bool) -> ! {
        let event_loop = EventLoopBuilder::<UiCmd>::with_user_event().build();
        let _ = PROXY.set(Mutex::new(event_loop.create_proxy()));
        if open_webview {
            send(UiCmd::Show);
        }
        let data_dir = crate::settings::config_dir().map(|d| d.join("WebView2"));
        let mut ctx = WebContext::new(data_dir);
        let mut ui: Option<Ui> = None;

        event_loop.run(move |event, target, control_flow| {
            *control_flow = ControlFlow::Wait;
            match event {
                Event::UserEvent(UiCmd::Show) => {
                    if let Some(u) = &ui {
                        u.window.set_visible(true);
                        u.window.set_minimized(false);
                        u.window.set_focus();
                    } else {
                        match create(target, &mut ctx) {
                            Ok(u) => ui = Some(u),
                            Err(e) => fall_back_to_chrome(&e),
                        }
                    }
                }
                Event::UserEvent(UiCmd::Close) => ui = None,
                Event::UserEvent(UiCmd::Quit) => {
                    ui = None;
                    *control_flow = ControlFlow::Exit;
                }
                Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                    // Hide instead of closing: music keeps playing and the tray stays.
                    if let Some(u) = &ui {
                        u.window.set_visible(false);
                    }
                }
                _ => {}
            }
        })
    }
}

pub use imp::run;

fn send(cmd: UiCmd) {
    imp::send(cmd);
}

/// Stops the event loop (and so the process). Falls back to a hard exit if it does not react.
pub fn quit() {
    send(UiCmd::Quit);
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_secs(3));
        std::process::exit(0);
    });
}

#[cfg(test)]
mod tests {
    /// Manual probe: `cargo test probe_webview2 -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn probe_webview2_runtime() {
        println!("WebView2 runtime version: {:?}", super::imp::runtime_version());
    }
}
