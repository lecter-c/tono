# Tur 15 — Kalıntılar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the small items left open in Round 14 (keyboard row navigation, toast duration, dark-tone heading, minimum text size).

**Architecture:** A single Sonnet package. The orchestrator checks the PNGs; haiku verifies and commits.

**Tech Stack:** React 19, zustand, plain CSS, vitest, Playwright.

**Spec:**
- `scratchpad/t14-critique.md`: #13 roving tabindex, the 9–11px text items.
- The agent reports from Round 14 (E: toasts disappear after 3.6 s; G: VisualTab heading, `.comic-status__label` at 10px).

## Global Constraints
- Shadows: token rule (`shadowTokens.test.ts`).
- Print palette. No blur, glow or gradients.
- Turkish copy, "Kâğıt".
- Text ≥ 12px. One exception: decorative stickers drawn in Bangers may be ≥ 11px.
- Agents must not run stash/reset/amend/commit. Do not touch the dev server.
- tsc, vitest and build must pass.

## Review Focus
1. Tabbing through the track list: each row is 1 tab stop; ←/→ moves between that row's actions; Enter plays the row. Test.
2. An error toast with an action ("Yeniden bağlan") stays visible for at least 8 s and stays open while hovered or focused. Test (fake timers).
3. On the dark tone, the studio Görsel tab heading reads "ZEMİN DOKULARI"; on the light tone it reads "KÂĞIT ARKA PLANLARI". Test.
4. At 375 and 1440, the computed `font-size` of visible text is not under 12px (exceptions listed). Playwright scan.

### Task (sonnet)
**Files:**
- `src/components/library/TrackList.tsx` (+ its row component)
- `src/store/playerStore.ts` (only the `pushToast` duration)
- `src/components/ui/Toast.tsx`
- `src/components/studio/VisualTab.tsx`
- the CSS files that hold small text (`comic-shell.css` `.comic-status__label`, and anything else the scan finds)
- tests

Steps:
- [ ] **Roving tabindex:**
  - In the track list, the row container is the single tab stop (`tabIndex=0` on the active/first row, `-1` on the others).
  - ↑/↓ moves between rows.
  - ←/→ moves between the row's action buttons (like, add to queue, add to list); Home/End jump to the first/last action.
  - Enter/Space plays the row.
  - Works with the virtualized list: when moving out of the visible area, call `scrollToIndex`.
  - Test: Tab → first row; ArrowDown → second row focused; ArrowRight → its first action button focused.
- [ ] **Toast duration:** `pushToast(message, tone, opts?)` gets an optional `duration`.
  - Default: 3600 ms.
  - Actionable error toasts: 9000 ms.
  - The countdown pauses while the toast is hovered or focused.
  - Test with fake timers.
- [ ] **Görsel heading:** when `design.tone` is `dark`/`oled`, the heading reads "Zemin Dokuları"; otherwise "Kâğıt Arka Planları". Test.
- [ ] **12px floor:**
  - Write a Playwright script that lists visible text elements under 12px at 1440 and 375, on the home screen, with the studio open, and with the gallery open.
  - Raise them to 12px, except decorative Bangers stickers at ≥ 11px.
  - `.comic-status__label`: 12px on desktop; on mobile it stays hidden (only the dot is shown).
  - Report the before/after counts.
- [ ] PNGs:
  - `t15-row-focus.png`: keyboard focus on a row, plus one action;
  - `t15-visual-dark.png`;
  - `t15-home-375.png`;
  - `t15-home-1440.png`.
