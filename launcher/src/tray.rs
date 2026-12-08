//! Windows system-tray icon, tray menu and global hotkeys.
//! Everything here is best-effort: on any Win32 failure the launcher keeps running without a tray.

use crate::remote::RemoteBus;

#[cfg(not(windows))]
pub fn start(_bus: RemoteBus) {}
#[cfg(not(windows))]
pub fn update_tooltip() {}
#[cfg(not(windows))]
pub fn remove_icon() {}
#[cfg(not(windows))]
pub fn refresh_smtc() {}

#[cfg(windows)]
pub use win::{refresh_smtc, remove_icon, start, update_tooltip};

#[cfg(windows)]
mod win {
    use super::RemoteBus;
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicIsize, AtomicU32, Ordering};
    use std::sync::OnceLock;
    use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        RegisterHotKey, UnregisterHotKey, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT, VK_DOWN, VK_LEFT,
        VK_RIGHT, VK_SPACE, VK_UP,
    };
    use windows_sys::Win32::UI::Shell::{
        Shell_NotifyIconW, NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NIM_MODIFY,
        NOTIFYICONDATAW,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        AppendMenuW, CreatePopupMenu, CreateWindowExW, DefWindowProcW, DestroyMenu,
        DispatchMessageW, GetCursorPos, GetMessageW, LoadIconW, PostMessageW, PostQuitMessage,
        RegisterClassW, RegisterWindowMessageW, SendMessageTimeoutW, SetForegroundWindow, TrackPopupMenu,
        TranslateMessage, HWND_MESSAGE, IDI_APPLICATION, MF_SEPARATOR, MF_STRING, MSG, SMTO_ABORTIFHUNG, TPM_RETURNCMD,
        TPM_RIGHTBUTTON, WM_APP, WM_DESTROY, WM_HOTKEY, WM_LBUTTONUP, WM_NULL, WM_RBUTTONUP,
        WNDCLASSW,
    };

    static BUS: OnceLock<RemoteBus> = OnceLock::new();
    /// Tray window handle shared across threads (0 = no tray window).
    static HWND_SLOT: AtomicIsize = AtomicIsize::new(0);
    static TASKBAR_CREATED: AtomicU32 = AtomicU32::new(0);

    const WM_TRAY: u32 = WM_APP;
    const WM_TOOLTIP: u32 = WM_APP + 1;
    /// Re-evaluates the media-overlay (SMTC) state on the tray thread.
    const WM_SMTC: u32 = WM_APP + 2;
    /// Hides and releases the media-overlay registration (shutdown).
    const WM_SMTC_OFF: u32 = WM_APP + 3;
    const ICON_ID: u32 = 1;

    const ID_TOGGLE: usize = 1001;
    const ID_NEXT: usize = 1002;
    const ID_PREV: usize = 1003;
    const ID_SHOW: usize = 1004;
    const ID_QUIT: usize = 1005;

    /// (hotkey id, virtual key, command)
    const HOTKEYS: [(i32, u16, &str); 5] = [
        (1, VK_SPACE, "toggle"),
        (2, VK_RIGHT, "next"),
        (3, VK_LEFT, "prev"),
        (4, VK_UP, "volUp"),
        (5, VK_DOWN, "volDown"),
    ];

    fn log(message: &str) {
        if let Ok(exe) = std::env::current_exe() {
            crate::append_update_log(&exe, &format!("tray: {message}"));
        }
    }

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    fn new_nid(hwnd: HWND) -> NOTIFYICONDATAW {
        // SAFETY: NOTIFYICONDATAW is a plain C struct; all-zero is a valid initial state.
        let mut nid: NOTIFYICONDATAW = unsafe { std::mem::zeroed() };
        nid.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
        nid.hWnd = hwnd;
        nid.uID = ICON_ID;
        nid
    }

    fn fill_tip(nid: &mut NOTIFYICONDATAW, text: &str) {
        // szTip holds 128 UTF-16 units; keep the last one as the terminator.
        for (i, u) in text.encode_utf16().take(127).enumerate() {
            nid.szTip[i] = u;
        }
    }

    fn current_tooltip() -> String {
        BUS.get().map(|b| b.tooltip()).unwrap_or_else(|| "Tono".to_string())
    }

    fn add_icon(hwnd: HWND) {
        let mut nid = new_nid(hwnd);
        nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
        nid.uCallbackMessage = WM_TRAY;
        // SAFETY: plain Win32 calls with valid arguments; a null result is handled by the fallback.
        unsafe {
            // Resource id 1 is the icon embedded by winres (MAKEINTRESOURCE(1)).
            #[allow(clippy::manual_dangling_ptr)]
            let mut icon = LoadIconW(GetModuleHandleW(null()), 1usize as *const u16);
            if icon.is_null() {
                icon = LoadIconW(null_mut(), IDI_APPLICATION);
            }
            nid.hIcon = icon;
        }
        fill_tip(&mut nid, &current_tooltip());
        // SAFETY: nid is fully initialised and outlives the call.
        if unsafe { Shell_NotifyIconW(NIM_ADD, &nid) } == 0 {
            log("Shell_NotifyIconW(NIM_ADD) failed");
        }
    }

    fn modify_tip(hwnd: HWND) {
        let mut nid = new_nid(hwnd);
        nid.uFlags = NIF_TIP;
        fill_tip(&mut nid, &current_tooltip());
        // SAFETY: nid is fully initialised and outlives the call.
        unsafe { Shell_NotifyIconW(NIM_MODIFY, &nid) };
    }

    /// Removes the tray icon; safe to call from any thread, and when no tray exists.
    pub fn remove_icon() {
        let raw = HWND_SLOT.swap(0, Ordering::SeqCst);
        if raw == 0 {
            return;
        }
        // SAFETY: SendMessageTimeoutW is thread-safe; the controller lives on the tray thread, so
        // the shutdown is delivered there. A hung/stale window just times out.
        unsafe {
            SendMessageTimeoutW(raw as HWND, WM_SMTC_OFF, 0, 0, SMTO_ABORTIFHUNG, 500, null_mut());
        }
        let nid = new_nid(raw as HWND);
        // SAFETY: nid is fully initialised; deleting an already-removed icon is harmless.
        unsafe { Shell_NotifyIconW(NIM_DELETE, &nid) };
    }

    /// Asks the tray thread to refresh the tooltip from the shared bus text.
    pub fn update_tooltip() {
        let raw = HWND_SLOT.load(Ordering::SeqCst);
        if raw != 0 {
            // SAFETY: PostMessageW is thread-safe; a stale handle just fails.
            unsafe { PostMessageW(raw as HWND, WM_TOOLTIP, 0, 0) };
        }
    }

    /// Asks the tray thread to re-apply the media-overlay state (track or subscribers changed).
    pub fn refresh_smtc() {
        let raw = HWND_SLOT.load(Ordering::SeqCst);
        if raw != 0 {
            // SAFETY: PostMessageW is thread-safe; a stale handle just fails.
            unsafe { PostMessageW(raw as HWND, WM_SMTC, 0, 0) };
        }
    }

    fn broadcast(cmd: &str) {
        if let Some(bus) = BUS.get() {
            bus.broadcast(cmd);
        }
    }

    fn show_window() {
        crate::window::show();
    }

    fn quit() {
        remove_icon();
        // Stops the main-thread event loop (hard-exits after a short grace period).
        crate::window::quit();
    }

    fn show_menu(hwnd: HWND) {
        // SAFETY: standard popup-menu sequence on the tray thread; menu is destroyed before return.
        unsafe {
            let menu = CreatePopupMenu();
            if menu.is_null() {
                return;
            }
            let items = [
                (ID_TOGGLE, "Oynat / Duraklat"),
                (ID_NEXT, "Sonraki"),
                (ID_PREV, "Önceki"),
                (0, ""),
                (ID_SHOW, "Pencereyi göster"),
                (ID_QUIT, "Tono'yu kapat"),
            ];
            for (id, label) in items {
                if id == 0 {
                    AppendMenuW(menu, MF_SEPARATOR, 0, null());
                } else {
                    AppendMenuW(menu, MF_STRING, id, wide(label).as_ptr());
                }
            }
            let mut pt = POINT { x: 0, y: 0 };
            GetCursorPos(&mut pt);
            // Required so the menu closes when the user clicks elsewhere.
            SetForegroundWindow(hwnd);
            let chosen = TrackPopupMenu(
                menu,
                TPM_RETURNCMD | TPM_RIGHTBUTTON,
                pt.x,
                pt.y,
                0,
                hwnd,
                null(),
            );
            PostMessageW(hwnd, WM_NULL, 0, 0);
            DestroyMenu(menu);
            match chosen as usize {
                ID_TOGGLE => broadcast("toggle"),
                ID_NEXT => broadcast("next"),
                ID_PREV => broadcast("prev"),
                ID_SHOW => show_window(),
                ID_QUIT => quit(),
                _ => {}
            }
        }
    }

    unsafe extern "system" fn wndproc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_TRAY => {
                match (lparam & 0xFFFF) as u32 {
                    WM_LBUTTONUP => show_window(),
                    WM_RBUTTONUP => show_menu(hwnd),
                    _ => {}
                }
                0
            }
            WM_HOTKEY => {
                if let Some((_, _, cmd)) = HOTKEYS.iter().find(|(id, _, _)| *id as usize == wparam) {
                    broadcast(cmd);
                }
                0
            }
            WM_TOOLTIP => {
                modify_tip(hwnd);
                0
            }
            WM_SMTC => {
                crate::smtc::apply(BUS.get().map(|b| b.subscriber_count()).unwrap_or(0));
                0
            }
            WM_SMTC_OFF => {
                crate::smtc::disable();
                0
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                0
            }
            _ => {
                let created = TASKBAR_CREATED.load(Ordering::SeqCst);
                if created != 0 && msg == created {
                    // Explorer restarted: the icon is gone, add it again.
                    add_icon(hwnd);
                    return 0;
                }
                DefWindowProcW(hwnd, msg, wparam, lparam)
            }
        }
    }

    fn run() {
        // SAFETY: standard message-only window + message loop owned by this thread.
        unsafe {
            let hinst = GetModuleHandleW(null());
            let class_name = wide("TonoTrayWindow");
            let mut wc: WNDCLASSW = std::mem::zeroed();
            wc.lpfnWndProc = Some(wndproc);
            wc.hInstance = hinst;
            wc.lpszClassName = class_name.as_ptr();
            if RegisterClassW(&wc) == 0 {
                log("RegisterClassW failed; running without tray");
                return;
            }
            let title = wide("Tono");
            let hwnd = CreateWindowExW(
                0,
                class_name.as_ptr(),
                title.as_ptr(),
                0,
                0,
                0,
                0,
                0,
                HWND_MESSAGE,
                null_mut(),
                hinst,
                null(),
            );
            if hwnd.is_null() {
                log("CreateWindowExW failed; running without tray");
                return;
            }
            TASKBAR_CREATED.store(RegisterWindowMessageW(wide("TaskbarCreated").as_ptr()), Ordering::SeqCst);
            HWND_SLOT.store(hwnd as isize, Ordering::SeqCst);
            add_icon(hwnd);

            if let Some(bus) = BUS.get() {
                match crate::smtc::init(hwnd, bus.clone()) {
                    Some(kind) => log(&format!("media overlay registered via {kind}")),
                    None => log("media overlay unavailable"),
                }
            }

            for (id, vk, cmd) in HOTKEYS {
                if RegisterHotKey(hwnd, id, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, vk as u32) == 0 {
                    log(&format!("hotkey Ctrl+Alt+{cmd} could not be registered (in use?)"));
                }
            }

            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            for (id, _, _) in HOTKEYS {
                UnregisterHotKey(hwnd, id);
            }
        }
        remove_icon();
    }

    pub fn start(bus: RemoteBus) {
        let _ = BUS.set(bus);
        let _ = std::thread::Builder::new()
            .name("tono-tray".into())
            .spawn(run);
    }
}
