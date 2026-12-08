//! System-tray icon + menu (Tauri tray API) and the thread hops for tooltip / SMTC updates.
//! Global hotkeys live in `main.rs` (global-shortcut plugin).

use crate::remote::RemoteBus;
use std::sync::OnceLock;
use tauri::menu::MenuBuilder;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

const TRAY_ID: &str = "main";

static APP: OnceLock<AppHandle> = OnceLock::new();
static BUS: OnceLock<RemoteBus> = OnceLock::new();

/// Brings the main window to the front (also used by single-instance and `/api/window/show`).
pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

pub fn start(app: &AppHandle, bus: RemoteBus) -> tauri::Result<()> {
    let _ = APP.set(app.clone());
    let _ = BUS.set(bus.clone());

    let menu = MenuBuilder::new(app)
        .text("toggle", "Oynat / Duraklat")
        .text("next", "Sonraki")
        .text("prev", "Önceki")
        .separator()
        .text("show", "Pencereyi göster")
        .text("quit", "Tono'yu kapat")
        .build()?;

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip(bus.tooltip())
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            id @ ("toggle" | "next" | "prev") => {
                bus.broadcast(id);
            }
            "show" => show_main(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

/// Refreshes the tray tooltip from the shared bus text; safe to call from any thread.
pub fn update_tooltip() {
    if let (Some(app), Some(bus)) = (APP.get(), BUS.get()) {
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            let _ = tray.set_tooltip(Some(bus.tooltip()));
        }
    }
}

/// Asks the main thread to re-apply the media-overlay (SMTC) state; safe from any thread.
#[cfg(windows)]
pub fn refresh_smtc() {
    if let (Some(app), Some(bus)) = (APP.get(), BUS.get()) {
        let bus = bus.clone();
        let _ = app.run_on_main_thread(move || crate::smtc::apply(bus.subscriber_count()));
    }
}

#[cfg(not(windows))]
pub fn refresh_smtc() {}
