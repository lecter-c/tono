import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME } from '../data/presets';
import { LEGACY_BG_TO_PAPER, PAPER_BG_MODES, resolveBackgroundMode } from './backgroundModes';
import { applyThemeToDocument, normalizeThemeConfig } from './theme-css';

const OLD_MODES = [
  'silkShader', 'plasmaShader', 'iridescentSea', 'prismaticBurst', 'voronoiCells', 'topoFlow', 'volumetricFog',
  'moireField', 'eclipseCorona', 'spiralInk', 'sandRipples', 'grainGradient', 'threads', 'magnetGrid',
  'constellation', 'fluidTrail', 'orbs3d', 'wave3d', 'particles3d', 'aurora', 'dots', 'grid', 'scanlines',
] as const;

function raw(mutate: (t: Record<string, any>) => void): unknown {
  const t = structuredClone(DEFAULT_THEME) as unknown as Record<string, any>;
  mutate(t);
  return t;
}

describe('arka plan göçü', () => {
  it('her eski mod geçerli bir kâğıt moduna çevrilir', () => {
    expect(Object.keys(LEGACY_BG_TO_PAPER).sort()).toEqual([...OLD_MODES].sort());
    for (const mode of OLD_MODES) {
      const paper = resolveBackgroundMode(mode);
      expect(paper, mode).not.toBeNull();
      expect(PAPER_BG_MODES).toContain(paper);
    }
  });

  it('plandaki eşleşmeler', () => {
    const expected: Record<string, string> = {
      silkShader: 'halftoneDrift', aurora: 'halftoneDrift', orbs3d: 'halftoneDrift', dots: 'newsprint',
      grid: 'newsprint', scanlines: 'newsprint', sandRipples: 'kraft', grainGradient: 'kraft',
      spiralInk: 'inkSplatter', particles3d: 'confetti', constellation: 'confetti', threads: 'speedLines',
      fluidTrail: 'speedLines', wave3d: 'tornLayers', topoFlow: 'tornLayers',
    };
    for (const [from, to] of Object.entries(expected)) expect(resolveBackgroundMode(from)).toBe(to);
  });

  it.each(OLD_MODES)('normalizeThemeConfig eski %s modunu kâğıda çevirir', (mode) => {
    const t = normalizeThemeConfig(raw((x) => { x.surface.backgroundMode = mode; }))!;
    expect(PAPER_BG_MODES).toContain(t.surface.backgroundMode);
    expect(t.surface.backgroundMode).toBe(LEGACY_BG_TO_PAPER[mode]);
  });

  it('yeni modlar ve bilinmeyen değer', () => {
    for (const mode of PAPER_BG_MODES) {
      expect(normalizeThemeConfig(raw((x) => { x.surface.backgroundMode = mode; }))!.surface.backgroundMode).toBe(mode);
    }
    const t = normalizeThemeConfig(raw((x) => { x.surface.backgroundMode = 'banana'; }))!;
    expect(PAPER_BG_MODES).toContain(t.surface.backgroundMode);
  });

  it("eski 'spatial' kabuk geçerli kalır (Kolaj) ve eski yedek JSON'u çökmeden yüklenir", () => {
    const t = normalizeThemeConfig(
      raw((x) => {
        x.layout.shellDesign = 'spatial';
        x.surface.backgroundMode = 'silkShader';
        x.controls3D = { playerStyle: 'jelly' };
        x.design = { ...x.design, material: 'physical' };
      }),
    )!;
    expect(t.layout.shellDesign).toBe('spatial');
    expect(t.surface.backgroundMode).toBe('halftoneDrift');
    expect(t.design.material).toBe('flat');
  });
});

describe('ölü kontroller bağlandı', () => {
  it('borderWidth --ink-w token larını sürer (1 = 2/3/4px)', () => {
    const el = document.createElement('div');
    const theme = structuredClone(DEFAULT_THEME);
    theme.layout.borderWidth = 1;
    applyThemeToDocument(theme, el);
    expect([el.style.getPropertyValue('--ink-w-thin'), el.style.getPropertyValue('--ink-w'), el.style.getPropertyValue('--ink-w-bold')]).toEqual(['2px', '3px', '4px']);
    theme.layout.borderWidth = 3;
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--ink-w')).toBe('5px');
    theme.layout.borderWidth = 0;
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--ink-w')).toBe('2px');
  });

  it("köşeler data-corners ile yazılır ('cut' dahil)", () => {
    const el = document.createElement('div');
    const theme = structuredClone(DEFAULT_THEME);
    theme.design = { ...theme.design, corners: 'cut' };
    applyThemeToDocument(theme, el);
    expect(el.dataset.corners).toBe('cut');
  });

  it('yazı çifti çizgi roman değilse --font-comic başlık fontunu izler; comic ise Bangers kalır', () => {
    const el = document.createElement('div');
    const theme = structuredClone(DEFAULT_THEME);
    theme.design = { ...theme.design, fontPair: 'editorial' };
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--font-comic')).toContain('Syne');
    theme.design = { ...theme.design, fontPair: 'comic' };
    applyThemeToDocument(theme, el);
    expect(el.style.getPropertyValue('--font-comic')).toBe('');
  });
});
