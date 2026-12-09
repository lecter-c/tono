# Tur 11 — Zen lyrics, removing 3D keys, paper backgrounds, a working studio, integrated themes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Act on the user's 4-point feedback:
1. Zen lyrics fit.
2. Backgrounds become paper/cardboard effects.
3. "Özgün Arayüz" works and matches the comic language.
4. The studio works end to end. 3D physical keys are deleted. Old themes are converted into the comic language instead of being archived.

**Architecture:** Three waves.
- **Wave 1 (parallel):** P1 Zen lyrics + Zen showcase look; P2 remove the 3D keys and their schema.
- **Wave 2:** P4 paper backgrounds + shells + fixing dead controls. It depends on P2 because both touch types/theme.ts and theme-css.ts.
- **Wave 3:** P3 convert the old presets. It depends on P2 and P4 (presets.ts and the new background modes).

**Tech Stack:** React 19, Vite, zustand (persist), three/@react-three/fiber (stays for Zen/backgrounds), plain CSS, vitest.

**Spec:**
- The user's feedback and screenshot (Zen "As Arabella" bubble overflow, neon pink Lissajous).
- The exploration report (scratchpad agent output summarized below).
- The comic rules: thick ink, hard shadows, print palette, Bangers + Archivo, no blur/glow/gradients/neon.

## Global Constraints
- Shadows use only `var(--sh-N)` / `var(--shadow-hard*)` (`shadowTokens.test.ts`).
- Print palette tokens. No glow, blur, neon or iridescent/clearcoat looks.
- Persisted user data must survive: theme store `deck.theme.v2`, favorites, custom themes, backups. Every removed or renamed value needs a migration that maps it to a valid new value, plus a test.
- Turkish UI copy.
- `npx tsc --noEmit`, `npx vitest run` and `npm run build` must pass.
- No git stash/reset/amend/commit by agents.

## Review Focus
1. A user who previously saved `design.material='physical'`, `backgroundMode='silkShader'|'orbs3d'|…`, `shellDesign='spatial'`, or an old preset id loads the app: there must be no crash, and they get the nearest valid comic values.
2. Importing an old backup JSON that contains `controls3D` still works (extra keys are ignored or migrated).
3. Zen lyrics: an 80-character unbroken word and a 4-line lyric fit at 1440 in every Zen layout (Vitrin/Odak/Sinema) and at 375. There is no horizontal scroll.
4. Background effects respect `prefers-reduced-motion` / `data-reduce-motion` (static frame) and stay cheap (no WebGL needed for paper modes).
5. Every visible studio control changes something visible. If a control can't be wired, it is hidden, not left dead.

---

### P1 (Wave 1, sonnet): Zen lyrics and the showcase look
**Files:** `src/styles/comic-zen.css` (lyrics section ~457-530), `src/components/comic/comic-kit.css` (bubble tail margin ~14-29), `src/components/zen/LyricsPanel.tsx`, `src/components/comic/SpeechBubble.tsx` (only if needed), `src/components/zen/Showcase3DCanvas.tsx`, `showcaseObjectsA.tsx`, `showcaseObjectsB.tsx`, `KineticRibbon`/`Sculpture3D` (emissive), plus tests.
- [ ] The bubble no longer overflows its column. Replace the `.comic-bubble--tail-left{margin-left:18px}` overflow with box-sizing/padding inside the column, so the bubble width plus the tail stays within 100%.
- [ ] `.zl-current` gets:
  - `overflow-wrap:anywhere`;
  - a font size tied to the panel through a container query (`container-type:inline-size` on the panel, `clamp(1rem, 5.5cqi, 1.9rem)`);
  - at most 3 lines with `-webkit-line-clamp` as a fallback;
  - inner padding that keeps the text inside the bubble's drawn shape (top/bottom ≥ 16% of the height, or a min padding of 18px 30px).
- [ ] `.zl-cap` lines wrap onto 2 lines (clamp) instead of `nowrap` + ellipsis.
- [ ] Tests:
  - render `LyricsPanel` with a long current line and assert the classes/attributes;
  - a Playwright check at 1440 in Vitrin/Odak/Sinema and at 375: `scrollWidth <= clientWidth`, and the bubble's right edge ≤ the panel's right edge. Report the numbers.
- [ ] Showcase objects:
  - replace `meshPhysicalMaterial` / emissive / clearcoat / iridescence with a flat print look, `meshToonMaterial` (or `meshBasicMaterial`) in print colors;
  - add an ink outline (drei is NOT available after P2, so use an inverted-hull back-face mesh scaled by 1.03 in ink color);
  - set emissive to 0 and drop `glow.enabled` coupling;
  - colors come from the theme accents snapped to the print palette (`--c-red`, `--c-yellow`, `--c-cyan`, `--c-magenta`) and `--ink`.
- [ ] Screenshots: Zen with the long lyric (mock or demo lyrics), and the Lissajous/showcase in Gazete and Gece.

### P2 (Wave 1, sonnet): Remove the 3D physical keys
**Files (delete):**
- `src/components/deck3d/*`
- `src/components/studio/{PlayerTab,OrganicFamilyControls,PlayerGalleryCard,organicFamilyLabels,studioOptions}.tsx/.ts`
- the deck3d tests

**Files (modify):**
- `PlayerEngineHost.tsx` → FlatTransport only
- `TransportDock.tsx` → remove physical/secondaryMode/volumeMode branches
- `CustomizationStudio.tsx` → remove the Oynatıcı tab
- `DesignControls.tsx` → remove the Malzeme "3D Tuş" option; if only Baskı remains, remove the Malzeme control
- `lib/designSystem.ts`, `lib/theme-css.ts`, `types/theme.ts` → remove `Controls3DConfig`, OrganicFamily, PlayerEngineStyle and the related types/normalizers
- `data/presets.ts` → remove `makeControls3D`/`controls3D`/`DEFAULT_ORGANIC_PROFILES` (only the 3D bits; the preset content is P3's job)
- `store/themeStore.ts` → remove `setControls3D` and the `controls3D` section reset; migration
- `themeCatalogMeta.ts`, `ThemeDeckPreview.tsx`, `kit.css` (`data-material='physical'`)
- the 7 test files that mock `deck3d/Transport3DCanvas`, plus `finalFixes.test.tsx`
- `package.json`: remove `@react-three/drei`, then run `npm install` to update the lockfile. KEEP `three` and `@react-three/fiber`.

Steps:
- [ ] Tactile sound stays as a feature ("Tuş sesi"):
  - move `tactileSound`/`tactileVolume` out of `controls3D` into `useUiPreferencesStore` (`tactileSound: boolean`, `tactileVolume: number`, with the same defaults);
  - a one-time migration copies the old theme values if present;
  - update the consumers: the command palette, `SimpleStudioPanel`, `useKeyboardShortcuts.ts`, `SpatialPlaylistBar.tsx`, `lib/tactileSound.ts`;
  - put a "Tuş sesi" toggle and volume in the studio's Gelişmiş tab (or Tasarım if it fits).
- [ ] Migration (in theme normalize + the store `migrate`):
  - `design.material:'physical'` becomes `'flat'`;
  - unknown `controls3D` keys are dropped silently;
  - `uiButtonStyle:'pushable3d'` is unchanged (it is CSS).
  - Tests: an old persisted state and an old backup JSON both load cleanly.
- [ ] Run `grep -r "deck3d\|controls3D\|Transport3DCanvas\|OrganicFamily\|physical'" src`. It must return no results except the migration code and its tests.
- [ ] tsc, vitest and build pass. The bundle no longer includes drei; report the before/after chunk sizes.

### P4 (Wave 2, sonnet): Paper backgrounds, comic shells, dead controls
**Files:** `src/components/background/*` (`AmbientBackground.tsx` and any new paper effect components), `types/theme.ts` (the `BackgroundMode` union), `lib/theme-css.ts` (normalize/migrate background and shell), `studio/VisualTab.tsx`, `DesignTab.tsx`, `LayoutTab.tsx`, `DesignControls.tsx`, `studioOptionsLayout.ts`, `src/styles/shells.css`, `src/styles/comic.css` (only the override rules), `src/styles/visuals2.css`, plus tests. Find the real paths.
- [ ] New `BackgroundMode` values. All are CSS/Canvas2D, with no WebGL. Each has a Turkish label:
  - `kraft` "Kraft Karton": warm cardboard with fibers and a subtle noise SVG;
  - `newsprint` "Gazete Kağıdı": off-white with faint misregistered CMYK dots and column rules;
  - `halftoneDrift` "Kayan Tram": slow-moving halftone dots in an accent color at low opacity;
  - `tornLayers` "Yırtık Kağıt": 2–3 torn-edge paper sheets (SVG path) at the edges, slightly rotated;
  - `inkSplatter` "Mürekkep Lekesi": a few deterministic ink splats and drips in the corners;
  - `speedLines` "Hız Çizgileri": radial speed lines from an off-center point, ink at about 6%;
  - `confetti` "Kâğıt Konfeti": sparse print-color paper bits, static or slow drift.

  Keep `paper` and `solid`. Animations pause under reduced motion and when the tab is hidden.
- [ ] Studio "Arka Plan" shows only the paper modes plus `paper`/`solid`. Migration maps every old mode (12 GLSL, 4 interactive, 3 3D, aurora/dots/grid/scanlines) to its nearest paper mode, e.g. shader/aurora/orbs → `halftoneDrift`, dots → `newsprint`, grid/scanlines → `newsprint`, sandRipples/grainGradient → `kraft`, spiralInk → `inkSplatter`, particles/constellation → `confetti`, threads/fluid → `speedLines`, wave3d/topo → `tornLayers`. Remove the now-unused shader/interactive/3D background components ONLY if nothing else imports them; Zen does not.
- [ ] Vignette becomes a paper-edge burn (warm sepia vignette instead of black) in comic mode. Film grain stays as paper grain.
- [ ] "Özgün Arayüz" becomes four real comic shells (CSS in `shells.css`, keyed by `html[data-shell]`), relabelled:
  - `hardware` → "Klasik Panel": the current look;
  - `editorial` → "Gazete Sayfası": thin double rules between sections, Archivo condensed headings, column rules, no tilt, reduced shadows;
  - `tactical` → "Manga": grayscale screentone surfaces, a black/white scheme with a single red accent, speed-line headers, thicker 4px borders;
  - `spatial` → "Kolaj": panels slightly rotated (±0.6°), tape strips (`::before`) on panel corners, paper-cut offsets.

  Each must be clearly visible in a screenshot.
- [ ] Dead controls. Either wire them or hide them:
  - **Köşeler** (corners) → map Keskin=0, Kesik (clip-path cut corners on panels), Yumuşak=10px; `comic.css` must respect it.
  - **Kenarlık kalınlığı** (borderWidth) → drives `--ink-w`, `--ink-w-thin` and `--ink-w-bold`, so `comic.css` reads them.
  - **Panel opaklığı** (panelOpacity) → hide.
  - **uiverse Buton/Toggle/Input** → hide.
  - **Başlık kalınlığı** (headingWeight) → hide.
  - **Yazı** (fontPair) → also drives the display font when a non-comic pair is chosen; otherwise Bangers stays.
  - **Renk paleti** `muted`/`accentSecondary` → make sure they are used by visible elements (stickers, secondary badges), or drop them from the editor.
- [ ] Tests: a migration test for every old background mode and for spatial, and a studio test that every visible control writes state.
- [ ] Screenshots: each of the 7 new backgrounds in Gazete (+2 in Gece), each of the 4 shells, and the corners and border controls.

### P3 (Wave 3, sonnet): Convert the old themes into the comic language
**Files:** `src/data/presets.ts` (CLASSIC + TONO sections), `src/components/ui/ThemeGallery.tsx`, `ThemeGalleryCard.tsx`, `themeCatalogMeta.ts`, `store/themeStore.ts` (migration), and the tests `comicMigration.test.ts`, `themeStore.test.ts`, `designSystem.test.ts`.
- [ ] Keep every preset id and name, so favorites, auto day/night and recents survive. Rebuild each one as a comic preset through a single pure function `toComicPreset(source, opts)`:
  - background: light sources → paper tone, dark sources → night tone;
  - accent: keep the source accent snapped to the nearest print color (`--c-red/#E2402C`, `--c-yellow/#FFCC1A`, `--c-cyan/#1B98D5`, `--c-magenta/#DE4479`, `--c-green/#2E9E5B`), with an optional secondary accent;
  - glow off, comic font pair, radius 4;
  - backgroundMode becomes the P4-mapped paper mode;
  - shellDesign becomes one of the 4 comic shells (vary them for variety).

  Give each a fresh Turkish tagline/description that fits the comic style. Names can get a fanzine twist, but keep them recognizable (e.g. "Catppuccin Mocha" → "Mocha Fanzin").
- [ ] Gallery:
  - remove the "Arşiv (eski)" group;
  - the groups become "Çizgi Roman" (the 5 zine presets) and "Baskı Atölyesi" (the 35 converted presets), with optional filter chips by tone (Kağıt/Gece);
  - cards show their real paper or night swatch.
- [ ] Migration: if the user's `activePresetId` is an old id, re-apply the converted preset once (bump `designEra` to `'comic-2'`). Clean the dead ids out of favorites, recents and autoTheme.
- [ ] Tests:
  - `toComicPreset` returns glow disabled, comic fonts and a print-palette accent for every source;
  - all 40 presets pass `normalizeThemeConfig`;
  - the migration test from comic-1 to comic-2.
- [ ] Screenshots: the gallery, plus 6 converted themes applied (3 paper, 3 night).

### Wave closes (orchestrator + haiku)
- [ ] After each wave: the orchestrator reviews the diff and screenshots, then haiku runs tsc, vitest and build, copies this plan to `docs/superpowers/plans/`, and commits (no push).
