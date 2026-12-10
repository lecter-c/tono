import { describe, it, expect, beforeEach } from 'vitest';
import { applyThemeToDocument, isValidThemeConfig, parseThemeJson } from '../lib/theme-css';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import { useThemeStore } from './themeStore';

describe('themeStore & theme-css', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('provides 30 valid built-in presets with unique IDs and ', () => {
    expect(BUILT_IN_PRESETS.length).toBeGreaterThanOrEqual(30);
    expect(BUILT_IN_PRESETS.map((p) => p.name)).toContain('Hyprland Void Zine');
    expect(BUILT_IN_PRESETS.map((p) => p.name)).toContain('Petrol Copper Baskı');
    expect(BUILT_IN_PRESETS.map((p) => p.name)).toContain('Opal Nocturne Baskı');
    const ids = new Set(BUILT_IN_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(BUILT_IN_PRESETS.length);
    for (const preset of BUILT_IN_PRESETS) {
      expect(isValidThemeConfig(preset.theme)).toBe(true);
    }
  });

  it('tracks favorites, recent presets, and preserves user layout when preserveLayoutOnPreset is enabled', () => {
    useThemeStore.getState().setLayout({ listDockPosition: 'left', zenScale: 'panoramic' });
    useThemeStore.getState().setPreserveLayoutOnPreset(true);
    useThemeStore.getState().applyPreset('opal-nocturne');

    expect(useThemeStore.getState().theme.layout.listDockPosition).toBe('left');
    expect(useThemeStore.getState().theme.layout.zenScale).toBe('panoramic');
    expect(useThemeStore.getState().recentPresetIds[0]).toBe('opal-nocturne');

    useThemeStore.getState().toggleFavoritePreset('opal-nocturne');
    expect(useThemeStore.getState().favoritePresetIds).toContain('opal-nocturne');
    useThemeStore.getState().toggleFavoritePreset('opal-nocturne');
    expect(useThemeStore.getState().favoritePresetIds).not.toContain('opal-nocturne');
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

  it('saves, applies, and deletes custom presets ', () => {
    useThemeStore.getState().setLayout({ radius: 6 });
    expect(useThemeStore.getState().theme.layout.radius).toBe(6);
    const saved = useThemeStore.getState().saveCustomPreset('Gece');
    expect(useThemeStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(true);
    useThemeStore.getState().deleteCustomPreset(saved.id);
    expect(useThemeStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(false);
  });

  it('applies Hyprland layout, glass surface CSS vars, and live custom CSS', () => {
    const el = document.createElement('div');
    useThemeStore.getState().setLayout({
      gap: 14,
      radius: 16,
      sidebarPosition: 'right',
      floatingDock: true,
      shellDesign: 'tactical',
      listDockPosition: 'left',
    });
    useThemeStore.getState().setSurface({
      backgroundMode: 'aurora',
      panelBlur: 16,
      panelOpacity: 0.82,
      uiButtonStyle: 'neonBeam',
      uiToggleStyle: 'tactile3d',
      uiInputStyle: 'cyber',
    });
    useThemeStore.getState().setCustomCss('.deck-test { opacity: 0.9; }');

    const theme = useThemeStore.getState().theme;
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--deck-gap')).toBe('14px');
    expect(el.style.getPropertyValue('--deck-radius')).toBe('16px');
    expect(el.style.getPropertyValue('--panel-blur')).toBe('16px');
    expect(el.dataset.uiBtn).toBe('neonBeam');
    expect(el.dataset.uiToggle).toBe('tactile3d');
    expect(el.dataset.uiInput).toBe('cyber');
    expect(el.dataset.shell).toBe('tactical');
    expect(theme.layout.listDockPosition).toBe('left');
    expect(theme.layout.sidebarPosition).toBe('right');
    expect(document.getElementById('deck-custom-css')?.textContent).toContain('.deck-test');
  });

  it('syncs Muzik 2.0 visual tokens (accentSecondary, cursorGlint, filmGrain, vignette, GLSL shader modes)', () => {
    const el = document.createElement('div');
    useThemeStore.getState().setColor('accentSecondary', '#38bdf8');
    useThemeStore.getState().setSurface({
      backgroundMode: 'silkShader',
      cursorGlint: true,
      filmGrain: 0.06,
      vignette: 0.55,
    });
    const theme = useThemeStore.getState().theme;
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--color-accent-2')).toBe('#38bdf8');
    expect(el.style.getPropertyValue('--film-grain')).toBe('0.06');
    expect(el.style.getPropertyValue('--vignette-opacity')).toBe('0.55');
    expect(el.dataset.glint).toBe('on');
    expect(theme.surface.backgroundMode).toBe('silkShader');

    useThemeStore.getState().setSurface({ backgroundMode: 'plasmaShader', cursorGlint: false });
    applyThemeToDocument(useThemeStore.getState().theme, el);
    expect(el.dataset.glint).toBe('off');
    expect(useThemeStore.getState().theme.surface.backgroundMode).toBe('plasmaShader');
  });

  it('supports visual undo/redo and per-section reset without touching playback state', () => {
    const initialBg = useThemeStore.getState().theme.colors.bg;
    useThemeStore.getState().setColor('bg', '#112233');
    expect(useThemeStore.getState().theme.colors.bg).toBe('#112233');
    expect(useThemeStore.getState().pastThemes.length).toBeGreaterThanOrEqual(1);

    useThemeStore.getState().undoTheme();
    expect(useThemeStore.getState().theme.colors.bg).toBe(initialBg);

    useThemeStore.getState().redoTheme();
    expect(useThemeStore.getState().theme.colors.bg).toBe('#112233');

    useThemeStore.getState().resetThemeSection('colors');
    expect(useThemeStore.getState().theme.colors.bg).toBe(DEFAULT_THEME.colors.bg);
  });

  it('eski bir tema JSON ı (controls3D + physical malzeme) hatasız içe aktarılır', () => {
    const old = structuredClone(DEFAULT_THEME) as unknown as Record<string, any>;
    old.controls3D = { playerStyle: 'water', shape: 'rocker', material: 'chrome', tactileSound: false, tactileVolume: 0.6, bogus: 1 };
    old.design = { ...old.design, material: 'physical' };
    const res = useThemeStore.getState().importThemeJson(JSON.stringify(old));
    expect(res.ok).toBe(true);
    const t = useThemeStore.getState().theme as unknown as Record<string, any>;
    expect(t.design.material).toBe('flat');
    expect('controls3D' in t).toBe(false);
  });
});
