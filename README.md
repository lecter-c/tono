<div align="center">
  <img src="./public/icon.svg" alt="Tono Emblem" width="88" height="88" />
  <h1>Tono</h1>
  <p><strong>Photo-free, 120fps Spatial UI &amp; 3D hardware Spotify deck for Windows.</strong></p>
  <p>Zero album-cover clutter · Real Three.js 3D transport keys · GLSL fragment shaders · BYO Spotify API · Auto-updating single <code>Tono.exe</code></p>
</div>

---

## Highlights

- **Strictly Photo-Free Spatial UI:** Pure typography, glassmorphism, VisionOS specular glint, analog OLED film grain, and cinematic vignette.
- **Real Three.js 3D Hardware Deck:** 8 sculpted 3D key shapes (`keycap`, `disc`, `capsule`, `block`, `octagon`, `diamond`, `arcade`, `minimalTile`), 10 surface materials, 4 precision glyph styles, 4 shape-matched LED rims, 5 chassis styles, movable studio lighting, and mechanical Web Audio click sounds.
- **GLSL Shaders & 120fps Interactive Canvas:** Real-time WebGL Liquid Silk (`silkShader`) and Dark Holographic Plasma (`plasmaShader`), plus 4 interactive canvas & 3 infinite 360° 3D backgrounds.
- **Zero-Dependency Windows Launcher (`Tono.exe`):** Embedded localhost server (`127.0.0.1:5173`), native Widevine DRM support via Chrome/Edge `--app` mode, and built-in GitHub Releases auto-updater.
- **Bring Your Own Spotify API (BYO-API):** Connect with your own free Spotify Developer Client ID in 60 seconds — no shared quota limits, tokens stay 100% local.

---

## Quick Start (1-Click Install on Windows)

### Option 1 — 1-Line PowerShell Installer *(Recommended)*
Open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex
```

Automatically installs `Tono.exe` to `%LOCALAPPDATA%\Tono`, adds Desktop & Start Menu shortcuts, and launches **Tono**.

### Option 2 — Direct Download
1. Download **`Tono-Setup.cmd`** (1-click installer) or portable **`Tono.exe`** from the latest [GitHub Release](https://github.com/lecter-c/tono/releases/latest).
2. Double-click to launch — no Node.js or manual setup required.
3. Click the status dot in the top-left corner to connect your own Spotify API (BYO-API):
   - Create a free app on [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
   - Add Redirect URI: `http://127.0.0.1:5173/callback`
   - Enable **Web API** & **Web Playback SDK**, then paste your **Client ID** into Tono.

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `←` / `→` | Previous / Next track |
| `M` | Mute / Unmute |
| `Z` | Zen Stage Mode |
| `Q` | Queue Drawer |
| `C` | Customization Studio |
| `Ctrl + K` | Command Palette |

---

## Building from Source

```powershell
# 1. Install dependencies & build the web UI
npm ci
npm test -- --run
npm run build

# 2. Build the single-file native Tono.exe (set your GitHub repo for auto-updates)
$env:TONO_GITHUB_REPO = "your-username/tono"
cargo test --manifest-path launcher/Cargo.toml
cargo build --release --manifest-path launcher/Cargo.toml
# Output: launcher/target/release/Tono.exe
```

## Releasing New Versions (Auto-Update)

Run one command to bump versions, verify tests, tag, and publish:

```powershell
.\release.ps1 1.0.1
```

GitHub Actions (`.github/workflows/release.yml`) automatically builds `Tono.exe` and publishes it to GitHub Releases. Every user's running **Tono** detects the new version in the top bar and updates in one click.
