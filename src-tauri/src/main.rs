#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod library;
mod migrate;
mod remote;
mod server;
mod settings;
mod smtc;
mod startup_error;
mod tray;

use remote::RemoteBus;
use server::{APP_URL, BIND_ADDR};
use std::io::Write;
use tauri::{RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_window_state::StateFlags;

/// Same WebView2 arguments as the old launcher window (media keys stay with Tono, autoplay allowed).
const BROWSER_ARGS: &str =
    "--disable-features=HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required";

/// Argument registered with the Windows autostart entry: start hidden in the tray.
const AUTOSTART_ARG: &str = "--autostart";

/// (key, command) — all with Ctrl+Alt.
const HOTKEYS: [(Code, &str); 5] = [
    (Code::Space, "toggle"),
    (Code::ArrowRight, "next"),
    (Code::ArrowLeft, "prev"),
    (Code::ArrowUp, "volUp"),
    (Code::ArrowDown, "volDown"),
];

/// Appends a line to `%LOCALAPPDATA%\Tono\tono.log` (best-effort).
pub fn log_line(message: &str) {
    let Some(dir) = settings::config_dir() else {
        return;
    };
    let _ = std::fs::create_dir_all(&dir);
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(dir.join("tono.log"))
    {
        let _ = writeln!(f, "{message}");
    }
}

#[cfg(windows)]
fn error_box(text: &str) {
    use std::ptr::null_mut;
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
    let wide = |s: &str| s.encode_utf16().chain(std::iter::once(0)).collect::<Vec<u16>>();
    // SAFETY: both strings are NUL-terminated and outlive the call.
    unsafe {
        MessageBoxW(null_mut(), wide(text).as_ptr(), wide("Tono").as_ptr(), MB_OK | MB_ICONERROR);
    }
}

#[cfg(not(windows))]
fn error_box(_text: &str) {}

/// Binds the app port. When it is taken by another Tono (new app or old launcher) that one is
/// asked to show its window and this process exits; any other occupant is a fatal error.
fn bind_or_exit() -> tiny_http::Server {
    match tiny_http::Server::http(BIND_ADDR) {
        Ok(s) => s,
        Err(e) => {
            if server::tono_already_running() {
                server::ask_running_instance_to_show();
            } else {
                let kind = startup_error::classify_bind_error(e.as_ref());
                let log_path = settings::config_dir().map(|d| d.join("tono.log").display().to_string());
                let msg = startup_error::bind_error_message(BIND_ADDR, &e.to_string(), kind, log_path.as_deref());
                log_line(&msg);
                error_box(&msg);
            }
            std::process::exit(0);
        }
    }
}

fn main() {
    let bus = RemoteBus::new();
    let hotkey_bus = bus.clone();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::show_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![AUTOSTART_ARG]),
        ))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                // No VISIBLE flag: a window hidden to the tray must still show on the next start.
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |_app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let mods = Modifiers::CONTROL | Modifiers::ALT;
                    if let Some((_, cmd)) = HOTKEYS
                        .iter()
                        .find(|(code, _)| *shortcut == Shortcut::new(Some(mods), *code))
                    {
                        hotkey_bus.broadcast(cmd);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            let server = bind_or_exit();
            if let Some(dir) = settings::config_dir() {
                // Settings handed over by the old launcher; the page picks them up via GET /api/migrate.
                if migrate::load_pending(&dir, &migrate::STORE) {
                    log_line("pending migration payload loaded from launcher");
                }
            }
            let handle = app.handle().clone();
            let serve_bus = bus.clone();
            std::thread::Builder::new()
                .name("tono-http".into())
                .spawn(move || server::serve(server, serve_bus, handle))?;

            tray::start(app.handle(), bus.clone())?;
            library::init(bus.clone());
            let start_hidden = std::env::args().any(|a| a == AUTOSTART_ARG);

            let mut builder = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::External(APP_URL.parse().expect("valid app url")),
            )
            .title("Tono")
            .inner_size(1280.0, 820.0)
            .min_inner_size(900.0, 600.0)
            .visible(!start_hidden)
            .additional_browser_args(BROWSER_ARGS);
            if let Some(dir) = settings::config_dir() {
                // Same profile folder as the old launcher window: keeps localStorage / settings.
                builder = builder.data_directory(dir.join("WebView2"));
            }
            let window = builder.build()?;

            let hide_target = window.clone();
            window.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    // Hide instead of closing: music keeps playing and the tray stays.
                    api.prevent_close();
                    let _ = hide_target.hide();
                }
            });

            #[cfg(windows)]
            match window.hwnd() {
                Ok(hwnd) => match smtc::init(hwnd.0, bus.clone()) {
                    Some(kind) => log_line(&format!("media overlay registered via {kind} (tauri window)")),
                    None => log_line("media overlay unavailable"),
                },
                Err(e) => log_line(&format!("window hwnd unavailable: {e}")),
            }

            for (code, cmd) in HOTKEYS {
                let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), code);
                if let Err(e) = app.global_shortcut().register(shortcut) {
                    log_line(&format!("hotkey Ctrl+Alt+{cmd} could not be registered: {e}"));
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Tono");

    app.run(|_app, event| {
        if let RunEvent::Exit = event {
            #[cfg(windows)]
            smtc::disable();
        }
    });
}
