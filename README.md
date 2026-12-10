<div align="center">
  <img src="./public/icon.svg" alt="Tono Emblem" width="88" height="88" />
  <h1>Tono</h1>
  <p><strong>Photo-free, 120fps Spatial UI &amp; 3D hardware Spotify deck for Windows.</strong></p>
  <p>Zero album-cover clutter · Real Three.js 3D transport keys · GLSL fragment shaders · 18 handcrafted themes · Auto-updating single <code>Tono.exe</code></p>
</div>

---

## 1-Click Install (Windows)

### Option 1 — PowerShell *(Recommended)*
Open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/lecter-c/tono/master/install.ps1 | iex
```

Automatically installs `Tono.exe` to `%LOCALAPPDATA%\Tono`, creates Desktop & Start Menu shortcuts, and launches **Tono**.

### Option 2 — Direct Download
1. Download **`Tono-Setup.cmd`** (1-click installer) or portable **`Tono.exe`** from the latest [GitHub Release](https://github.com/lecter-c/tono/releases/latest).
2. Double-click to open — no Node.js or manual setup required.

---

## Connect Your Spotify (1 Minute · BYO-API)

Tono connects directly with your own free Spotify Developer Client ID (tokens stay 100% local on your PC):

1. Open [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and click **Create App**.
2. Add Redirect URI: `http://127.0.0.1:5173/callback`
3. Enable **Web API** & **Web Playback SDK**, copy your **Client ID**, and paste it into Tono's connection dialog.

---

## Highlights

- **Strictly Photo-Free Spatial UI:** Pure typography, glassmorphism, subtle cursor specular glint, analog OLED film grain, and cinematic vignette.
- **Real Three.js 3D Hardware & Organic Deck:** Mechanical 3D keys (`keycap`, `disc`, `capsule`, `block`, `octagon`, `diamond`, `arcade`, `minimalTile`, `rocker`, `synthPad`, `op1Dot`, `toggleMetal`, `crystalPill`, `hexTile`) + organic engines (`water`, `smoke`, `cloud`, `ink`, `jelly`, `liquidGlass`), 10 surface materials, movable studio lighting, and tactile Web Audio clicks.
- **18 Built-In Themes & Live Studio (`C`):** Dual-tone gradients, dynamic theme-reactive Tono logo, GLSL fragment shader backgrounds, and custom CSS injection.
- **Auto-Updates Built In:** Whenever a new release drops, Tono shows a minimal update badge in the top bar and updates itself in one click.

---

## Liste Yerleşimleri, Netlik ve Ses

- Liste gezginindeki **Liste yerleşimi** menüsünden **Üst Vitrin**, **Kompakt Raf**, **Sol Akış**, **Sağ Akış** veya **Halka Sahne** seçilebilir. Üst/sol/sağ aynı perspektif çarkın yönleridir; yan çarkların ek arka paneli yoktur. Renk temaları bu tercihi değiştirmez.
- **Halka Sahne:** parça listesi üstte tam genişlikte, perspektif elips ortada, oynatıcı alttadır. Ön kart büyük, arka kartlar daha küçüktür; kartlar elips boyunca hareket eder. Görünür kart sayısı pencere genişliğine göre belirlenir. Çalışma alanı yan boşlukları kullanır; kaydırma rayları aktif temaya uyar.
- **Yerel Kütüphane** açıldığında gezgin yerel listelere geçer: Tüm Parçalar, Yerel Beğenilenler ve kendi listelerin. Spotify ve yerel gezinme odakları ayrıdır; kaydırma müziği değiştirmez, tıklama listeyi açar.
- Stüdyo → **Düzen** → **Liste Sahnesi & Ekran Netliği** bölümünde çizim kalitesi **Otomatik / Net / Performans** olarak seçilebilir. Dar alanda yerleşim geçici olarak kompakt rafa döner, tercih korunur.
- Spotify'ın Tono içindeki oynatıcısı ve yerel ses, düşük seviyelerde hassas bir ses eğrisi kullanır. 3D ses düğmesi tekerlekle %1, **Shift + tekerlekle %0,1** adımlarla değişir. Uzak Spotify cihazları kendi tam yüzde ses kontrolünü kullanmaya devam eder.

## Keyboard Shortcuts

<!-- Keep in sync with src/lib/shortcuts.ts (checked by src/lib/shortcuts.test.ts) -->
| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `← / →` | Previous / Next track |
| `Shift + ←/→` | Seek 10 seconds |
| `↑ / ↓` | Volume ±5% |
| `M` | Mute / Unmute |
| `S` | Shuffle |
| `R` | Repeat |
| `L` | Like |
| `C` | Customization Studio |
| `Z` | Zen Stage Mode |
| `Q` | Queue Drawer |
| `V` | Cycle visualizer |
| `/` | Focus search |
| `Ctrl + K` | Command Palette |
| `?` | Toggle shortcut guide |
| `Esc` | Close Zen / panels |

## Lisans

[MIT](LICENSE)
