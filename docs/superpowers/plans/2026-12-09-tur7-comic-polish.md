# Tur 7 — Çizgi roman cilası Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 6 priority findings from the Tur 7 critique: Gölge=Yok, mobile welcome, MiniPip, and Gece Baskısı modal/drawer/contrast.

**Architecture:** CSS-first. The shadow offsets become scale-aware custom properties. The mobile welcome card is reduced with a media/container rule plus a small TSX flag. MiniPip copies theme vars and comic CSS into the PiP document. Night fixes re-scope local color variables inside light (paper) panels.

**Tech Stack:** React 19, Vite, Tailwind v4, plain CSS (src/styles/comic*.css), vitest + testing-library.

**Spec:** Tur 7 critique (scratchpad t7c-*.png and the agent report) and the user's comic rules: thick 2–4px ink lines, hard unblurred offset shadows, no glow/blur/gradient/system-ui, Bangers + Archivo.

## Global Constraints
- No glassmorphism, blur, neon glow, purple-blue gradients, or `system-ui` fonts.
- Fonts: `var(--font-comic)` (Bangers) and `var(--font-ui)` (Archivo Variable).
- Shadows are always hard (blur 0) and scale with `--shadow-scale` (0 / 1 / 1.6).
- Turkish UI copy, tr-TR uppercase.
- Do not break existing behavior. `npx tsc --noEmit`, `npx vitest run` and `npm run build` must pass.
- Agents must not run git stash/reset/amend. The orchestrator commits through haiku.

## Review Focus
1. Gölge=Yok (`--shadow-scale:0`): no visible offset shadow remains on stickers, buttons or cards. Pressed/hover states must not "jump".
2. Night tone (`data-tone=dark|oled`) with a paper-white panel: every text and button inside the panel stays dark ink (≥4.5:1).
3. 375px with the welcome card open: at least 3 full track rows are visible.
4. MiniPip after a theme change: colors re-sync and fonts stay comic (the PiP document has its own `<head>`).
5. QueueDrawer at 1440 and 1280: it doesn't overlap the dock controls.

---

### Task 1 (Wave 1, sonnet): Scale-aware hard shadows
**Files:** Modify `src/styles/comic.css` (tokens) and every `src/**/*.css` that has a hard px box-shadow (comic-covers, comic-library, comic-modals, comic-player, comic-shell, comic kit css). Test: `src/styles/shadowTokens.test.ts`.
**Produces:** custom properties `--sh-1 … --sh-8` = `calc(Npx * var(--shadow-scale))`, defined in `:root` next to `--shadow-hard*`.
- [ ] Write the test: it reads every `src/**/*.css` (node fs + glob), extracts `box-shadow` / `text-shadow` declarations, and fails if any contains `\b[1-9]\d*px\s+-?[1-9]\d*px\s+0` (a hard offset with blur 0) that is not inside a `var(`/`calc(`. Allowed: `0 0 0 Npx` rings and spreads after the offsets.
- [ ] Run it → FAIL (about 65 hits).
- [ ] Add the `--sh-N` tokens. Rewrite each hit as `var(--sh-N) var(--sh-N) 0 <rest unchanged>`, keeping the color and spread exactly. Negative offsets use `calc(-1 * var(--sh-N))`. Inset shadows get the same treatment.
- [ ] Also check `src/**/*.tsx` for inline `boxShadow` with hard px offsets and convert them the same way.
- [ ] Run test + tsc + vitest → PASS.

### Task 2 (Wave 1, sonnet): MiniPip in comic language
**Files:** Modify `src/components/player/MiniPipController.ts`, `src/components/player/MiniPipController.test.ts`.
**Interfaces:** export `buildMiniPipMarkup(): string` and `MINI_PIP_CSS: string` (pure, testable). The existing `openMiniPipDeck()` uses them.
- [ ] Tests: `MINI_PIP_CSS` contains no `system-ui`, no `border-radius:` other than 0, and has `var(--font-comic)` and `var(--sh-`. `buildMiniPipMarkup()` keeps the ids pip-title, pip-artist, pip-progress, pip-prev, pip-play, pip-next, pip-like and their aria-labels.
- [ ] Implement:
  - Inject a `<style>` with `MINI_PIP_CSS` into `doc.head`.
  - Copy the `@font-face` rules: clone the main document's `<style>`/`<link rel=stylesheet>` nodes whose text includes `@font-face`, or copy all stylesheets.
  - Extend COLOR_VARS with `--paper --paper-white --ink --line --c-yellow --c-red --font-comic --font-ui --shadow-scale --sh-2..--sh-5`.
  - Look: paper panel, 3px ink border, `--sh-4` hard shadow, title in Bangers 20px uppercase, artist in Archivo 700.
  - Progress: 8px tall, 2px ink border, yellow fill.
  - Buttons: square, 2–3px border, hard shadow. Pressed state: translate(2px,2px) with the shadow reduced. Play is yellow and larger.
  - Replace the unicode glyphs with inline SVG paths (prev/play/pause/next/heart) drawn thick, stroke-width 2.5 and round caps.
  - Keep all listeners and behavior as they are.
- [ ] tsc + vitest → PASS.

### Task 3 (Wave 2, sonnet): Mobile welcome card
**Files:** `src/components/onboarding/GettingStartedCard.tsx` (+ test), `src/styles/comic-shell.css` (`.comic-hello` section only), and wherever SuccessorBanner/ToastBanner is placed if needed.
- [ ] At ≤600px viewport, `.comic-hello` becomes a compact single-row band: title, the primary button (“Müzik klasörü ekle”) and close. The text paragraph, the bubble tail and the secondary buttons are hidden. Use the existing `useMediaQuery` hook, or CSS only if that is enough.
- [ ] Test (if TSX changes): the compact variant still renders the close button and the primary action.
- [ ] Verify with a 375x812 screenshot (no initScript dismiss): at least 3 full `.cl-row` rows are visible.

### Task 4 (Wave 2, sonnet): Gece Baskısı readability
**Files:** `src/styles/comic-covers.css` (.cvp*), `src/components/covers/CoverPicker.tsx` (only if needed), and the QueueDrawer rules plus the night `.tk-artist/.tk-dur` (or the actual class names) in `src/styles/comic-library.css`.
- [ ] `.cvp` re-scopes theme vars inside the paper panel:
  - `--color-text: var(--ink)`, `--color-muted: var(--ink-soft)`, `--color-surface: var(--paper)`, `--color-border: var(--ink)` (plus whatever the Button ghost/primary variants read).
  - Result: Vazgeç is ink text with a 2px ink border on paper; Kaydet is yellow with ink text and an ink border, and in its disabled state it keeps an ink border with 0.55 opacity.
- [ ] `.cvp-overlay`: an ink scrim at 72% (`color-mix(... 72%)`), so the background is clearly dimmed.
- [ ] QueueDrawer:
  - It ends above the dock: bottom = the dock's height + gap. Use the existing dock-height CSS var if there is one, otherwise compute it. It no longer covers the dock controls at 1440 and 1280.
  - The empty state becomes a comic panel: a "BOŞ SIRA!" sticker/headline in Bangers, then the hint text at 13px in `--color-text`.
- [ ] Night tone: track-row artist/duration text has ≥4.5:1 contrast on the dark row background.
- [ ] Screenshots: night picker, night queue 1440 and 1280.

### Wave 3 (orchestrator + haiku)
- [ ] Orchestrator reviews `git diff` plus fresh screenshots: 1440 Gazete, 375 open/closed, night picker/queue/zen, Gölge=Yok.
- [ ] Haiku: tsc, vitest, build, then commit (no push).
