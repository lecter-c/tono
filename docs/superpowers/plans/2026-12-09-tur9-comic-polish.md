# Tur 9 — Mobile access, readability and empty states Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the Tur 9 critique findings (#1–#12). The regression sweep was clean.

**Architecture:** Three parallel tasks on disjoint files: library area, shell/modals, and shelf/Zen/player.

**Tech Stack:** React 19, Vite, Tailwind v4, Radix, plain CSS, vitest.

**Spec:** The Tur 9 critique (scratchpad `t9c-*.png`, agent report) and the user's comic rules.

## Global Constraints
- Write shadows only with `var(--sh-N)` or `var(--shadow-hard*)`; `src/styles/shadowTokens.test.ts` enforces this.
- Use the print palette only. No blur, glow or gradients (halftone `radial-gradient` dots are allowed).
- UI copy is Turkish and uses tr-TR uppercase.
- `npx tsc --noEmit` and `npx vitest run` must pass.
- Agents never run git stash, reset, amend or commit.

## Review Focus
1. At 375px no toolbar control is clipped, and the filter input is at least 160px wide.
2. In Gece (night) tone, hover and playing rows keep text contrast at or above 4.5:1. The halftone sits under the text, never over it.
3. On mobile, Spotify connect can be reached in at most 2 taps from the top bar (via the Tools menu).
4. Empty states use one language everywhere: Bangers headline, dashed ink frame, and an action button when an action exists.
5. Disabled buttons look the same in Gazete and Gece: dashed border, no shadow, and a reason text.

---

### Task A (sonnet): Library area
**Files:** `src/components/library/LibraryView.tsx`, `src/styles/comic-library.css`, `LocalCatalogView` (find it), and the stylesheet that holds the track-row hover halftone (find the rule; likely `hierarchy.css`, `comic.css` or `comic-library.css`; report which).
- [ ] #1: Below 480px the "Çalan Parça" and sort labels become icon-only, each with an `aria-label`. Alternatively the filter wraps to a full-width second row. Either way the filter must be at least 160px wide and nothing may be clipped.
- [ ] #3: The row hover halftone stays readable:
  - dots move under the content (cells get `position: relative; z-index: 1`, or the dots go into the row background);
  - dot alpha is at most 12%;
  - in night tone the dots use the paper color at about 8%;
  - every column behaves the same way.
- [ ] #7: Empty local library state: the toolbar becomes two fixed groups, search on one side and actions on the other, with no orphan wrap. The "Tüm Parçalar" label must no longer collide with the yellow band.
- [ ] Take screenshots: 375 (Gazete and Gece), and the 1440 hover state in both tones.

### Task B (sonnet): Shell, Tools, modals, palette
**Files:**
- `src/components/layout/TopBar.tsx`
- `src/styles/comic-shell.css`
- `src/components/layout/PlaylistContextMenu.tsx`
- `SpotifyConnectModal.tsx` (find it)
- `CommandPalette.tsx` (find it)
- `src/styles/comic-modals.css`
- `src/components/layout/Toast.tsx` (headline band)

Steps:
- [ ] #4: Add a "Spotify'a bağlan" item to the Tools menu. It opens the existing Spotify connect modal through the same handler the status dot uses. Show it when not connected; it may be hidden on desktop if the connect entry is already visible there. Below 480px, the status label shows a mini "DEMO" again (8–9px is fine).
- [ ] #5: The Spotify connect button, when disabled, shows a reason line "Önce Client ID gir." and one `:disabled` style for both tones: dashed ink border, `--paper-2` background, no shadow, ink text at 0.7 opacity.
- [ ] #6: Command palette icons are mapped per action: Zen = `Monitor`/`Eye`, Stüdyo = `SlidersHorizontal`, sound off = `VolumeX`, and so on, with no duplicate icon for different actions. Icons are 16px with stroke-width 2.5.
- [ ] #10: Below 600px the "başka pencerede aktif" headline band shows the short text "Başka pencerede aktif" and has a close button.
- [ ] #11: In the context menu, the selected cover color gets a 3px ink border plus a check glyph, and "Otomatik" shows a check when it is the active choice. Use `aria-checked` if the items are menuitemradio.
- [ ] #12: Tools menu icons are 16px with stroke-width 2.5.
- [ ] Update any test that asserts the old copy or icons.
- [ ] Take screenshots: 375 Tools menu, the Spotify modal in both tones, the palette, and the context menu.

### Task C (sonnet): Shelf empty state, Zen paused, EQ select
**Files:** `src/components/layout/SpatialPlaylistBar.tsx`, `src/styles/comic-covers.css`, `ZenStage` and its CSS `src/styles/comic-zen.css`, `FocusTimerWidget.tsx`, `EqToolsSection.tsx`, `src/styles/comic-player.css` (`.cp-select`).
- [ ] #2: When the shelf search finds no match, show a comic empty state that matches the track-list empty state (reuse that component or class). It has a Bangers headline, a dashed frame and a "TEMİZLE" button that clears the search.
- [ ] #9: When Zen is paused or idle, the empty spectrum panel shows a Bangers bubble "DURAKLATILDI" (SpeechBubble from `src/components/comic`). FocusTimer stats are 12px Archivo 700, and when the count is 0 they read "HENÜZ PARÇA YOK".
- [ ] #8: `.cp-select` gets ink text, a 2px ink border, `var(--sh-2)` shadow and a paper background in both tones. Keep the native element for accessibility.
- [ ] Add tests for new behavior: the shelf TEMİZLE button clears the query, and FocusTimer shows "HENÜZ PARÇA YOK" when the count is 0.
- [ ] Take screenshots: shelf empty, Zen paused in both tones, EQ in Gece.

### Wave 2 (orchestrator + haiku)
- [ ] Review the diff and screenshots.
- [ ] Haiku runs tsc, vitest and build, copies this plan to `docs/superpowers/plans/`, and commits. No push.
