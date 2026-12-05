# Spotify Custom Deck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Linux-rice-smooth (60–120fps), strictly photo-free, text-first Spotify Premium web/PWA player with genuine Three.js 3D tactile playback controls and a live Customization Studio for colors, glows, fonts, and 3D hardware styles.

**Architecture:** Client-side React 19 + TypeScript + Vite PWA backed by Spotify OAuth 2.0 PKCE + Web Playback SDK (with instant zero-config Demo Mode). Theme, glow, and typography changes write directly to `:root` CSS custom properties while a single lightweight Three.js `<Canvas>` (`@react-three/fiber`) reads live config via `useThemeStore.getState()` inside `useFrame`, eliminating React re-renders on hot 60–120fps paths. Track lists are virtualized with `@tanstack/react-virtual`.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, Three.js, `@react-three/fiber`, `@react-three/drei`, Radix UI primitives (`dialog`, `slider`, `tabs`, `select`, `switch`, `popover`), `lucide-react`, Zustand, `@tanstack/react-virtual`, Vitest, `@testing-library/react`.

**Spec:** `C:\Users\cebba\.gemini\antigravity\brain\379419ad-7c41-4b13-a910-7253f274a50b\spotify-custom-ui-design.md`

## Global Constraints

- Target project directory: `C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck`.
- Zero `<img>` elements, album covers, playlist thumbnails, artist photos, or image placeholder boxes anywhere in the app.
- Strictly 3 Spotify views: `Arama` (Search), `Beğendiklerim` (Liked Songs), `Çalma Listelerim` (Playlists), plus Like/Unlike and Add-to-Playlist mutations.
- All user-facing UI labels are in Turkish.
- Every 3D playback control lives inside **one** `<Canvas>` (`dpr={[1, 2]}`, `antialias: true`, `powerPreference: "high-performance"`), using genuine 3D extruded/beveled geometry, recessed sockets, extruded 3D glyphs, and Z-axis mechanical press travel (not 2.5D mouse-tilt cards), with no multi-pass post-processing bloom.
- Shuffle and Repeat controls are supported in both `3d` (inside the Three.js dock) and `2d` (minimal bar toggles), switchable live in the Customization Studio.
- Vite dev server binds to `127.0.0.1:5173`; OAuth redirect URI uses dynamic `window.location.origin + '/callback'`.
- Spotify OAuth PKCE scopes: `streaming`, `user-read-email`, `user-read-private`, `user-read-playback-state`, `user-modify-playback-state`, `user-library-read`, `user-library-modify`, `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.

## Review Focus

- Corrupted or partial theme JSON in `localStorage` or user JSON import must fall back cleanly without crashing or blanking the UI (pinned in Task 2).
- Expired Spotify OAuth access token (HTTP 401) must trigger automatic `refresh_token` exchange and retry once; failed refresh must surface a clean reconnect state (pinned in Task 3).
- Rapid search typing or out-of-order async search responses must never let stale results overwrite newer queries, and empty queries must clear results cleanly (pinned in Task 4).
- Optimistic Like/Unlike or Add-to-Playlist failures must roll back UI state cleanly and emit a non-blocking Turkish toast instead of corrupting list state (pinned in Task 4).
- Global keyboard shortcuts (`Space`, `/`, `C`, `S`, `R`, `L`, `M`, arrows) must not fire when focus is inside an `<input>`, `<textarea>`, or `[contenteditable]` element (pinned in Task 7).

---

## File Structure

- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/manifest.json`, `public/icon.svg`, `start-deck.bat` — Project config, PWA manifest, Google Fonts preconnect, local Windows launcher.
- `src/index.css` — Tailwind v4 entry, CSS custom property defaults, GPU-composited utility classes, glow & scrollbar styling.
- `src/types/theme.ts`, `src/types/spotify.ts` — Shared TypeScript interfaces.
- `src/data/presets.ts`, `src/data/demoData.ts` — Built-in 5 themes and photo-free demo catalog.
- `src/lib/theme-css.ts`, `src/store/themeStore.ts` — CSS variable injection, JSON validation, Zustand theme store.
- `src/lib/spotify-auth.ts`, `src/lib/spotify-api.ts`, `src/lib/spotify-sdk.ts` — OAuth PKCE, Web API client with 401 refresh, Web Playback SDK wrapper.
- `src/store/playerStore.ts` — Unified Demo + Spotify playback & library state store.
- `src/components/deck3d/buttonGeometries.ts`, `PhysicalButton3D.tsx`, `VolumeDial3D.tsx`, `Transport3DCanvas.tsx` — Genuine Three.js 3D hardware controls in one canvas.
- `src/components/layout/TopBar.tsx`, `Sidebar.tsx` — Minimal text-only shell navigation.
- `src/components/library/TrackList.tsx`, `LibraryView.tsx`, `AddToPlaylistPopover.tsx` — Virtualized photo-free track list and views.
- `src/components/player/ProgressBar.tsx`, `TransportDock.tsx` — RAF-driven progress bar and bottom deck.
- `src/components/spotify/SpotifyConnectModal.tsx` — PKCE Client ID setup modal.
- `src/components/studio/CustomizationStudio.tsx` — 4-tab live Customization Studio drawer.
- `src/components/ui/Toast.tsx`, `src/hooks/useKeyboardShortcuts.ts`, `src/App.tsx`, `src/main.tsx` — Toast feedback, shortcuts, root shell.

---

### Task 1: Project Scaffold, PWA Manifest, Loopback Config & Test Harness

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/manifest.json`, `public/icon.svg`, `start-deck.bat`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`
- Test: `src/App.smoke.test.tsx`

**Interfaces:**
- Consumes: none
- Produces: runnable Vite + TypeScript + Tailwind v4 + Vitest (`npm test`, `npx tsc --noEmit`, `npm run build`) workspace bound to `127.0.0.1:5173`.

- [ ] **Step 1: Initialize project directory, git repo, and install dependencies**

Create `C:\Users\cebba\.gemini\antigravity\scratch\spotify-custom-deck`, initialize git, and install runtime deps (`react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `zustand`, `@tanstack/react-virtual`, `@radix-ui/react-dialog`, `@radix-ui/react-slider`, `@radix-ui/react-tabs`, `@radix-ui/react-select`, `@radix-ui/react-switch`, `@radix-ui/react-popover`, `lucide-react`) and dev deps (`vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `@types/three`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`).

- [ ] **Step 2: Create Vite, TypeScript, PWA manifest, Google Fonts HTML, and `start-deck.bat`**

Configure `vite.config.ts` with `server: { host: '127.0.0.1', port: 5173, strictPort: true }`, `preview: { host: '127.0.0.1', port: 5173, strictPort: true }`, and Vitest `environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'`. Preconnect Google Fonts in `index.html` for `Inter`, `JetBrains Mono`, `Space Grotesk`, `Outfit`, `IBM Plex Mono`, `Syne`. Add `public/manifest.json` (`display: "standalone"`, `start_url: "/"`) and `start-deck.bat` launching `npm run preview -- --open`.

- [ ] **Step 3: Write the failing smoke test**

```tsx
// src/App.smoke.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('App smoke test', () => {
  it('renders the Deck shell without images', () => {
    const { container } = render(<App />);
    expect(screen.getByText(/DECK/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });
});
```

- [ ] **Step 4: Run test to verify it fails, then create minimal `src/App.tsx`, `src/main.tsx`, `src/index.css`**

Run: `npm test -- --run src/App.smoke.test.tsx`
Expected: FAIL before `src/App.tsx` exists, then PASS after minimal shell is created.

- [ ] **Step 5: Verify TypeScript and build, then commit**

Run: `npx tsc --noEmit; npm run build`
Expected: 0 errors, `dist/` built cleanly.

```powershell
git add -A
git commit -m "chore: scaffold vite react three.js pwa project and vitest harness"
```

---

### Task 2: Theme, Glow, Font & 3D Config Engine

**Files:**
- Create: `src/types/theme.ts`, `src/data/presets.ts`, `src/lib/theme-css.ts`, `src/store/themeStore.ts`
- Test: `src/store/themeStore.test.ts`

**Interfaces:**
- Consumes: Task 1 setup
- Produces:
  - Types in `src/types/theme.ts`: `ButtonShape = 'keycap' | 'disc' | 'capsule' | 'block'`, `ButtonMaterial = 'matte' | 'metal' | 'glass' | 'neon'`, `SecondaryControlMode = '3d' | '2d'`, `ThemeConfig`, `ThemePreset`
  - `BUILT_IN_PRESETS: ThemePreset[]` and `DEFAULT_THEME: ThemeConfig` in `src/data/presets.ts`
  - `applyThemeToDocument(theme: ThemeConfig, root?: HTMLElement): void` and `parseThemeJson(raw: string): ThemeConfig | null` in `src/lib/theme-css.ts`
  - `useThemeStore` in `src/store/themeStore.ts` with `theme`, `activePresetId`, `customPresets`, `setColor`, `setGlow`, `setTypography`, `setControls3D`, `applyPreset`, `saveCustomPreset`, `deleteCustomPreset`, `importThemeJson`, `exportThemeJson`, `resetTheme`

- [ ] **Step 1: Write failing tests for theme CSS sync, presets, and corrupted JSON recovery**

```ts
// src/store/themeStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { applyThemeToDocument, parseThemeJson } from '../lib/theme-css';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import { useThemeStore } from './themeStore';

describe('themeStore & theme-css', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('provides 5 built-in presets including Hyprland Void and Catppuccin Mocha', () => {
    expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(5);
    expect(BUILT_IN_PRESETS.map((p) => p.name)).toContain('Hyprland Void');
    expect(BUILT_IN_PRESETS.map((p) => p.name)).toContain('Catppuccin Mocha');
  });

  it('writes colors, glow, and typography to CSS custom properties', () => {
    const el = document.createElement('div');
    applyThemeToDocument(DEFAULT_THEME, el);
    expect(el.style.getPropertyValue('--color-bg')).toBe(DEFAULT_THEME.colors.bg);
    expect(el.style.getPropertyValue('--color-accent')).toBe(DEFAULT_THEME.colors.accent);
    expect(el.style.getPropertyValue('--font-family')).toContain(DEFAULT_THEME.typography.fontFamily);
    expect(el.style.getPropertyValue('--glow-intensity')).toBe(String(DEFAULT_THEME.glow.intensity));
  });

  it('recovers cleanly from corrupted or partial theme JSON', () => {
    expect(parseThemeJson('{bad json')).toBeNull();
    expect(parseThemeJson(JSON.stringify({ colors: { bg: '#000' } }))).toBeNull();
    const res = useThemeStore.getState().importThemeJson('{broken');
    expect(res.ok).toBe(false);
    expect(useThemeStore.getState().theme.colors.bg).toBe(DEFAULT_THEME.colors.bg);
  });

  it('saves, applies, and deletes custom presets and switches secondaryControlMode', () => {
    useThemeStore.getState().setControls3D({ secondaryControlMode: '2d', shape: 'disc' });
    expect(useThemeStore.getState().theme.controls3D.secondaryControlMode).toBe('2d');
    const saved = useThemeStore.getState().saveCustomPreset('Gece');
    expect(useThemeStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(true);
    useThemeStore.getState().deleteCustomPreset(saved.id);
    expect(useThemeStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/store/themeStore.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/types/theme.ts`, `src/data/presets.ts`, `src/lib/theme-css.ts`, and `src/store/themeStore.ts`**

Ensure `parseThemeJson` strictly validates required nested sections (`colors`, `glow`, `typography`, `controls3D`) and enum values (`ButtonShape`, `ButtonMaterial`, `SecondaryControlMode`). Ensure `useThemeStore` calls `applyThemeToDocument` synchronously on mutations and persists safely to `localStorage` under `deck.theme.v1` with try/catch fallback to `DEFAULT_THEME`.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npm test -- --run src/store/themeStore.test.ts`
Expected: PASS (4/4 tests).

```powershell
git add src/types/theme.ts src/data/presets.ts src/lib/theme-css.ts src/store/themeStore.ts src/store/themeStore.test.ts
git commit -m "feat: add theme, glow, typography, and 3d config store with css var sync"
```

---

### Task 3: Spotify PKCE Auth, Web API Client & Demo Catalog

**Files:**
- Create: `src/types/spotify.ts`, `src/data/demoData.ts`, `src/lib/spotify-auth.ts`, `src/lib/spotify-api.ts`
- Test: `src/lib/spotify-api.test.ts`

**Interfaces:**
- Consumes: Task 1 setup
- Produces:
  - Types in `src/types/spotify.ts`: `Track`, `Playlist`, `PlaybackState`, `RepeatMode = 'off' | 'context' | 'track'`, `ConnectionMode = 'demo' | 'spotify'`, `SpotifyTokenSet`
  - `DEMO_PLAYLISTS: Playlist[]`, `DEMO_LIKED_TRACKS: Track[]`, `DEMO_PLAYLIST_TRACKS: Record<string, Track[]>`, `DEMO_ALL_TRACKS: Track[]` in `src/data/demoData.ts`
  - `SPOTIFY_SCOPES: string[]`, `getRedirectUri(): string`, `generateCodeVerifier(): string`, `generateCodeChallenge(verifier: string): Promise<string>`, `buildAuthorizeUrl(clientId: string): Promise<string>`, `exchangeCodeForToken(clientId: string, code: string): Promise<SpotifyTokenSet>`, `refreshAccessToken(clientId: string, refreshToken: string): Promise<SpotifyTokenSet>` in `src/lib/spotify-auth.ts`
  - `SpotifyApiClient` class in `src/lib/spotify-api.ts` with `searchTracks(query, signal?)`, `getLikedTracks(offset, limit)`, `getUserPlaylists(offset, limit)`, `getPlaylistTracks(playlistId, offset, limit)`, `checkSavedTracks(ids)`, `saveTrack(id)`, `removeTrack(id)`, `addTrackToPlaylist(playlistId, trackUri)`, `play(deviceId, body)`, `setShuffle(state, deviceId?)`, `setRepeat(mode, deviceId?)`, `setVolume(percent, deviceId?)`, `transferPlayback(deviceId)`

- [ ] **Step 1: Write failing tests for PKCE, dynamic redirect URI, and 401 token refresh retry**

```ts
// src/lib/spotify-api.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getRedirectUri, SPOTIFY_SCOPES, generateCodeVerifier, generateCodeChallenge } from './spotify-auth';
import { SpotifyApiClient } from './spotify-api';
import { DEMO_PLAYLISTS, DEMO_LIKED_TRACKS } from '../data/demoData';

describe('spotify-auth & spotify-api', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('includes required playback and mutation scopes and builds dynamic callback URI', () => {
    expect(SPOTIFY_SCOPES).toContain('streaming');
    expect(SPOTIFY_SCOPES).toContain('user-library-modify');
    expect(SPOTIFY_SCOPES).toContain('playlist-modify-private');
    expect(getRedirectUri()).toBe(`${window.location.origin}/callback`);
  });

  it('generates valid PKCE verifier and base64url SHA-256 challenge', async () => {
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(challenge).not.toMatch(/[+/=]/);
  });

  it('retries once after refreshing access token on HTTP 401', async () => {
    const onRefresh = vi.fn().mockResolvedValue('new-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'expired-token', onRefresh);
    const res = await api.getUserPlaylists(0, 50);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.items).toEqual([]);
  });

  it('provides non-empty photo-free demo catalog', () => {
    expect(DEMO_PLAYLISTS.length).toBeGreaterThanOrEqual(3);
    expect(DEMO_LIKED_TRACKS.length).toBeGreaterThanOrEqual(10);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/lib/spotify-api.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/types/spotify.ts`, `src/data/demoData.ts`, `src/lib/spotify-auth.ts`, and `src/lib/spotify-api.ts`**

`Track` carries `{ id, uri, name, artist, durationMs }` (no image URL fields). `Playlist` carries `{ id, uri, name, trackCount, ownerId, isWritable }` (no image URL fields). `SpotifyApiClient` retries once on 401 using `onRefresh`, throws typed `SpotifyAuthError` if refresh fails, and respects `AbortSignal` on search.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npm test -- --run src/lib/spotify-api.test.ts`
Expected: PASS (4/4 tests).

```powershell
git add src/types/spotify.ts src/data/demoData.ts src/lib/spotify-auth.ts src/lib/spotify-api.ts src/lib/spotify-api.test.ts
git commit -m "feat: add spotify pkce auth, web api client with 401 refresh, and demo catalog"
```

---

### Task 4: Unified Player & Library Store + Spotify Web Playback SDK Adapter

**Files:**
- Create: `src/lib/spotify-sdk.ts`, `src/store/playerStore.ts`
- Test: `src/store/playerStore.test.ts`

**Interfaces:**
- Consumes: `src/types/spotify.ts`, `src/data/demoData.ts`, `src/lib/spotify-auth.ts`, `src/lib/spotify-api.ts`
- Produces:
  - `SpotifyWebPlayerController` in `src/lib/spotify-sdk.ts`
  - `usePlayerStore` in `src/store/playerStore.ts` with: `mode`, `activeView` (`'search' | 'liked' | 'playlist'`), `selectedPlaylistId`, `searchQuery`, `searchResults`, `isSearching`, `likedTracks`, `playlists`, `activePlaylistTracks`, `savedTrackIds`, `playback`, `toasts`, `setActiveView`, `selectPlaylist`, `setSearchQuery`, `playTrack`, `togglePlay`, `nextTrack`, `prevTrack`, `seekTo`, `setVolume`, `toggleMute`, `toggleShuffle`, `cycleRepeat`, `toggleLike`, `addTrackToPlaylist`, `connectSpotifyWithTokens`, `disconnectSpotify`, `dismissToast`, `pushToast`

- [ ] **Step 1: Write failing tests for search race prevention, optimistic like/add rollback, and playback controls**

```ts
// src/store/playerStore.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import { DEMO_LIKED_TRACKS, DEMO_PLAYLISTS } from '../data/demoData';

describe('playerStore', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
  });

  it('cycles repeat modes off -> context -> track -> off and toggles shuffle', async () => {
    const s = usePlayerStore.getState();
    expect(s.playback.repeatMode).toBe('off');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('context');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('track');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('off');
    await s.toggleShuffle();
    expect(usePlayerStore.getState().playback.shuffle).toBe(true);
  });

  it('rolls back optimistic toggleLike and emits toast when Spotify API rejects', async () => {
    const track = DEMO_LIKED_TRACKS[0];
    const failingApi = {
      removeTrack: vi.fn().mockRejectedValue(new Error('Network fail')),
      saveTrack: vi.fn().mockRejectedValue(new Error('Network fail')),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: failingApi });

    expect(usePlayerStore.getState().savedTrackIds.has(track.id)).toBe(true);
    await usePlayerStore.getState().toggleLike(track);
    expect(usePlayerStore.getState().savedTrackIds.has(track.id)).toBe(true);
    expect(usePlayerStore.getState().toasts.length).toBeGreaterThan(0);
  });

  it('ignores stale search responses when a newer query supersedes them', async () => {
    let resolveFirst!: (v: any) => void;
    const firstPromise = new Promise((r) => { resolveFirst = r; });
    const api = {
      searchTracks: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce([{ id: 'new', uri: 'spotify:track:new', name: 'New', artist: 'A', durationMs: 1000 }]),
      checkSavedTracks: vi.fn().mockResolvedValue([false]),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: api });

    const p1 = usePlayerStore.getState().runSearchNow('old');
    const p2 = usePlayerStore.getState().runSearchNow('new');
    await p2;
    resolveFirst([{ id: 'old', uri: 'spotify:track:old', name: 'Old', artist: 'B', durationMs: 1000 }]);
    await p1;

    expect(usePlayerStore.getState().searchResults.map((t) => t.id)).toEqual(['new']);
  });

  it('adds a track to a demo playlist and updates trackCount', async () => {
    const playlist = DEMO_PLAYLISTS[0];
    const before = playlist.trackCount;
    await usePlayerStore.getState().addTrackToPlaylist(playlist.id, DEMO_LIKED_TRACKS[0]);
    const updated = usePlayerStore.getState().playlists.find((p) => p.id === playlist.id)!;
    expect(updated.trackCount).toBe(before + 1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/store/playerStore.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/lib/spotify-sdk.ts` and `src/store/playerStore.ts`**

Use a monotonic `searchRequestId` + `AbortController` in `runSearchNow` so stale responses never overwrite newer results. On `toggleLike` and `addTrackToPlaylist` failures, restore previous `savedTrackIds` / `likedTracks` / playlist state and call `pushToast` with a concise Turkish error message. Include `playback.positionUpdatedAt` timestamp so `ProgressBar` interpolates smoothly via `requestAnimationFrame` without store ticks.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npm test -- --run src/store/playerStore.test.ts`
Expected: PASS (4/4 tests).

```powershell
git add src/lib/spotify-sdk.ts src/store/playerStore.ts src/store/playerStore.test.ts
git commit -m "feat: add unified demo/spotify player store and web playback sdk adapter"
```

---

### Task 5: Genuine Three.js 3D Transport Deck

**Files:**
- Create: `src/components/deck3d/buttonGeometries.ts`, `src/components/deck3d/PhysicalButton3D.tsx`, `src/components/deck3d/VolumeDial3D.tsx`, `src/components/deck3d/Transport3DCanvas.tsx`
- Test: `src/components/deck3d/buttonGeometries.test.ts`

**Interfaces:**
- Consumes: `useThemeStore` (`src/store/themeStore.ts`), `usePlayerStore` (`src/store/playerStore.ts`), `ButtonShape`, `ButtonMaterial` (`src/types/theme.ts`)
- Produces:
  - `createCapGeometry(shape: ButtonShape, isHero?: boolean): THREE.BufferGeometry`, `createSocketGeometry(shape: ButtonShape, isHero?: boolean): THREE.BufferGeometry`, `createGlyphGeometry(glyph: GlyphType): THREE.BufferGeometry` in `src/components/deck3d/buttonGeometries.ts`
  - `Transport3DCanvas` React component in `src/components/deck3d/Transport3DCanvas.tsx`

- [ ] **Step 1: Write failing tests for 3D cap, socket, and extruded glyph geometries**

```ts
// src/components/deck3d/buttonGeometries.test.ts
import { describe, it, expect } from 'vitest';
import { createCapGeometry, createSocketGeometry, createGlyphGeometry } from './buttonGeometries';
import type { ButtonShape } from '../../types/theme';

describe('buttonGeometries', () => {
  const shapes: ButtonShape[] = ['keycap', 'disc', 'capsule', 'block'];
  const glyphs = ['play', 'pause', 'prev', 'next', 'shuffle', 'repeat'] as const;

  it('produces valid non-empty 3D geometries with real Z depth for all button shapes', () => {
    for (const shape of shapes) {
      const cap = createCapGeometry(shape, false);
      cap.computeBoundingBox();
      expect(cap.attributes.position.count).toBeGreaterThan(24);
      const size = cap.boundingBox!.max.z - cap.boundingBox!.min.z;
      expect(size).toBeGreaterThan(0.15);
      cap.dispose();

      const socket = createSocketGeometry(shape, false);
      expect(socket.attributes.position.count).toBeGreaterThan(24);
      socket.dispose();
    }
  });

  it('produces extruded 3D glyph geometries for all transport symbols', () => {
    for (const glyph of glyphs) {
      const geo = createGlyphGeometry(glyph);
      geo.computeBoundingBox();
      expect(geo.attributes.position.count).toBeGreaterThan(12);
      expect(geo.boundingBox!.max.z - geo.boundingBox!.min.z).toBeGreaterThan(0.02);
      geo.dispose();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/components/deck3d/buttonGeometries.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `buttonGeometries.ts`, `PhysicalButton3D.tsx`, `VolumeDial3D.tsx`, and `Transport3DCanvas.tsx`**

Key implementation details:
- Every button consists of: (1) recessed 3D socket/housing collar, (2) beveled 3D cap mesh with real depth, (3) 3D extruded glyph mesh embossed on top of the cap, and (4) subtle rim/key lighting.
- `PhysicalButton3D` reads `useThemeStore.getState().theme` inside `useFrame` and smoothly lerps Z-axis mechanical travel (`pressDepth`), scale/elevation on hover, and material color/emissive intensity — zero React re-renders per frame.
- `VolumeDial3D` is a real 3D cylindrical knurled rotary knob with an emissive position indicator notch; vertical pointer drag or mouse wheel adjusts volume smoothly, and clicking toggles mute.
- `Transport3DCanvas` renders **one** `<Canvas dpr={[1, 2]} gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}>` and conditionally includes 3D `Shuffle` and `Repeat` buttons when `secondaryControlMode === '3d'`.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npm test -- --run src/components/deck3d/buttonGeometries.test.ts`
Expected: PASS (2/2 tests).

```powershell
git add src/components/deck3d/
git commit -m "feat: add genuine three.js 3d tactile transport buttons and rotary volume dial"
```

---

### Task 6: Photo-Free Typographic UI, Virtualized Track Lists, Transport Bar & Connect Modal

**Files:**
- Create: `src/components/layout/TopBar.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/library/AddToPlaylistPopover.tsx`, `src/components/library/TrackList.tsx`, `src/components/library/LibraryView.tsx`, `src/components/player/ProgressBar.tsx`, `src/components/player/TransportDock.tsx`, `src/components/spotify/SpotifyConnectModal.tsx`
- Test: `src/components/library/LibraryView.test.tsx`

**Interfaces:**
- Consumes: `usePlayerStore`, `useThemeStore`, `Transport3DCanvas`
- Produces:
  - `TopBar({ onOpenStudio, onOpenConnect })`
  - `Sidebar()`
  - `LibraryView()`
  - `TransportDock()`
  - `SpotifyConnectModal({ open, onOpenChange })`

- [ ] **Step 1: Write failing tests for photo-free library rendering, Like/Add actions, and 2D/3D Shuffle-Repeat toggle**

```tsx
// src/components/library/LibraryView.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LibraryView } from './LibraryView';
import { TransportDock } from '../player/TransportDock';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

describe('Photo-free LibraryView & TransportDock', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('renders liked songs by name with zero <img> elements', () => {
    const { container } = render(<LibraryView />);
    expect(screen.getByText(/Beğendiklerim/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('shows 2D shuffle and repeat buttons in TransportDock when secondaryControlMode is 2d', async () => {
    useThemeStore.getState().setControls3D({ secondaryControlMode: '2d' });
    const user = userEvent.setup();
    render(<TransportDock />);
    const shuffleBtn = screen.getByRole('button', { name: /Karıştır/i });
    const repeatBtn = screen.getByRole('button', { name: /Tekrarla/i });
    await user.click(shuffleBtn);
    expect(usePlayerStore.getState().playback.shuffle).toBe(true);
    await user.click(repeatBtn);
    expect(usePlayerStore.getState().playback.repeatMode).toBe('context');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --run src/components/library/LibraryView.test.tsx`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `TopBar`, `Sidebar`, `AddToPlaylistPopover`, `TrackList`, `LibraryView`, `ProgressBar`, `TransportDock`, and `SpotifyConnectModal`**

Key implementation details:
- `TrackList` uses `@tanstack/react-virtual` (`useVirtualizer` with `estimateSize: () => 44`, `overscan: 8`, plus jsdom-safe fallback height when `getBoundingClientRect().height === 0`).
- `ProgressBar` animates its fill via `requestAnimationFrame` mutating `fillRef.current.style.transform = 'scaleX(...)'` and updates formatted time text via DOM ref every 250ms — zero React re-renders per frame.
- `SpotifyConnectModal` guides the user in clear Turkish to paste their Spotify Client ID, shows their exact redirect URI (`window.location.origin + '/callback'`) with a one-click Copy button, and launches PKCE auth.

- [ ] **Step 4: Run tests to verify pass and commit**

Run: `npm test -- --run src/components/library/LibraryView.test.tsx`
Expected: PASS (2/2 tests).

```powershell
git add src/components/layout/ src/components/library/ src/components/player/ src/components/spotify/
git commit -m "feat: add photo-free virtualized library, raf progress bar, transport dock, and spotify connect modal"
```

---

### Task 7: Live Customization Studio, Keyboard Shortcuts, Toast & Full App Integration

**Files:**
- Create: `src/components/studio/CustomizationStudio.tsx`, `src/components/ui/Toast.tsx`, `src/hooks/useKeyboardShortcuts.ts`
- Modify: `src/App.tsx`, `src/index.css`
- Test: `src/hooks/useKeyboardShortcuts.test.tsx`, `src/components/studio/CustomizationStudio.test.tsx`

**Interfaces:**
- Consumes: `useThemeStore`, `usePlayerStore`, `TopBar`, `Sidebar`, `LibraryView`, `TransportDock`, `SpotifyConnectModal`
- Produces: Complete wired application in `src/App.tsx` including `/callback` OAuth completion, live 4-tab `CustomizationStudio`, `ToastStack`, and `useKeyboardShortcuts`.

- [ ] **Step 1: Write failing tests for keyboard shortcut input-gating and Studio live controls**

```tsx
// src/hooks/useKeyboardShortcuts.test.tsx
import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { usePlayerStore } from '../store/playerStore';

function Harness({ onToggleStudio }: { onToggleStudio: () => void }) {
  useKeyboardShortcuts({ onToggleStudio });
  return <input aria-label="search-input" />;
}

describe('useKeyboardShortcuts', () => {
  beforeEach(() => usePlayerStore.getState().resetToDemo());

  it('triggers studio toggle on C when outside inputs, but ignores C and Space inside inputs', () => {
    const onToggleStudio = vi.fn();
    const { getByLabelText } = render(<Harness onToggleStudio={onToggleStudio} />);
    fireEvent.keyDown(window, { key: 'c' });
    expect(onToggleStudio).toHaveBeenCalledTimes(1);

    const input = getByLabelText('search-input');
    input.focus();
    fireEvent.keyDown(input, { key: 'c' });
    fireEvent.keyDown(input, { key: ' ' });
    expect(onToggleStudio).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().playback.isPlaying).toBe(false);
  });
});
```

```tsx
// src/components/studio/CustomizationStudio.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { CustomizationStudio } from './CustomizationStudio';
import { useThemeStore } from '../../store/themeStore';

describe('CustomizationStudio', () => {
  beforeEach(() => useThemeStore.getState().resetTheme());

  it('switches between all 4 customization tabs and updates 3D button shape', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.getByRole('tab', { name: /Renk & Glow/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Font/i })).toBeInTheDocument();
    const tab3d = screen.getByRole('tab', { name: /3D Tuşlar/i });
    await user.click(tab3d);
    const discBtn = screen.getByRole('button', { name: /Disk/i });
    await user.click(discBtn);
    expect(useThemeStore.getState().theme.controls3D.shape).toBe('disc');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --run src/hooks/useKeyboardShortcuts.test.tsx src/components/studio/CustomizationStudio.test.tsx`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `CustomizationStudio.tsx`, `Toast.tsx`, `useKeyboardShortcuts.ts`, and wire `src/App.tsx`**

`CustomizationStudio` uses Radix `Dialog` (slide-over right sheet), `Tabs` (`Renk & Glow`, `Font`, `3D Tuşlar`, `Temalar`), `Slider`, `Switch`, and `Select`. `src/App.tsx` handles `/callback?code=...` PKCE token exchange on mount, applies persisted theme immediately, and renders zero `<img>` tags.

- [ ] **Step 4: Run full test suite, typecheck, and production build, then commit**

Run: `npm test -- --run; npx tsc --noEmit; npm run build`
Expected: All tests PASS, 0 TypeScript errors, clean production build in `dist/`.

```powershell
git add -A
git commit -m "feat: add customization studio, keyboard shortcuts, toast stack, and wire full app"
```
