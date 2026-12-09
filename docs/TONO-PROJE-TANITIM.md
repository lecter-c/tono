---
proje: Tono
tür: masaüstü müzik oynatıcı (Spotify + yerel dosyalar)
durum: aktif — v1.5.0 yayında (2026-12-08)
repo: https://github.com/lecter-c/tono
yerel_yol: C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck
dil: Türkçe arayüz, Türkçe iletişim
etiketler: [proje, tono, tauri, react, rust, müzik]
---

# Tono — Proje Tanıtımı (ajan için)

> Bu belge, Tono üzerinde çalışacak bir yapay zekâ ajanına projeyi tanıtmak içindir. Kod tabanı gerçeğin kaynağıdır; burada yazanla kod çelişirse kodu esas al.

## 1. Tek cümlede
Tono, Spotify hesabını ve bilgisayardaki yerel müzik klasörlerini tek, yüksek derecede özelleştirilebilir bir masaüstü arayüzünde çalan Windows uygulamasıdır. Albüm kapağı/görsel kullanmaz; kimliği tipografi, renk sistemi ve hareketten gelir.

## 2. Ürün ilkeleri (değişmez kurallar)
- **Görsel yok:** albüm kapağı, resim yok. Kapaklar monogram + saf CSS desenleriyle (tipografik kapak) üretilir.
- **Performans:** 60–120 fps hedefi. Kare başına React yeniden çizimi YOK; animasyonlar DOM transform / requestAnimationFrame ile yapılır.
- **Türkçe arayüz:** tüm kullanıcı metinleri Türkçe.
- **Özgürlük + sadelik:** özellik çıkararak değil, iyi varsayılanlar ve düzenli ayarlarla sadeleştir. Referans tasarım dilleri: MusicBee, Nuclear, Amply, Plexamp.
- **Erişilebilirlik:** reduced-motion desteği (`data-reduce-motion`), kontrast garantileri (metin ≥7, ikincil ≥4.5, vurgu ≥3).

## 3. Teknoloji yığını
- **Önyüz:** React 19, TypeScript, Vite 6, Tailwind v4, Zustand (durum), Radix UI, lucide-react, @react-three/fiber (yalnızca isteğe bağlı 3B oynatıcı tuşları), Vitest + jsdom (test).
- **Masaüstü uygulaması (asıl ürün, v1.5+):** Tauri 2 — `src-tauri/` (Rust). Eklentiler: single-instance, global-shortcut, window-state, dialog, autostart, updater.
- **Eski launcher (köprü, v1.4 kullanıcıları için):** `launcher/` (Rust; tiny_http, rust-embed, wry/tao). Tarayıcı penceresinde açılan eski dağıtım. Artık yalnızca kullanıcıları Tauri uygulamasına taşımak için yaşıyor.
- **Ses kaynakları:** Spotify Web Playback SDK (WebView2 içinde Widevine ile çalışır), yerel dosyalar (Rust sunucusundan Range ile akış), LRCLIB (senkron şarkı sözleri).

## 4. Mimari
```
Tauri penceresi (WebView2)
   └─ http://127.0.0.1:5173  ← Rust içinde gömülü HTTP sunucusu (rust-embed ../dist)
        ├─ React uygulaması (dist/)
        ├─ /api/*  uçları (origin denetimli)
        └─ SSE "RemoteBus" (tepsi/kısayol/SMTC → web komutları)
```
- **Neden gömülü sunucu:** Spotify OAuth yönlendirmesi ve WebView2 veri klasörü için sabit origin (`127.0.0.1:5173`) gerekir. WebView2 verisi: `%LOCALAPPDATA%\Tono\WebView2`.
- **Kabuk algılama:** `/api/health` → `shell: 'tauri' | 'launcher'`, `features: [...]`. Web tarafı `getShellInfo()` ile `'tauri' | 'launcher' | 'browser'` ayırır ve özellikleri buna göre açar.
- **Yerel kütüphane (`src-tauri/src/library.rs`):** klasör seçme, `notify` ile izleme (1.5 sn debounce), Range akış, yol güvenliği (canonicalize). Parça kimliği: `native:<folderId>:<göreliYol>`. Değişiklikler SSE `libraryChanged` ile bildirilir.
- **Windows entegrasyonu:** SMTC (medya kontrol paneli, Tono simgesiyle), tepsi menüsü, genel kısayollar, "Windows ile başlat" (`--autostart` ile gizli açılış), bildirimler.

### Önemli dizinler
- `src/components/` — layout (raf/sahne, üst çubuk), player (oynatıcı, FlatTransport), studio (Özelleştirme Stüdyosu), library, onboarding, ui/kit (ortak bileşen seti), zen.
- `src/store/` — Zustand depoları (player dilimleri, theme, uiPreferences, history…).
- `src/lib/` — designSystem, nativeShell, nativeLibrary, updater, windowMode, lyrics, localRadio, backup, mediaSessionBridge…
- `src/styles/` — `kit.css`, `playlistStage.css` vb.
- `src-tauri/src/` — main, server, library, tray, smtc, remote (SSE), migrate, settings.
- `launcher/src/` — eski launcher + köprü (successor) mantığı.
- `.github/workflows/release.yml` — yayın hattı.

## 5. Tasarım sistemi
- `theme.design = { tone, accent, material, corners, density, glow, fontPair }` → renkler OKLCH'de türetilir (`src/lib/designSystem.ts`), kontrast garantili.
- CSS değişkenleri: `--color-*`, `--font-display/body/mono`, `--radius-sm/md/lg`; kökte `data-material`, `data-density`, `data-corners`, `data-tone`.
- Yazı çiftleri: grotesk (Space Grotesk/JetBrains Mono), humanist (Outfit/IBM Plex Mono), editorial (Syne+Inter/IBM Plex Mono), terminal (JetBrains Mono).
- Malzeme: `flat` (varsayılan, FlatTransport) | `glass` | `physical` (3B tuşlar, tembel yüklenir).
- Stüdyo sekmeleri: Tasarım, Düzen, Görsel, Oynatıcı, Gelişmiş; ayrıca Basit mod.
- Çalma listesi yerleşimleri (değer → etiket): showcase→Raf, compact→Küçük raf, leftFlow→Kenar·Sol, rightFlow→Kenar·Sağ, ring→Sahne. Sahne animasyonları: cascade, coverflow, orbit (elips çark), flip, fan.

## 6. Komutlar
```powershell
npm install
npm run dev                 # yalnız web (Vite) — 5173 portunu tutar, Tono'yu kapatmadan çalıştırma
npx vitest run              # testler (~366)
npx tsc -b                  # tür denetimi
npm run build               # dist/ üretir
npm run tauri dev           # masaüstü geliştirme (önce npm run build)
npx tauri build             # kurulum dosyası: src-tauri\target\release\bundle\nsis\
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path launcher/Cargo.toml
```
- **Dikkat:** Tono açıkken `tauri build` "Erişim engellendi" ile düşer; önce uygulamayı kapat.
- **Dikkat:** rust-embed `dist/` değişikliğini her zaman algılamayabilir; önyüz değiştiyse derlemeden önce `src-tauri/src/server.rs` zaman damgasını güncelle ve gömülü dosya adlarını exe içinde doğrula.
- `tsconfig.tsbuildinfo` izlenen bir dosya ama commitlenmemeli; değişirse `git checkout -- tsconfig.tsbuildinfo`.

## 7. Yayın ve güncelleme
- **Sürüm dört yerde birlikte artırılır:** `package.json` (+lock), `launcher/Cargo.toml` (+lock), `src-tauri/Cargo.toml` (+lock), `src-tauri/tauri.conf.json`.
- **Yayın:** `vX.Y.Z` etiketi push edilince GitHub Actions iki sıralı iş çalıştırır:
  1. `legacy-launcher` — testler + `Tono.exe` yükler, release'i oluşturur.
  2. `tauri-app` — imzalı NSIS/MSI kurulum, `.sig` dosyaları ve `latest.json` ekler.
- **Kritik kural:** v1.4.0 launcher'ı güncellemede "ilk `.exe`" dosyasını seçer. GitHub dosyaları alfabetik listeler; `Tono.exe` her zaman `Tono_X.Y.Z_x64-setup.exe`'den önce gelir. Bu adlandırmayı bozma.
- **Geçiş akışı:** v1.4 kullanıcısı → güncelle → köprü `Tono.exe` (v1.5) → "Yeni Tono'yu kur" şeridi → ayarlar `%LOCALAPPDATA%\Tono\pending-migrate.json`'a yazılır → kurulum `/P /R` ile çalışır → Tauri uygulaması açılışta ayarları yükler.
- **Tauri güncellemesi:** `tauri-plugin-updater`, `latest.json` uç noktası, imza doğrulaması, pasif NSIS kurulumu.
- **İmza anahtarı:** `%USERPROFILE%\.tauri\tono-updater.key` (parolasız, repo DIŞINDA). GitHub secret adı: `TAURI_SIGNING_PRIVATE_KEY`. Anahtar içeriği asla yazdırılmaz, commitlenmez. Kaybolursa mevcut kurulumlar güncellenemez.
- Kurulum dosyası Authenticode ile imzalı değil (SmartScreen uyarısı çıkabilir).

## 8. Çalışma biçimi (kullanıcı tercihi)
- **Orkestra modu:** Opus planlar, kodu okur, işi dağıtır ve denetler; kodu kendisi yazmaz. Önemli/zor kod → `sonnet-executor`; mekanik iş, doğrulama komutları, git → `haiku-executor`.
- Ajan rapor biçimi: `## SONUÇ: DONE|PARTIAL|BLOCKED` / Yapılanlar / Doğrulama / Sorunlar / Değişen dosyalar.
- Commit/push/yayın yalnızca kullanıcı açıkça isterse. Force push, amend, hook atlama yok.
- Görsel değişikliklerde testler yetmez; kullanıcı gerçek uygulamada doğrular (jsdom CSS yerleşimi hesaplamaz).

## 9. Tarihçe (özet)
- Faz 1–3: arama paleti, aralık seçimi, çalma geçmişi; reduced motion, performans koruması, onboarding, basit stüdyo.
- Faz 4–5: tepsi + genel kısayollar, bildirimler, PiP, yerel radyo, LRCLIB sözler, yedekleme.
- Tasarım dili (D0–D5): Media Session logosu, OKLCH tasarım sistemi, bileşen kiti + düz oynatıcı, yeni stüdyo, tipografik çalma listesi rafı, native SMTC ve Tono penceresi → **v1.4.0**.
- Tauri geçişi (U1–U3): masaüstü uygulaması, yerel kütüphane + otomatik başlatma, imzalı güncelleme ve köprü launcher; raf büyüme ve Sahne animasyonu düzeltmeleri → **v1.5.0** (2026-12-08).

## 10. Açık konular / fikirler
- v1.4 → v1.5 geçişini gerçek bir eski kurulumda baştan sona dene.
- Yayın iş akışındaki eylemler Node.js 20 kullanıyor (uyarı); sürümleri yükselt.
- Ana JS paketi ~1.7 MB; kod bölme yapılabilir.
- **Microsoft Store:** MSIX yolu önerildi (Microsoft imzalar, SmartScreen sorunu kalkar; Store sürümünde kendi güncelleyici kapatılmalı, autostart uyarlanmalı).
- **Mobil:** Tauri 2 Android/iOS destekler ama Spotify Web Playback SDK mobilde çalışmaz; mobilde Tono, Spotify uygulamasını uzaktan kumanda eden bir arayüz olur.
- **Spotify kısıtı:** geliştirme modunda kayıtlı kullanıcı sınırı (yaklaşık 25) var; geniş dağıtımdan önce güncel Spotify politikası kontrol edilmeli. Yerel müzik özellikleri herkes için çalışır.
