# Tono — Brand Identity, Standalone Launcher & Auto-Update Design

Date: 2026-12-06
Status: Proposed (awaiting user approval)
Project Root: `C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck`

---

## 1. Intent & Why

Transform the existing photo-free 3D Spotify web player (formerly **Müzik**) into **Tono** — a public, open-source, shareable desktop product hosted on GitHub.

Anyone on Windows should be able to download a single lightweight `Tono.exe` from GitHub Releases, double-click it (with zero Node.js installation or manual terminal setup), connect their own Spotify Client ID (BYO-API) in under a minute, and receive future updates automatically.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **New Identity ("Tono"):** Rebrand UI title, manifest, icons, shortcuts, and documentation to **Tono** — soft, effortless to pronounce in Turkish & English, with quiet audiophile hardware authority.
- **Tasteful Minimal Logo:** Craft a sharp, geometric, scalable vector logo (`public/icon.svg`, `public/tono.ico`, launcher `.exe` icon) that reads cleanly at `16px` taskbar/favicon size and large hero display.
- **Zero-Dependency Windows App (`Tono.exe`):** A single native Rust binary (~4–7 MB) that embeds the compiled Vite `dist/` bundle, runs a built-in localhost HTTP server on `http://127.0.0.1:5173`, and opens Tono in a clean frameless app window via the system's Chrome/Edge/Brave (`--app=...`) so Spotify's Widevine DRM works 100% natively.
- **Automatic Update Infrastructure:** Built-in GitHub Releases version check + safe Windows self-update (download new `Tono.exe`, atomic rename swap, relaunch) exposed to the Tono web UI via local `/api/update/*` endpoints, plus a GitHub Actions release pipeline (`.github/workflows/release.yml`).
- **Public BYO-API Onboarding:** Polish `SpotifyConnectModal` so first-time public users have a crystal-clear 3-step guide to create/paste their own free Spotify Client ID (`http://127.0.0.1:5173/callback`).

### Non-Goals (Phase 1)
- **YouTube Music integration:** Explicitly deferred to **Phase 2** as a separate source adapter project once Tono v1.0 is packaged and shipping.
- **macOS / Linux packaging:** Phase 1 targets Windows x64 (`Tono.exe`). The Rust launcher architecture stays cross-platform-friendly for future macOS/Linux builds.
- **Shared/hosted Spotify Client ID:** Users always authenticate with their own Client ID so there is no 25-user Spotify Developer Mode bottleneck.

### Anti-Goals
- Never require end users to install Node.js, Git, or run terminal scripts.
- Never break Spotify Widevine DRM playback (the reason Tauri/WebView2 was ruled out).
- Never introduce album/playlist cover images or `<img>` tags — Tono remains strictly photo-free.
- Never flash a black CMD console window on startup (`#![windows_subsystem = "windows"]`).

---

## 3. Architectural Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. Lightweight Native Rust Launcher (`Tono.exe`) + Embedded `dist/` + Chrome/Edge `--app`** | Single ~5 MB Rust binary embeds built frontend, serves `127.0.0.1:5173`, opens system Chrome/Edge in `--app` mode, handles GitHub Releases auto-update. | Relies on Chrome or Edge being installed (Edge is pre-installed on all Windows 10/11 PCs). Tiny size, instant launch, 100% native Widevine DRM, full 120fps WebGL/GLSL speed. | **Picked (User approved)** |
| **2. Castlabs Electron + `electron-updater`** | Bundled DRM-enabled Chromium + Node server + full native window. | ~130–160 MB installer, higher RAM usage, heavier build/maintenance pipeline. | Rejected |
| **3. Tauri v2 (Rust + WebView2)** | Lightweight native window using Windows WebView2. | Spotify Web Playback SDK Widevine DRM is unreliable/unavailable in WebView2 on many Windows setups. | Ruled out |

---

## 4. Detailed Design

### 4.1 Brand Identity & Logo (`Tono`)
- **Name:** `Tono` (title: `Tono — Spatial Audio Deck`)
- **Logo Direction (User sketch approved):**
  - **Architectural `T` + 4-Point Star (`✦`):** A crisp, precision-cut geometric `T` whose right crossbar seamlessly blooms into a sharp, symmetric 4-pointed concave star (`✦`). Rendered inside a deep obsidian squircle with a subtle hairline rim and gentle dual-tone luminance on the star so it stays razor-sharp from `16px` taskbar/favicon up to `512px` README hero.
- **Assets generated:** `public/icon.svg`, `public/tono.ico` (multi-size 16/32/48/64/128/256px), `public/manifest.json`, `index.html`, and embedded Windows `.exe` icon via Rust `winres`.

### 4.2 Native Rust Launcher (`launcher/` crate inside repo)
- **Toolchain (Builder's call — verified installed locally):** Rust (`cargo 1.100.1`), `tiny_http` (or `axum`/`rouille` — lightweight sync HTTP server), `rust-embed` (bakes `../dist` directly into the binary at compile time), `ureq` (lightweight HTTPS client for GitHub API & binary download, zero heavy async runtime bloat), `serde` + `serde_json`, `winres` (Windows `.exe` icon & version metadata).
- **Single-Instance & Startup Flow:**
  1. Clean up any leftover `Tono.exe.old` from a previous self-update.
  2. Probe `http://127.0.0.1:5173/api/health`.
     - If already running (same app), simply open/focus the `--app` window and exit cleanly.
  3. Bind embedded HTTP server on `127.0.0.1:5173`:
     - Serves embedded `dist/` assets with correct MIME types and SPA fallback (`/callback` → `index.html`).
     - Exposes local launcher API:
       - `GET /api/health` → `{ "app": "tono", "version": "1.0.0" }`
       - `GET /api/update/check` → queries `https://api.github.com/repos/<REPO>/releases/latest`, compares semver against compiled version, returns `{ "currentVersion", "latestVersion", "updateAvailable", "releaseNotes", "downloadUrl", "releaseUrl" }`.
       - `POST /api/update/apply` → downloads `Tono.exe` asset from the latest GitHub Release to `Tono.exe.new`, verifies non-empty PE header (`MZ`), renames running `Tono.exe` → `Tono.exe.old`, moves `Tono.exe.new` → `Tono.exe`, spawns the new `Tono.exe`, and exits the old process cleanly.
  4. Locate browser in order: Chrome → Edge → Brave, and launch with `--app=http://127.0.0.1:5173` (using a dedicated `--user-data-dir=%LOCALAPPDATA%\Tono\browser-profile` optional or default profile so Spotify login persists cleanly). *Note: Using default profile lets users reuse existing Spotify browser login; we will default to default profile with `--app=http://127.0.0.1:5173` so login is effortless.*
  5. Stay resident in background (no console window) while the app window is open; exit gracefully when the launched app process closes (or expose `/api/shutdown`).

### 4.3 In-App Update UI & Public BYO-API Onboarding
- **Update Pill (`TopBar.tsx`):** On mount, Tono quietly calls `GET /api/update/check` (fails silently in pure web/dev mode when launcher isn't running). If `updateAvailable === true`, a subtle minimal pill (`v1.x.x hazır · Güncelle`) appears in the TopBar. Clicking it calls `POST /api/update/apply`, shows progress state, and automatically reloads when the new binary restarts.
- **Public BYO-API Onboarding (`SpotifyConnectModal.tsx`):**
  - Clear, friendly 3-step Turkish guide with copy-to-clipboard button for `http://127.0.0.1:5173/callback`, direct link to Spotify Developer Dashboard, and explanation that each user's own Client ID stays 100% local in their browser.
- **GitHub Actions CI/CD (`.github/workflows/release.yml`):**
  - Triggered on git tags `v*` (e.g., `v1.0.0`).
  - Runs on `windows-latest`: `npm ci`, `npm test -- --run`, `npm run build`, `cargo build --release --manifest-path launcher/Cargo.toml`, and publishes `Tono.exe` directly to GitHub Releases.

---

## 5. Open Decisions Left to Confirm
1. **Logo Concept:** Which of the 3 Tono logo directions (1: Rotary Dial `T`, 2: Harmonic Wave `T`, 3: Sculpted Keycap `T`) feels most like Tono?
2. **GitHub Repository:** What `kullanici-adi/repo-adi` should the auto-updater point to (e.g., `cebba/tono`)? (Can also be changed anytime in one config line.)
