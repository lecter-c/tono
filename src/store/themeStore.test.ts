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
