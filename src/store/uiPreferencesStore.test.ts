import { describe, it, expect, beforeEach } from 'vitest';
import { UI_PREFS_STORAGE_KEY, useUiPreferencesStore } from './uiPreferencesStore';

describe('uiPreferencesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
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
