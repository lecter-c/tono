# Tono Brand Identity, Native Launcher & Auto-Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand the app to **Tono** with a custom geometric `T + 4-Point Star (✦)` logo, polish public BYO-API onboarding, add in-app update notification, build a zero-dependency native Rust `Tono.exe` launcher with embedded `dist/` and GitHub Releases self-updating, and add a GitHub Actions release workflow.

**Architecture:** Vite compiles the React/Three.js frontend to `dist/`. A lightweight Rust crate in `launcher/` embeds `dist/` at compile time (`rust-embed`), serves it on `127.0.0.1:5173` (`tiny_http`), exposes `/api/health` and `/api/update/*`, launches Chrome/Edge/Brave in `--app` mode for native Widevine DRM, and self-updates from GitHub Releases (`ureq`).

**Tech Stack:** React 19, TypeScript, Vite 6, Vitest, Rust (`cargo`, `tiny_http`, `rust-embed`, `ureq`, `serde`, `winres`), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-06-tono-desktop-launcher-design.md`

## Global Constraints
- Strictly photo-free UI: zero `<img>` tags or album/playlist cover placeholders.
- 60–120fps fluid performance: zero per-frame React re-renders.
- Zero console window flash in release `Tono.exe` (`windows_subsystem = "windows"`).
- BYO-API: every public user connects their own Spotify Client ID with `http://127.0.0.1:5173/callback`.
- Never kill the user's running preview server on `127.0.0.1:5173` during development.

## Review Focus
- Running `Tono.exe` twice must not fail on port 5173 bind; it must detect `/api/health` and open the app window.
- Pure web/dev mode (without `Tono.exe`) must silently ignore `/api/update/check` failures with zero console errors or toast spam.
- Self-update must verify downloaded file starts with PE header `MZ` before replacing the running binary.
- SPA callback route `/callback?code=...` must serve `index.html` from embedded assets so Spotify OAuth PKCE completes cleanly.
- Semver comparison (`1.0.0` vs `v1.0.1` vs `1.10.0`) must handle `v` prefixes and multi-digit version numbers accurately.

---

### Task 1: Tono Brand Identity, `T + ✦` Vector Logo & Multi-Size `.ico`
- [ ] Create `public/icon.svg` with the architectural `T` + right-arm 4-pointed star (`✦`) mark.
- [ ] Generate multi-resolution `public/tono.ico` (16/32/48/64/128/256px) for browser favicon, Windows shortcuts, and `Tono.exe` resource.
- [ ] Update `index.html`, `public/manifest.json`, `src/components/layout/TopBar.tsx`, `src/components/spotify/SpotifyConnectModal.tsx`, and `src/App.smoke.test.tsx` to **Tono** branding + crisp 3-step BYO-API onboarding.

### Task 2: In-App Update Client & TopBar Update Pill
- [ ] Create `src/lib/updater.ts` (`checkForUpdate`, `applyUpdate`, `compareSemver`) and `src/lib/updater.test.ts`.
- [ ] Wire subtle `vX.Y.Z · Güncelle` pill in `TopBar.tsx` when running inside `Tono.exe` and an update is available.

### Task 3: Native Rust `Tono.exe` Launcher (`launcher/`)
- [ ] Create `launcher/Cargo.toml`, `launcher/build.rs` (embeds `../public/tono.ico`), and `launcher/src/main.rs` with unit tests for semver comparison, MIME types, and PE validation.
- [ ] Verify `cargo test` and `cargo build --release` succeed and produce `launcher/target/release/Tono.exe`.

### Task 4: GitHub Actions Release Pipeline & Public `README.md`
- [ ] Create `.github/workflows/release.yml` for automated `v*` tag releases of `Tono.exe`.
- [ ] Write public `README.md` showcasing Tono's `T + ✦` logo, features, and 1-minute Spotify Client ID setup.

### Task 5: Full Verification & Commit
- [ ] Run `npm test -- --run`, `npx tsc --noEmit`, `npm run build`, `cargo test`, `cargo build --release`.
- [ ] Commit all changes cleanly to git.
