# Tur 8 — Menüler, raf ritmi, stüdyo ve 3D dock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the top six Tur 8 critique findings. These cover the context menu and Tools popover, shelf asymmetry, the 3D Tuş dock, the studio tab scroll, the masthead status, and the mobile studio tabs.

**Architecture:** Mostly CSS in per-area comic files, plus small TSX changes. Four tasks run in parallel on disjoint files.

**Tech Stack:** React 19, Vite, Tailwind v4, Radix, plain CSS, vitest.

**Spec:** The Tur 8 critique (scratchpad `t8c-*.png`, agent report) and the user's comic rules (thick ink lines, hard unblurred shadows, print palette, Bangers + Archivo, no blur/glow/gradient/thin generic icons/symmetric grids).

## Global Constraints
- Write shadows only as `var(--sh-N) var(--sh-N) 0 <color>` or `var(--shadow-hard*)`. `src/styles/shadowTokens.test.ts` enforces this.
- Print palette only: `--c-red #E2402C`, `--c-yellow #FFCC1A`, `--c-cyan #1B98D5`, `--c-magenta #DE4479`, `--c-green #2E9E5B`, `--ink`, `--paper`.
- No `shadow-2xl`, no blur, no glow.
- Turkish copy.
- `npx tsc --noEmit` and `npx vitest run` must pass.
- Agents must not run git stash/reset/amend/commit.

## Review Focus
1. Night tone (data-tone dark): the menus/popovers stay readable (paper panel with ink text, or a dark panel with paper text, but consistent).
2. Keyboard focus in the context menu: Radix items still get a visible focus state (3px cyan outline or yellow fill).
3. Shelf with 1 or 2 playlists, and with 12+: the asymmetric layout doesn't break (wrapping, no overflow at 375/768/1440).
4. The 3D Tuş dock at 1280x720: dock height ≤ the Baskı dock height + 8px, and the list keeps its rows.
5. Studio tab switching: scrollTop resets to 0 on every tab change, including keyboard arrow navigation.

---

### Task A (sonnet): Context menu, Tools popover, masthead status
**Files:**
- `src/components/layout/PlaylistContextMenu.tsx` (COVER_COLORS)
- `src/components/layout/TopBar.tsx` (the Tools popover className at ~line 288, the brand issue label and the status dot)
- `src/styles/comic-shell.css` (add the menu rules here; leave the `.tono-context-menu` rules in playlistStage.css alone, but override them in comic-shell.css with higher specificity, e.g. `:root .tono-context-menu`)
- SpatialPlaylistBar.test.tsx only if a color literal must change

Steps:
- [ ] COVER_COLORS becomes the print palette: `['#E2402C', '#FFCC1A', '#2E9E5B', '#1B98D5', '#DE4479', '#15120F']`. Check where the accent is consumed and that the tests still pass.
- [ ] Context menu and Tools popover share one comic menu look:
  - paper-white surface, 3px ink border, `var(--shadow-hard)`, radius 0;
  - items are Archivo 13px/800 with ≥32px height;
  - hover and focus fill the item with yellow plus an ink text/2px ink outline;
  - section label ("KAPAK RENGİ") is Bangers 13px;
  - swatches are 22px squares with a 2px ink border, and the selected one gets `--sh-2`.
- [ ] Remove `shadow-2xl` from the Tools popover and give it a comic class.
- [ ] Masthead:
  - `.comic-brand__issue` gets ≥10px text.
  - The status dot gains a visible label: "DEMO" (yellow) / "BAĞLI" (green) / "BAĞLANTI YOK" (red). Read the existing state the dot uses.
  - Add an `aria-label`.
- [ ] Screenshots: context menu and Tools popover at 1440, Gazete and Gece, plus the topbar.

### Task B (sonnet): Shelf rhythm (asymmetric)
**Files:** `src/styles/comic-covers.css` (shelf section), `src/styles/playlistStage.css` (`.tono-playlist-cards`), and the shelf component TSX only if a class/data attribute is needed (find what renders `.tono-shelf-showcase` / `.tono-pcard-shelf`).
- [ ] Desktop (≥900px):
  - covers start at the left with a gap of 18–22px, not justified across 1416px;
  - each card gets an nth-child rotation (−1.5°, 1°, −0.5°, 1.5°) and a vertical offset (0, 6px, −4px, 4px);
  - the active/playing playlist is scaled ×1.15–1.2 with a "ÇALIYOR" sticker if one already exists;
  - labels sit on a single line with ellipsis, or as a band inside the cover.
- [ ] The right-hand empty area gets a hand-made comic element: a SpeechBubble/Sticker hint "SAĞ TIK: KAPAK, RENK, SIRA" from `src/components/comic`. It is visible only when free width allows (container query).
- [ ] Rotations respect `prefers-reduced-motion` / `:root[data-reduce-motion='true']` only if they animate. Static tilt is fine.
- [ ] Screenshots at 1440, 1024, 768 and 375.

### Task C (sonnet): Studio tabs
**Files:** `src/components/studio/CustomizationStudio.tsx` (around line 119, `.tm-body`) plus its test, and `src/styles/comic-modals.css` (studio sections).
- [ ] Test first: switching the tab resets the scroll container's `scrollTop` to 0.
- [ ] Implement it with a ref on `.tm-body` and set it in `onValueChange`.
- [ ] Mobile (≤600px):
  - `.tm-tabs` wraps onto 2 rows (no half-cut "Gelişmiş");
  - `.tm-sub` is hidden;
  - disabled kit cards get a halftone overlay and a "FİZİKSEL GEREKİR" band instead of low opacity, with text contrast ≥4.5:1.
- [ ] Screenshots at 375 and 1440 for each tab, and the scroll reset.

### Task D (sonnet): 3D Tuş dock in comic language
**Files:** `src/styles/comic-player.css`, plus the transport component that renders the 3D canvas (find `.tono-transport-engine` / FlatTransport sibling) only if a wrapper class is needed.
- [ ] When the material is 3D (find the dataset attribute, e.g. `data-material`/`data-ui-btn`), the canvas sits in a "key plate":
  - paper background, 3px ink border, `var(--shadow-hard-sm)`;
  - the canvas is scaled up about 1.3–1.4× within the plate.
- [ ] The dock height equals the Baskı dock height (±8px) at 1440 and 1280x720.
- [ ] Screenshots of the 3D material at 1440 and 1280 (select it in Studio → Malzeme: 3D Tuş, or set the store/localStorage the way t8c scripts do).

### Wave 2 (orchestrator + haiku)
- [ ] The orchestrator reviews the diff and screenshots.
- [ ] Haiku runs tsc, vitest and build, copies the plan to `docs/superpowers/plans/`, and commits (no push).
