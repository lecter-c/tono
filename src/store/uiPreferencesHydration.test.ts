import { afterEach, describe, expect, it, vi } from 'vitest';

const key = 'tono.ui.prefs.v1';
afterEach(() => { localStorage.clear(); vi.resetModules(); });
describe('UI preference compatibility', () => {
  it('loads older saved preferences with new quality defaults', async () => {
    localStorage.setItem(key, JSON.stringify({ playlistBarMode: 'compact', pinnedPlaylistIds: ['keep-me'] }));
    vi.resetModules();
    const { useUiPreferencesStore } = await import('./uiPreferencesStore');
    expect(useUiPreferencesStore.getState().renderQuality).toBe('auto');
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('compact');
    expect(useUiPreferencesStore.getState().pinnedPlaylistIds).toEqual(['keep-me']);
  });
  it('restores new layouts and falls back safely from unknown values', async () => {
    for (const [mode, quality, expectedMode, expectedQuality] of [
      ['ring', 'sharp', 'ring', 'sharp'], ['leftFlow', 'performance', 'leftFlow', 'performance'],
      ['rightFlow', 'auto', 'rightFlow', 'auto'], ['unknown', 'bad', 'showcase', 'auto'],
    ]) {
      localStorage.setItem(key, JSON.stringify({ playlistBarMode: mode, renderQuality: quality }));
      vi.resetModules();
      const { useUiPreferencesStore } = await import('./uiPreferencesStore');
      expect(useUiPreferencesStore.getState().playlistBarMode).toBe(expectedMode);
      expect(useUiPreferencesStore.getState().renderQuality).toBe(expectedQuality);
    }
  });
});
