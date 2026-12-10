import { describe, it, expect, beforeEach } from 'vitest';
import { DEFAULT_THEME } from '../data/presets';
import { useThemeStore } from './themeStore';

describe('themeStore setDesign', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('alt alanları yazar, undo ile geri alınır', () => {
    useThemeStore.getState().setDesign({ corners: 'sharp', density: 'compact' });
    const t = useThemeStore.getState().theme;
    expect(t.design.corners).toBe('sharp');
    expect(t.layout.radius).toBe(2);
    expect(t.layout.rowHeight).toBe(34);
    expect(useThemeStore.getState().activePresetId).toBeNull();

    useThemeStore.getState().undoTheme();
    const back = useThemeStore.getState().theme;
    expect(back.design).toEqual(DEFAULT_THEME.design);
    expect(back.layout.radius).toBe(DEFAULT_THEME.layout.radius);
    expect(back.layout.rowHeight).toBe(DEFAULT_THEME.layout.rowHeight);
  });

  it('localStorage a kalıcı yazar', () => {
    useThemeStore.getState().setDesign({ tone: 'light', accent: '#d9480f' });
    const saved = JSON.parse(localStorage.getItem('deck.theme.v2')!) as { theme: typeof DEFAULT_THEME };
    expect(saved.theme.design.tone).toBe('light');
    expect(saved.theme.design.accent).toBe('#d9480f');
    expect(saved.theme.colors.bg).toBe(useThemeStore.getState().theme.colors.bg);
  });

  it('elle ince ayar design alanını değiştirmez', () => {
    useThemeStore.getState().setDesign({ corners: 'soft' });
    useThemeStore.getState().setLayout({ radius: 14 });
    useThemeStore.getState().setColor('bg', '#111111');
    const t = useThemeStore.getState().theme;
    expect(t.design.corners).toBe('soft');
    expect(t.layout.radius).toBe(14);
  });

  it('applyPreset design ı taşır', () => {
    useThemeStore.getState().applyPreset('tono-paper');
    const t = useThemeStore.getState().theme;
    expect(t.design.tone).toBe('light');
    expect(t.design.fontPair).toBe('editorial');
    expect(useThemeStore.getState().activePresetId).toBe('tono-paper');
  });
});
