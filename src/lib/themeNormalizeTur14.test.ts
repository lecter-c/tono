import { describe, it, expect } from 'vitest';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import { HARDWARE_KITS } from '../components/studio/studioOptions';
import { applyDesign, DESIGN_CORNERS, DESIGN_DENSITIES, DESIGN_GLOWS, DESIGN_MATERIALS, DESIGN_TONES } from './designSystem';
import { LAYOUT_PRESETS } from './layoutPresets';
import { isValidColor, normalizeThemeConfig } from './theme-css';

function clone(): Record<string, any> {
  return structuredClone(DEFAULT_THEME) as unknown as Record<string, any>;
}

describe('normalizeThemeConfig doğrulama', () => {
  it('yerleşik preset lerin hepsi normalize den değişmeden geçer', () => {
    expect(BUILT_IN_PRESETS.length).toBeGreaterThan(0);
    for (const p of BUILT_IN_PRESETS) {
      expect(normalizeThemeConfig(structuredClone(p.theme)), p.id).toEqual(p.theme);
    }
  });

  it('banana rengi ve sıra dışı fontScale düzeltilir', () => {
    const raw = clone();
    raw.colors.bg = 'banana';
    raw.typography.fontScale = 0;
    const t = normalizeThemeConfig(raw)!;
    expect(t.colors.bg).toBe(DEFAULT_THEME.colors.bg);
    expect(t.typography.fontScale).toBe(0.85);
    raw.typography.fontScale = 50;
    expect(normalizeThemeConfig(raw)!.typography.fontScale).toBe(1.25);
  });

  it('sayılar slider aralığına sıkıştırılır', () => {
    const raw = clone();
    raw.glow.intensity = 99;
    raw.glow.spread = -5;
    raw.controls3D.pressDepth = 10;
    raw.controls3D.cameraAngle = 500;
    raw.controls3D.lightIntensity = 0;
    raw.controls3D.buttonScale = 9;
    raw.controls3D.buttonSpacing = -1;
    raw.layout = { gap: 999, rowHeight: 1 };
    raw.surface = { panelOpacity: 0, vignette: 5 };
    const t = normalizeThemeConfig(raw)!;
    expect(t.glow.intensity).toBe(1.5);
    expect(t.glow.spread).toBe(4);
    expect(t.controls3D.pressDepth).toBe(0.35);
    expect(t.controls3D.cameraAngle).toBe(42);
    expect(t.controls3D.lightIntensity).toBe(0.4);
    expect(t.controls3D.buttonScale).toBe(1.25);
    expect(t.controls3D.buttonSpacing).toBe(0.85);
    expect(t.layout.gap).toBe(20);
    expect(t.layout.rowHeight).toBe(34);
    expect(t.surface.panelOpacity).toBe(0.5);
    expect(t.surface.vignette).toBe(0.85);
  });

  it('enjeksiyon içeren renk varsayılana döner', () => {
    const raw = clone();
    raw.colors.accent = 'red; } body { display:none';
    raw.glow.color = 'url(https://x.test/a.png)';
    const t = normalizeThemeConfig(raw)!;
    expect(t.colors.accent).toBe(DEFAULT_THEME.colors.accent);
    expect(t.glow.color).toBe(DEFAULT_THEME.glow.color);
  });

  it('isValidColor yaygın biçimleri kabul eder, çöpü reddeder', () => {
    for (const ok of [
      '#fff', '#ffff', '#ffffff', '#ffffff80', 'rgb(1,2,3)', 'rgba(1 2 3 / 50%)', 'hsl(200 50% 50%)',
      'oklch(0.7 0.1 200)', 'color-mix(in srgb, red 50%, blue)', 'var(--accent)', 'transparent', 'currentColor', 'tomato',
    ]) {
      expect(isValidColor(ok), ok).toBe(true);
    }
    for (const bad of ['banana', '', '   ', '#12', '#gggggg', 'x'.repeat(201), 'red;', '{red}', 'url(a)', 42, null]) {
      expect(isValidColor(bad), String(bad)).toBe(false);
    }
  });

  it('uygulamanın ürettiği değerler (yerleşim şablonları, donanım kitleri, tasarım makroları) clamp tarafından değişmez', () => {
    for (const lp of LAYOUT_PRESETS) {
      const t = structuredClone(DEFAULT_THEME);
      t.layout = { ...t.layout, ...lp.layout };
      expect(normalizeThemeConfig(structuredClone(t)), lp.id).toEqual(t);
    }
    for (const kit of HARDWARE_KITS) {
      const t = structuredClone(DEFAULT_THEME);
      t.controls3D = { ...t.controls3D, ...kit.patch };
      expect(normalizeThemeConfig(structuredClone(t)), kit.id).toEqual(t);
    }
    for (const tone of DESIGN_TONES) {
      for (const corners of DESIGN_CORNERS) {
        for (const density of DESIGN_DENSITIES) {
          for (const glow of DESIGN_GLOWS) {
            for (const material of DESIGN_MATERIALS) {
              const t = applyDesign(structuredClone(DEFAULT_THEME), { tone, corners, density, glow, material });
              expect(normalizeThemeConfig(structuredClone(t))).toEqual(t);
            }
          }
        }
      }
    }
  });
});
