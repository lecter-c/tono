# Tur 12 Düzeltmeleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the Round 12 critique findings (7.2/10) so that the new features are visible and work on mobile:
- the gallery, shells and backgrounds become distinct;
- Zen and the studio work on mobile;
- touch targets and focus are corrected.

**Architecture:** Four packages in a single wave, running in parallel with disjoint files (A gallery/names, B shells/backgrounds, C mobile shell, D Zen/kit/studio details). The orchestrator reviews each diff and screenshot, then haiku verifies and commits.

**Tech Stack:** React 19, Vite, Tailwind v4, zustand, plain CSS, vitest, Playwright (screenshots).

**Spec:** `C:/Users/cebba/AppData/Local/Temp/claude/s/633548927539/scratchpad/t12-critique.md` (PNGs: `scratchpad/t12c-*.png`)

## Global Constraints
- Shadows: only `var(--sh-N)` / `var(--shadow-hard*)` (`src/styles/shadowTokens.test.ts`).
- Print palette: paper #F3E9D2, ink #15120F, red #E2402C, yellow #FFCC1A, cyan #1B98D5, magenta #DE4479, green #2E9E5B. No blur, glass, neon, gradients or purple/blue.
- Fonts: Bangers (`--font-comic`) and Archivo (`--font-ui`). Turkish UI copy, with consistent spelling: "Kâğıt".
- Do not touch persisted ids: preset ids, favorites, store keys.
- `npx tsc --noEmit`, `npx vitest run` and `npm run build` must pass.
- Agents must not run git stash/reset/amend/commit. Do not touch the dev server (5199).

## Review Focus
1. A user with a theme named "Liquid Glass" in favorites or recents: the id is unchanged and only the label changes. Test: the id set stays the same and no name contains a forbidden word.
2. At 375 width, every main action, including Zen, is reachable in at most 2 touches; no interactive target is under 44px. Playwright measurement (C).
3. When the background mode changes, the content stays readable: the effect does not go under the text and does not reduce contrast (B screenshot).
4. Gallery swatches: dark themes show a dark preview, light themes a light one. Test: the card preview background equals `theme.colors.bg` (A).
5. With `prefers-reduced-motion`, the new background and shell effects are static (B).

---

### Task A (sonnet): The gallery shows the real theme, names follow the print vocabulary
**Files:**
- `src/components/ui/ThemeGalleryCard.tsx`
- `src/components/ui/ThemeGallery.tsx`
- the gallery and studio-header sections of `src/styles/comic-modals.css`
- `src/data/comicPresetCopy.ts`
- the accent option list in the studio (find it in `DesignTab`/`DesignControls`/`studioOptions*`)
- `src/components/ui/CustomizationStudio.tsx` (header only)
- tests

Steps:
- [ ] **Card preview inverted (#1).** The mini preview of the "Baskı Atölyesi" small cards does not use the real `colors.bg/surface/accent/text` of `theme.colors` (in the screenshot, "Gece" cards look light and "Kâğıt" cards look dark). Find and fix the preview component (`ThemeDeckPreview` or an inline mini-deck).
  - Test: `ThemeGalleryCard` renders a dark preset → preview root `style.backgroundColor` === `preset.theme.colors.bg`.
- [ ] **Card size (#2).**
  - The Baskı Atölyesi grid becomes 2 columns at ≥ 1024px panel width (1 column under that).
  - Card min height 92px, a 120×56 preview, subtitle ≥ 12px.
  - The star button sits 8px inside the corner of the card, at least 36×36.
  - Add a 4-chip shell filter above the gallery ("Tümü / Klasik / Gazete / Manga / Kolaj"), combined with the tone chips.
  - Test: selecting the Manga chip lists only tactical presets.
- [ ] **Names (#12).** In `comicPresetCopy.ts`, rewrite the names and descriptions that contain Glass/Neon/Void/CRT/Prism/Night/Cyber/Liquid/Phosphor/Hyprland/Tokyo in a Turkish print vocabulary (e.g. "Liquid Glass Baskı" → "Şeffaf Asetat", "Cyber Neon Afiş" → "Fosforlu Afiş"; "fosforlu" is the print sense, fluorescent ink, which is OK). Keep the ids.
  - Test: `/glass|neon|void|crt|prism|cyber|liquid|hyprland/i` matches no name.
  - Spell "Kâğıt" consistently in the Kağıt/Kâğıt chips and labels.
- [ ] **Accent swatches (#13).** The studio accent options become only the 5 print inks + ink black (+ "Özel" color picker if present). Purple, pure blue, orange and gray are removed; old saved values stay valid (normalize must not change them).
- [ ] **Studio header on mobile (#9).**
  - At ≤ 600px the 4 tabs fit on one row (icon + short label, `grid-template-columns: repeat(4,1fr)`).
  - The search and the Mod (Basit/Gelişmiş) row move into the scrolling body, so the header is ≤ 140px.
  - Fix the "Çizgi Roman / ÖNERİLEN" overlap.
- [ ] Screenshots: `t12a2-gallery-1440.png`, `t12a2-gallery-375.png`, `t12a2-studio-375.png`.

### Task B (sonnet): The shells and backgrounds look distinct
**Files:**
- `src/styles/shells.css`
- `src/styles/paper-bg.css`
- `src/components/layout/PaperBackground.tsx`
- tests (`src/lib/backgroundModes.test.ts`, or a new `paperBackground.test.tsx`)

Steps:
- [ ] **Gazete Sayfası (#3).**
  - A masthead band at the top of the library panel (double rule + small-caps "SAYI · TARİH" style line).
  - The track list gets a column rule only between the artist and duration columns, intentionally drawn at 2px. Remove the unintentional thin vertical line in the middle of the rows.
  - Section headings in condensed Archivo (`font-stretch: 75%`), shadows halved.
- [ ] **Manga (#3 + note).**
  - Active row: the yellow fill stays (`var(--c-yellow)` blended toward screentone gray is fine), and the 10px red stripe stays.
  - The panel header gets a speed-line band; the panel border is 4px.
  - The cover grid is grayscale, with the active cover in color.
- [ ] **Kolaj (#3).**
  - The panels get different rotations (−1.2° / 0.8° / −0.5°) and 2–3 tape pieces.
  - The playlist covers get a "torn-out" look (`clip-path` with a jagged edge).
  - The layout itself does not change; check that clicks stay aligned.
- [ ] **Mürekkep Lekesi (#4).** 5–7 deterministic splats (corners + edge midpoints, 120–260px), drips at the top edge, ink at 85% opacity, and none under the content panels' text areas (only at the edges, with the panel gaps opened if needed). Show at least 2 at 375.
- [ ] **Hız Çizgileri (#4).** Ink density 6% → 14%, line thickness 2–4px, the center point off-center at the bottom left. Visible in the gaps at 375.
- [ ] **Kraft Karton (#5).** Remove the directional wood-grain look. Use a non-directional fine noise (SVG feTurbulence `baseFrequency` 0.9, single octave, low opacity) plus sparse short fibers, base color #C9A877 → toward the paper palette (#D9C29A).
- [ ] With `prefers-reduced-motion` / `data-reduce-motion`, all of these are static. Test: `PaperBackground` render, reduce-motion → no animation class.
- [ ] Screenshots: `t12b2-shell-{gazete,manga,kolaj}-1440.png`, `t12b2-bg-{murekkep,hiz,kraft}-1440.png`, `t12b2-bg-murekkep-375.png`.

### Task C (sonnet): The mobile shell — Zen access, list space, touch targets
**Files:**
- `src/components/layout/TopBar.tsx` (or wherever the Tools menu is)
- `src/components/library/LibraryView.tsx` (find the path)
- `src/components/player/TransportDock.tsx`
- `PlaylistStageCard.tsx` / `SpatialPlaylistBar.tsx`
- `src/styles/comic-shell.css`, `src/styles/comic-library.css`, `src/styles/comic-player.css`
- the theme popover (`topbar-theme-trigger` popover)
- the focus ring rule in `src/styles/comic.css`

Steps:
- [ ] **Zen on mobile (#6).** Add a "Zen modu" item to the Tools menu (the same action as the existing Zen open/toggle). On mobile it is visible without any viewport condition.
  - Test: the Tools menu contains "Zen" and clicking it calls the Zen action.
- [ ] **List space (#7).**
  - At ≤ 600px the filter block drops to one row (search field + sort icon button + "Çalan Parça" icon button).
  - The transport dock becomes a single row: cover + title + prev/play/next + a "⋯" button. Shuffle, repeat, EQ, queue and volume move into a bottom sheet opened by "⋯".
  - The list title shrinks with ellipsis instead of being clipped.
  - Goal: ≥ 6 rows visible at 375×812.
- [ ] **Playlist cards on mobile (#8).** The label moves under the cover (2 lines, clamp); the "N PARÇA" badge moves to the top corner of the cover. The cover-change button is ≥ 44×44 (tap area via padding/`::after`).
- [ ] **Touch targets.** At ≤ 600px, every button in the topbar (Tools, Customize, theme), the notification close button, "Kalan süre" and the row actions are ≥ 44×44 (visual size can stay the same; widen the hit area).
  - A Playwright measurement script at 375 reports any element under 44.
- [ ] **Focus ring.** One global comic focus ring: `:focus-visible { outline: 3px solid var(--c-cyan); outline-offset: 2px; }`, with the browser default removed. On the theme trigger too.
- [ ] **Theme popover.** At 1440 it does not overflow the bottom: `max-height: calc(100dvh - top - 16px)` + internal scroll. At 375 it does not cover the dock: it becomes a bottom sheet, or its height is capped.
- [ ] Screenshots: `t12c2-home-375.png`, `t12c2-tools-375.png`, `t12c2-dock-sheet-375.png`, `t12c2-themepop-{1440,375}.png`, plus the target-measurement output.

### Task D (sonnet): Zen, sticker and studio details
**Files:**
- `src/styles/comic-zen.css`
- `src/components/zen/*` (the FocusTimer/Odak layout)
- `src/components/comic/Sticker.tsx`
- `src/components/comic/comic-kit.css`
- the studio `AdvancedTab` toggle
- `LayoutTab` template drawings (CSS goes in `comic-kit.css` or a new `src/styles/comic-studio.css`; do NOT touch `comic-modals.css`, which is Task A's)
- EQ panel CSS
- command palette CSS

Steps:
- [ ] **Zen Odak (#10).** The 25:00 timer gets its own grid area and does not overlap the spectrum panel at 1440 or 375; the "SPEKTRUM" label stays visible. The paused panel shows a "DURAKLATILDI" bubble or a still waveform instead of empty space.
  - Playwright: the timer and spectrum bounding boxes do not intersect.
- [ ] **Sticker (#11).** The right padding is ≥ the folded corner width + 6px, so "ŞİMDİ ÇALIYOR" and "SPEKTRUM" no longer run into the fold.
  - Test: `Sticker` padding style/class.
- [ ] **Tuş sesi toggle (#15).** The comic switch shows "AÇIK" / "KAPALI" text inside it; on = green background, off = paper background; `aria-checked` is correct. Apply the same switch component everywhere if it is shared.
- [ ] **Düzen templates (#14).** The mini layout drawings get 2px ink lines, square corners, and print-color blocks (yellow/cyan/red). The lone "Sade" card is placed in the grid.
- [ ] **EQ.**
  - The empty white curve area gets a halftone background + a 0 dB center line + a frequency curve drawn with ink.
  - At 375 the 10 sliders are 5+5 (no empty cell).
  - The "Yerel Çıkış" select gets the comic arrow (the same pattern as `.cp-select`).
- [ ] **Command palette.** The backdrop halftone is lighter (opacity ≤ 0.25, with a solid ink 55% scrim underneath); the footer is ≥ 12px; at 375 the placeholder is short ("Komut ara…").
- [ ] Screenshots: `t12d-zen-odak-{1440,375}.png`, `t12d-zen-default.png`, `t12d-advanced.png`, `t12d-layout.png`, `t12d-eq-{1440,375}.png`, `t12d-cmd-375.png`.

### Wave close (orchestrator + haiku)
- [ ] The orchestrator reviews the diff and PNGs.
- [ ] Haiku runs tsc, vitest and build, copies this plan to `docs/superpowers/plans/2026-12-10-tur12-critique-fixes.md`, and commits. No push.
