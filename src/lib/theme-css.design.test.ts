import { describe, it, expect } from 'vitest';
import { DEFAULT_THEME } from '../data/presets';
import { applyThemeToDocument, normalizeThemeConfig, parseThemeJson } from './theme-css';

function legacyJson(): Record<string, unknown> {
  const clone = structuredClone(DEFAULT_THEME) as unknown as Record<string, unknown>;
  delete clone.design;
  return clone;
}

describe('theme-css design alanı', () => {
  it('design alanı olmayan eski tema JSON u normalize edilince design dolu gelir', () => {
    const parsed = parseThemeJson(JSON.stringify(legacyJson()));
    expect(parsed).not.toBeNull();
    expect(parsed!.design).toEqual(DEFAULT_THEME.design);
  });

  it('geçersiz design alanları düzeltilir', () => {
    const raw = legacyJson();
    raw.design = { tone: 'pembe', accent: 'kırmızı', material: 5, corners: 'round', density: null, glow: 'neon', fontPair: 'bogus' };
    const t = normalizeThemeConfig(raw)!;
    expect(t.design.tone).toBe(DEFAULT_THEME.design.tone);
    expect(t.design.accent).toBe(DEFAULT_THEME.design.accent);
    expect(t.design.material).toBe(DEFAULT_THEME.design.material);
    expect(t.design.density).toBe(DEFAULT_THEME.design.density);
    expect(t.design.fontPair).toBe(DEFAULT_THEME.design.fontPair);
    expect(t.design.corners).toBe('round');
    expect(t.design.glow).toBe('neon');
  });

  it('geçerli design alanı korunur', () => {
    const raw = legacyJson();
    raw.design = { tone: 'light', accent: '#D9480F', material: 'glass', corners: 'sharp', density: 'compact', glow: 'none', fontPair: 'terminal' };
    expect(normalizeThemeConfig(raw)!.design).toEqual({
      tone: 'light', accent: '#d9480f', material: 'glass', corners: 'sharp', density: 'compact', glow: 'none', fontPair: 'terminal',
    });
  });

  it('eski physical malzemesi ve controls3D bölümü sessizce flat e çevrilir', () => {
    const raw = legacyJson();
    raw.controls3D = { playerStyle: 'jelly', shape: 'rocker', material: 'neon' };
    raw.design = { tone: 'dark', accent: '#d9480f', material: 'physical', corners: 'soft', density: 'normal', glow: 'none', fontPair: 'comic' };
    const t = normalizeThemeConfig(raw)!;
    expect(t.design.material).toBe('flat');
    expect('controls3D' in t).toBe(false);
  });

  it('applyThemeToDocument data-* ve --radius-* değerlerini yazar', () => {
    const el = document.createElement('div');
    const theme = structuredClone(DEFAULT_THEME);
    theme.design = { ...theme.design, material: 'glass', density: 'compact', corners: 'soft', tone: 'oled', fontPair: 'editorial' };
    theme.layout.radius = 10;
    applyThemeToDocument(theme, el);
    expect(el.dataset.material).toBe('glass');
    expect(el.dataset.density).toBe('compact');
    expect(el.dataset.corners).toBe('soft');
    expect(el.dataset.tone).toBe('oled');
    expect(el.style.getPropertyValue('--radius-sm')).toBe('5px');
    expect(el.style.getPropertyValue('--radius-md')).toBe('10px');
    expect(el.style.getPropertyValue('--radius-lg')).toBe('15px');
    expect(el.style.getPropertyValue('--font-display')).toContain('Syne');
    expect(el.style.getPropertyValue('--font-body')).toContain('Inter');
    expect(el.style.getPropertyValue('--font-mono')).toContain('IBM Plex Mono');
    expect(el.style.getPropertyValue('--font-family')).toContain(theme.typography.fontFamily);
  });
});
