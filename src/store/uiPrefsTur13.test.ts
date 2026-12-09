import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_PREFS_STORAGE_KEY, useUiPreferencesStore } from './uiPreferencesStore';

describe('uiPreferencesStore tur 13', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('drops invalid playlist badges on load', async () => {
    localStorage.setItem(
      UI_PREFS_STORAGE_KEY,
      JSON.stringify({
        playlistBadges: {
          ok: { glyph: 'disc', accent: '#AABBCC' },
          okNoAccent: { glyph: 'none' },
          badGlyph: { glyph: 'skull' },
          badAccent: { glyph: 'disc', accent: 'red' },
          notObject: 'disc',
          nul: null,
          proto: { glyph: 'toString' },
        },
      })
    );
    vi.resetModules();
    const mod = await import('./uiPreferencesStore');
    expect(mod.useUiPreferencesStore.getState().playlistBadges).toEqual({
      ok: { glyph: 'disc', accent: '#AABBCC' },
      okNoAccent: { glyph: 'none' },
    });
  });

  it('rejects invalid badge in setPlaylistBadge', () => {
    const s = useUiPreferencesStore.getState();
    s.setPlaylistBadge('p1', { glyph: 'spark', accent: '#112233' });
    s.setPlaylistBadge('p2', { glyph: 'spark', accent: 'javascript:1' });
    s.setPlaylistBadge('p3', { glyph: 'nope' as never });
    expect(useUiPreferencesStore.getState().playlistBadges).toEqual({
      p1: { glyph: 'spark', accent: '#112233' },
    });
  });

  it('reloads from storage event without writing back', () => {
    const setSpy = vi.spyOn(Storage.prototype, 'setItem');
    const next = JSON.stringify({ pinnedPlaylistIds: ['x'], onboardingDismissed: true });
    localStorage.setItem(UI_PREFS_STORAGE_KEY, next);
    setSpy.mockClear();
    window.dispatchEvent(new StorageEvent('storage', { key: UI_PREFS_STORAGE_KEY, newValue: next }));
    const st = useUiPreferencesStore.getState();
    expect(st.pinnedPlaylistIds).toEqual(['x']);
    expect(st.onboardingDismissed).toBe(true);
    expect(setSpy).not.toHaveBeenCalled();
    setSpy.mockRestore();
  });

  it('ignores storage events for other keys or null newValue', () => {
    useUiPreferencesStore.setState({ pinnedPlaylistIds: ['keep'] });
    localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify({ pinnedPlaylistIds: ['other'] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '{}' }));
    window.dispatchEvent(new StorageEvent('storage', { key: UI_PREFS_STORAGE_KEY, newValue: null }));
    expect(useUiPreferencesStore.getState().pinnedPlaylistIds).toEqual(['keep']);
  });
});
