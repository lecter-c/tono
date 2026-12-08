import { beforeEach, describe, expect, it } from 'vitest';
import { applyLayoutPreset, LAYOUT_PRESETS, matchLayoutPreset } from './layoutPresets';
import { useThemeStore } from '../store/themeStore';
import { PLAYLIST_LAYOUT_OPTIONS, useUiPreferencesStore } from '../store/uiPreferencesStore';

describe('layoutPresets', () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('has the five expected presets with valid field values', () => {
    expect(LAYOUT_PRESETS.map((p) => p.id)).toEqual(['classic', 'library', 'focus', 'stage', 'minimal']);
    const modes = PLAYLIST_LAYOUT_OPTIONS.map((o) => o.value);
    for (const p of LAYOUT_PRESETS) {
      if (p.layout.sidebarPosition) expect(['left', 'right', 'hidden']).toContain(p.layout.sidebarPosition);
      if (p.layout.listDockPosition) expect(['top', 'left', 'right', 'bottom']).toContain(p.layout.listDockPosition);
      if (p.ui.playlistBarMode) expect(modes).toContain(p.ui.playlistBarMode);
      if (p.ui.workspaceDensity) expect(['balanced', 'wide']).toContain(p.ui.workspaceDensity);
      const layoutKeys = Object.keys(useThemeStore.getState().theme.layout);
      for (const k of Object.keys(p.layout)) expect(layoutKeys).toContain(k);
    }
  });

  it('applies each preset and matches it back', () => {
    for (const p of LAYOUT_PRESETS) {
      applyLayoutPreset(p.id);
      const layout = useThemeStore.getState().theme.layout;
      const { workspaceDensity, playlistBarMode } = useUiPreferencesStore.getState();
      expect(matchLayoutPreset(layout, { workspaceDensity, playlistBarMode })).toBe(p.id);
    }
  });

  it('returns null for a layout that matches no preset', () => {
    applyLayoutPreset('classic');
    useThemeStore.getState().setLayout({ sidebarPosition: 'right' });
    const layout = useThemeStore.getState().theme.layout;
    const { workspaceDensity, playlistBarMode } = useUiPreferencesStore.getState();
    expect(matchLayoutPreset(layout, { workspaceDensity, playlistBarMode })).toBeNull();
  });

  it('library preset sets wide density and compact shelf', () => {
    applyLayoutPreset('library');
    expect(useUiPreferencesStore.getState().workspaceDensity).toBe('wide');
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('compact');
    expect(useThemeStore.getState().theme.layout.listDockPosition).toBe('left');
  });
});
