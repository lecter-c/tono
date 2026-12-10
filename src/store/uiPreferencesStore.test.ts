import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UI_PREFS_STORAGE_KEY, useUiPreferencesStore } from './uiPreferencesStore';

describe('uiPreferencesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('persists the new layouts and render quality without losing other UI preferences', () => {
    for (const mode of ['showcase', 'compact', 'leftFlow', 'rightFlow', 'ring'] as const) {
      useUiPreferencesStore.getState().setPlaylistBarMode(mode);
      expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).playlistBarMode).toBe(mode);
    }
    useUiPreferencesStore.getState().setRenderQuality('sharp');
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).renderQuality).toBe('sharp');
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('ring');
    useUiPreferencesStore.getState().resetUiPreferences();
    expect(useUiPreferencesStore.getState().renderQuality).toBe('auto');
  });

  it('clamps sideSplitRatio, toggles pinned playlists, and persists preferences', () => {
    useUiPreferencesStore.getState().setWorkspaceDensity('wide');
    useUiPreferencesStore.getState().setSideSplitRatio(0.95);
    expect(useUiPreferencesStore.getState().sideSplitRatio).toBe(0.74);

    useUiPreferencesStore.getState().togglePinPlaylist('pl-1');
    expect(useUiPreferencesStore.getState().pinnedPlaylistIds).toContain('pl-1');
    useUiPreferencesStore.getState().togglePinPlaylist('pl-1');
    expect(useUiPreferencesStore.getState().pinnedPlaylistIds).not.toContain('pl-1');

    useUiPreferencesStore.getState().toggleShowRemainingTime();
    expect(useUiPreferencesStore.getState().showRemainingTime).toBe(true);
    expect(localStorage.getItem(UI_PREFS_STORAGE_KEY)).toContain('"workspaceDensity":"wide"');
  });

  it('clamps stageSplitRatio to [0.2, 0.8], falls back on NaN, and persists', () => {
    expect(useUiPreferencesStore.getState().stageSplitRatio).toBe(0.44);
    useUiPreferencesStore.getState().setStageSplitRatio(0.95);
    expect(useUiPreferencesStore.getState().stageSplitRatio).toBe(0.8);
    useUiPreferencesStore.getState().setStageSplitRatio(0.01);
    expect(useUiPreferencesStore.getState().stageSplitRatio).toBe(0.2);
    useUiPreferencesStore.getState().setStageSplitRatio(NaN);
    expect(useUiPreferencesStore.getState().stageSplitRatio).toBe(0.44);
    useUiPreferencesStore.getState().setStageSplitRatio(0.55);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).stageSplitRatio).toBe(0.55);
    useUiPreferencesStore.getState().setStageSplitRatio(0.3, false);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).stageSplitRatio).toBe(0.55);
  });

  it('persists motion preference and guard toggle', () => {
    useUiPreferencesStore.getState().setMotionPreference('reduced');
    useUiPreferencesStore.getState().setPerformanceGuardEnabled(false);
    const saved = JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!);
    expect(saved.motionPreference).toBe('reduced');
    expect(saved.performanceGuardEnabled).toBe(false);
  });

  it('falls back to defaults for invalid persisted motion values', async () => {
    localStorage.setItem(
      UI_PREFS_STORAGE_KEY,
      JSON.stringify({ motionPreference: 'bogus', performanceGuardEnabled: 'yes' })
    );
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().motionPreference).toBe('system');
    expect(mod.useUiPreferencesStore.getState().performanceGuardEnabled).toBe(true);
  });

  it('keeps performance guard session state out of localStorage', () => {
    const st = useUiPreferencesStore.getState();
    expect(st.performanceGuardActive).toBe(false);
    st.activatePerformanceGuard('fps');
    expect(useUiPreferencesStore.getState().performanceGuardActive).toBe(true);
    expect(useUiPreferencesStore.getState().performanceGuardReason).toBe('fps');
    useUiPreferencesStore.getState().setMotionPreference('full');
    useUiPreferencesStore.getState().clearPerformanceGuard();
    expect(useUiPreferencesStore.getState().performanceGuardActive).toBe(false);
    expect(useUiPreferencesStore.getState().performanceGuardDismissed).toBe(true);
    const raw = localStorage.getItem(UI_PREFS_STORAGE_KEY)!;
    expect(raw).not.toContain('performanceGuardActive');
    expect(raw).not.toContain('performanceGuardDismissed');
    expect(raw).not.toContain('performanceGuardReason');
  });

  it('defaults new users to simple studio with onboarding pending', async () => {
    localStorage.clear();
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().studioMode).toBe('simple');
    expect(mod.useUiPreferencesStore.getState().onboardingDismissed).toBe(false);
  });

  it('migrates existing users to advanced studio with onboarding dismissed', async () => {
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ workspaceDensity: 'wide' }));
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().studioMode).toBe('advanced');
    expect(mod.useUiPreferencesStore.getState().onboardingDismissed).toBe(true);
  });

  it('treats a first run with prior Tono data as an existing user', async () => {
    localStorage.clear();
    localStorage.setItem('deck.theme.v2', '{}');
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().studioMode).toBe('advanced');
    expect(mod.useUiPreferencesStore.getState().onboardingDismissed).toBe(true);
    localStorage.clear();
  });

  it('defaults trackNotifications to false and persists it', async () => {
    expect(useUiPreferencesStore.getState().trackNotifications).toBe(false);
    useUiPreferencesStore.getState().setTrackNotifications(true);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).trackNotifications).toBe(true);
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ trackNotifications: 'yes' }));
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().trackNotifications).toBe(false);
  });

  it('defaults localRadio to false and persists it', async () => {
    expect(useUiPreferencesStore.getState().localRadio).toBe(false);
    useUiPreferencesStore.getState().setLocalRadio(true);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).localRadio).toBe(true);
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ localRadio: 'yes' }));
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().localRadio).toBe(false);
  });

  it('persists studio mode and onboarding dismissal', () => {
    useUiPreferencesStore.getState().setStudioMode('advanced');
    useUiPreferencesStore.getState().dismissOnboarding();
    const saved = JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!);
    expect(saved.studioMode).toBe('advanced');
    expect(saved.onboardingDismissed).toBe(true);
  });
});

describe('uiPreferencesStore playlist order', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('persists movePlaylist and clears it with resetPlaylistOrder', () => {
    const s = useUiPreferencesStore.getState();
    s.movePlaylist('local', 'c', 0, ['a', 'b', 'c']);
    expect(useUiPreferencesStore.getState().playlistOrder.local).toEqual(['c', 'a', 'b']);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).playlistOrder.local).toEqual(['c', 'a', 'b']);
    useUiPreferencesStore.getState().resetPlaylistOrder('local');
    expect(useUiPreferencesStore.getState().playlistOrder.local).toBeUndefined();
  });

  it('drops invalid saved order data on load', async () => {
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ playlistOrder: { local: ['a', 3, null, 'a', 'b'], spotify: 'nope', other: ['x'] } }));
    vi.resetModules();
    const { useUiPreferencesStore: fresh } = await import('./uiPreferencesStore');
    expect(fresh.getState().playlistOrder).toEqual({ local: ['a', 'b'] });
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ playlistOrder: 'bad' }));
    vi.resetModules();
    const again = await import('./uiPreferencesStore');
    expect(again.useUiPreferencesStore.getState().playlistOrder).toEqual({});
  });
});
