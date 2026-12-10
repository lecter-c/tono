import { describe, expect, it } from 'vitest';
import { PAPER_BG_MODES } from '../lib/backgroundModes';
import { FONT_PAIRS } from '../lib/designSystem';
import { normalizeThemeConfig } from '../lib/theme-css';
import { COMIC_PRESET_COPY } from './comicPresetCopy';
import { PRINT_HEXES, snapToPrintColor, toComicPreset } from './comicPresetConvert';
import { BUILT_IN_PRESETS, COMIC_CONVERTED_PRESETS, COMIC_CONVERTED_PRESET_IDS, ZINE_PRESET_IDS } from './presets';
import { isLightTheme } from './themeCatalogMeta';
import type { ThemePreset } from '../types/theme';

/** Dönüşümden önceki 35 hazır tema kimliği (favoriler / son kullanılanlar / otomatik tema bunlara bağlı). */
const OLD_IDS = [
  'tono-graphite', 'tono-oled', 'tono-paper', 'tono-contrast', 'tono-amber',
  'hyprland-void', 'hyprland-glass', 'catppuccin-mocha', 'phosphor-mono', 'tokyo-night-grid',
  'alabaster-clean', 'cyber-neon', 'minimal-brutalist', 'abyssal-water', 'velvet-smoke',
  'nimbus-cloud', 'sumi-ink', 'yuzu-jelly', 'braun-studio', 'brass-monolith',
  'chrome-mirage', 'nordic-carbon', 'rose-arcade', 'petrol-copper', 'porcelain-signal',
  'graphite-pearl', 'opal-nocturne', 'glacial-prism', 'champagne-haze', 'matcha-mist',
  'lotus-milk', 'deep-reef', 'ultraviolet-ink', 'solar-clay', 'binary-lime',
];

describe('toComicPreset', () => {
  it('35 eski kimliğin hepsi korunur; galeride toplam 40 hazır tema vardır', () => {
    expect(COMIC_CONVERTED_PRESET_IDS).toEqual(OLD_IDS);
    expect(BUILT_IN_PRESETS).toHaveLength(40);
    expect(new Set(BUILT_IN_PRESETS.map((p) => p.id)).size).toBe(40);
    expect(Object.keys(COMIC_PRESET_COPY).sort()).toEqual([...OLD_IDS].sort());
    expect(new Set(BUILT_IN_PRESETS.map((p) => p.name)).size).toBe(40);
  });

  it('her kaynak için parıltı kapalı, çizgi roman yazı ikilisi, köşe 4 ve baskı paleti vurgusu', () => {
    for (const p of COMIC_CONVERTED_PRESETS) {
      const t = p.theme;
      expect(t.glow.enabled, p.id).toBe(false);
      expect(t.glow.emissive3D, p.id).toBe(0);
      expect(t.design.glow, p.id).toBe('none');
      expect(t.design.fontPair, p.id).toBe('comic');
      expect(t.typography.fontFamily, p.id).toBe(FONT_PAIRS.comic.body);
      expect(t.layout.radius, p.id).toBe(4);
      expect(PRINT_HEXES, p.id).toContain(t.colors.accent);
      expect(PRINT_HEXES, p.id).toContain(t.colors.accentSecondary);
      expect(t.colors.accentSecondary, p.id).not.toBe(t.colors.accent);
      expect(PAPER_BG_MODES, p.id).toContain(t.surface.backgroundMode);
      expect(t.surface.panelBlur, p.id).toBe(0);
      expect(['hardware', 'editorial', 'tactical', 'spatial'], p.id).toContain(t.layout.shellDesign);
      expect(p.builtIn).toBe(true);
      expect(p.tagline.length, p.id).toBeGreaterThan(8);
    }
  });

  it('açık kaynak kâğıt, koyu kaynak gece tonuna; kabuklar çeşitlidir', () => {
    const find = (id: string) => COMIC_CONVERTED_PRESETS.find((p) => p.id === id)!;
    expect(find('alabaster-clean').tone).toBe('paper');
    expect(isLightTheme(find('alabaster-clean').theme)).toBe(true);
    expect(find('hyprland-void').tone).toBe('night');
    expect(isLightTheme(find('hyprland-void').theme)).toBe(false);
    expect(find('hyprland-void').theme.colors.text).toBe('#F3E9D2');
    for (const p of COMIC_CONVERTED_PRESETS) {
      expect(isLightTheme(p.theme), p.id).toBe(p.tone === 'paper');
    }
    const shells = new Set(COMIC_CONVERTED_PRESETS.map((p) => p.theme.layout.shellDesign));
    expect(shells.size).toBe(4);
  });

  it('adlar tanınır kalır', () => {
    expect(BUILT_IN_PRESETS.find((p) => p.id === 'catppuccin-mocha')!.name).toBe('Mocha Fanzin');
    expect(BUILT_IN_PRESETS.find((p) => p.id === 'petrol-copper')!.name).toContain('Petrol Copper');
  });

  it('saf fonksiyondur: kaynağı değiştirmez, seçenekleri uygular', () => {
    const source = BUILT_IN_PRESETS.find((p) => p.id === 'zine-gazete')!;
    const copy: ThemePreset = structuredClone(source);
    copy.theme.colors.bg = '#0a0a0a';
    copy.theme.colors.accent = '#a855f7';
    const before = structuredClone(copy);
    const out = toComicPreset(copy, { name: 'Deneme', tagline: 'Deneme açıklaması.', shell: 'spatial' });
    expect(copy).toEqual(before);
    expect(out.name).toBe('Deneme');
    expect(out.theme.layout.shellDesign).toBe('spatial');
    expect(out.tone).toBe('night');
    expect(out.theme.colors.accent).toBe('#DE4479');
  });

  it('snapToPrintColor: renkli girdi en yakın baskı rengine, renksiz girdi nötr renge gider', () => {
    expect(snapToPrintColor('#ff0000')).toBe('red');
    expect(snapToPrintColor('#facc15')).toBe('yellow');
    expect(snapToPrintColor('#38bdf8')).toBe('cyan');
    expect(snapToPrintColor('#22c55e')).toBe('green');
    expect(snapToPrintColor('#e2e8f0', { neutral: 'yellow' })).toBe('yellow');
    expect(snapToPrintColor('#ff0000', { exclude: 'red' })).not.toBe('red');
    expect(snapToPrintColor('banana')).toBe('red');
  });

  it('40 hazır tema (5 zine + 35 çevrilmiş) normalizeThemeConfig ten değişmeden geçer', () => {
    expect(ZINE_PRESET_IDS).toHaveLength(5);
    for (const p of BUILT_IN_PRESETS) {
      expect(normalizeThemeConfig(structuredClone(p.theme)), p.id).toEqual(p.theme);
    }
  });
});
