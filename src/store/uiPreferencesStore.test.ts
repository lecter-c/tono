import { describe, it, expect, beforeEach } from 'vitest';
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
});
