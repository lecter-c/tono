# Tur 10 — Hand-made character: list rhythm, press states, bubbles, shelf Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the six priority findings from the Tur 10 holistic critique so content surfaces feel hand-made, not "well-painted UI".

**Architecture:** Three parallel tasks on disjoint files: library list and inputs, shared press state plus dock strip, and bubbles plus shelf.

**Tech Stack:** React 19, Vite, Tailwind v4, plain CSS, vitest.

**Spec:** Tur 10 critique (scratchpad `t10c-*.png` and the agent report) and the user's comic rules: hand-made SVG ornaments, hand-drawn dividers, tactile press (a button sinks into its shadow), no blur, glow or generic UI.

## Global Constraints
- Shadows use only `var(--sh-N)` or `var(--shadow-hard*)`. `shadowTokens.test.ts` enforces this.
- Use the print palette only. No blur, glow or gradients (halftone dots are allowed).
- Motion respects `prefers-reduced-motion` and `:root[data-reduce-motion='true']`. Static tilt is allowed.
- `npx tsc --noEmit` and `npx vitest run` must pass.
- Agents must not run git stash, reset, amend or commit.

## Review Focus
1. Track rows: tilt or offset must not cause horizontal scroll or misaligned columns, and click targets and ellipsis must still work.
2. Gölge=Yok (`--shadow-scale:0`): the press state still gives feedback (translate only), with no visual jump.
3. Gece tone: new ornaments and dividers stay visible (use `--line` or paper colors, not hard-coded ink).
4. SpeechBubble at widths of 120, 400 and 880px: the tail is at most 64px and stays visually attached to the body.
5. Mobile 375 shelf: there is a visible scroll affordance or all lists fit, and nothing overflows the page.

---

### Task A (sonnet): Track list rhythm and inputs
**Files:** `src/styles/comic-library.css`, `src/components/library/TrackList.tsx` (only if markup is needed), `src/components/library/LocalCatalogView.tsx`. Reuse `InkRule` from `src/components/comic`.
- [ ] Rows:
  - even rows get `rotate(-0.15deg)` plus a 1px x-offset; it is static and disabled under reduced motion;
  - insert a hand-drawn wavy `InkRule` after every 5th row, or use a CSS `background` SVG on the `:nth-child(5n)` divider;
  - on hover, a 6px red stitch strip appears on the left edge and the number badge turns yellow;
  - the column header row has an ink fill with paper-colored Bangers text.
- [ ] All row action buttons (heart, queue, +) share the same chip treatment on hover and active (2px ink border, `--sh-2`, which sinks on active).
- [ ] Filter box and selects:
  - the main filter gets a yellow "ARA!" tag on the left when focused;
  - local view inputs match the main filter;
  - native `<select>` gets `appearance:none`, a 2–3px ink border, paper background and a thick ink triangle arrow (inline SVG background) in both tones.
- [ ] Local empty state: a large hand-drawn empty-box SVG (inline, thick strokes) plus a "HENÜZ KAYIT YOK!" bubble. Small gray texts become Archivo italic in `--color-text`.
- [ ] Screenshots: 1440 Gazete and Gece list plus hover, the local view, and 375.

### Task B (sonnet): Shared press state and dock right strip
**Files:** `src/styles/comic.css` (the `.comic-press` utility), `src/styles/comic-shell.css` (theme picker), `src/styles/comic-player.css` (dock right strip and EQ), plus `TopBar.tsx` and the dock-strip component TSX only to add the class.
- [ ] `.comic-press`:
  - at rest it has `box-shadow: var(--sh-2) var(--sh-2) 0 var(--line, var(--ink))`;
  - hover gives a slight lift or tilt (respecting reduced motion);
  - `:active` gives `transform: translate(var(--sh-2), var(--sh-2)); box-shadow: 0 0 0 var(--line, var(--ink))`;
  - focus-visible shows a 3px cyan outline.
- [ ] Apply it to the topbar theme picker and the dock right-strip items (SIM, SIRA, EQ, volume, KISAYOLLAR).
- [ ] The dock right strip becomes separate mini plates (2px border each) with hand-drawn dashed vertical separators between them.
- [ ] EQ's open state keeps a pressed look: a yellow fill plus the sunk transform.
- [ ] Screenshots: 1440 hover and active states (Playwright `mouse.down` without `up`) for the theme picker, EQ and KISAYOLLAR, in Gazete and Gece.

### Task C (sonnet): SpeechBubble tail and shelf
**Files:** `src/components/comic/SpeechBubble.tsx` (+ test), `src/components/comic/comic-kit.css`, `src/styles/comic-covers.css`, `src/components/layout/SpatialPlaylistBar.tsx` (only if needed).
- [ ] SpeechBubble:
  - tail width = `min(64px, 12% of the bubble width)`;
  - tail anchor sits 10–15% inside the chosen edge;
  - the tail stays attached at any width;
  - add a test that the tail path/width is clamped at a wide size (if it is computed in TSX; otherwise test the style/attribute contract);
  - check that the welcome card text is no longer clipped ("Ctrl+K ile her…").
- [ ] Local view "Tüm Parçalar" shelf label overlaps the yellow selected band: put the band behind the label (z-index) or turn it into a thick underline under the cover, and give the label a paper `paint-order: stroke` outline.
- [ ] Shelf cards press: `:active` sinks the card (translate plus the shadow reduced) and differs from hover.
- [ ] Mobile 375 shelf:
  - covers are 56px;
  - show a half-cut 3rd card as a scroll affordance, or a 2x2 grid;
  - no page overflow.
- [ ] Screenshots: welcome card at 1440 and 375, the shelf hint bubble, Zen paused, the local view shelf, and the 375 shelf.

### Wave 2 (orchestrator + haiku)
- [ ] Review the diff and screenshots.
- [ ] Haiku runs tsc, vitest and build, copies this plan to `docs/superpowers/plans/`, and commits (no push).
