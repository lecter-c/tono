import { describe, it, expect } from 'vitest';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import {
  FONT_PAIRS,
  applyDesign,
  contrastRatio,
  deriveColors,
  hexToOklch,
  inferDesign,
  oklchToHex,
} from './designSystem';
import type { DesignTone, ThemeConfig } from '../types/theme';

const ACCENTS: Record<string, string> = {
  kirmizi: '#ef4444',
  turuncu: '#f97316',
  sari: '#facc15',
  yesil: '#22c55e',
  camgobegi: '#06b6d4',
  mavi: '#3b82f6',
  mor: '#a855f7',
  pembe: '#ec4899',
  cokKoyu: '#0a0a14',
  cokAcik: '#fafaf5',
  saftMavi: '#0000ff',
};
const TONES: DesignTone[] = ['dark', 'oled', 'light'];

function rgb(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

describe('designSystem OKLCH', () => {
  it('hex -> OKLCH -> hex gidiş-dönüşü en fazla 1 birim sapar', () => {
    const samples = ['#000000', '#ffffff', '#38bdf8', '#ef4444', '#22c55e', '#8ab4f8', '#123456', '#fafaf5', '#0a0a14', '#d9480f'];
    for (const hex of samples) {
      const { L, C, h } = hexToOklch(hex);
      const back = oklchToHex(L, C, h);
      const a = rgb(hex);
      const b = rgb(back);
      for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(1);
    }
  });
});

describe('deriveColors kontrast garantileri', () => {
  for (const tone of TONES) {
    for (const [name, accent] of Object.entries(ACCENTS)) {
      it(`${tone} / ${name}`, () => {
        const c = deriveColors(accent, tone);
        expect(contrastRatio(c.text, c.bg)).toBeGreaterThanOrEqual(7);
        expect(contrastRatio(c.muted, c.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.accent, c.bg)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(c.accentSecondary, c.bg)).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it('oled arka planı saf siyaha yakındır, açık ton açık zemindir', () => {
    expect(deriveColors('#38bdf8', 'oled').bg).toBe('#000000');
    expect(hexToOklch(deriveColors('#38bdf8', 'light').bg).L).toBeGreaterThan(0.9);
    expect(hexToOklch(deriveColors('#38bdf8', 'dark').bg).L).toBeCloseTo(0.16, 1);
  });

  it('Gece/OLED tonunda çizgi (border) arka plana göre >= 4.5:1 krem mürekkeptir', () => {
    for (const tone of ['dark', 'oled'] as const) {
      for (const accent of Object.values(ACCENTS)) {
        const c = deriveColors(accent, tone);
        expect(contrastRatio(c.border, c.bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.border, c.surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('yeterli kontrastlı vurguyu değiştirmez', () => {
    expect(deriveColors('#38bdf8', 'dark').accent).toBe('#38bdf8');
  });
});

describe('applyDesign', () => {
  const base = DEFAULT_THEME;

  it('tone/accent yalnızca colors ve glow.color yazar', () => {
    const t = applyDesign(base, { tone: 'light', accent: '#d9480f' });
    expect(t.colors).toEqual(deriveColors('#d9480f', 'light'));
    expect(t.glow.color).toBe('#d9480f');
    expect(t.layout).toEqual(base.layout);
    expect(t.surface).toEqual(base.surface);
    expect(t.typography).toEqual(base.typography);
    expect(t.design.tone).toBe('light');
    expect(t.design.accent).toBe('#d9480f');
  });

  it('corners yalnızca layout.radius yazar', () => {
    for (const [corners, radius] of [['sharp', 2], ['cut', 10], ['soft', 10], ['round', 18]] as const) {
      const t = applyDesign(base, { corners });
      expect(t.layout.radius).toBe(radius);
      expect(t.layout).toEqual({ ...base.layout, radius });
      expect(t.colors).toEqual(base.colors);
      expect(t.surface).toEqual(base.surface);
    }
  });

  it('density rowHeight ve gap yazar', () => {
    for (const [density, rowHeight, gap] of [['compact', 34, 4], ['normal', 42, 8], ['comfortable', 52, 14]] as const) {
      const t = applyDesign(base, { density });
      expect(t.layout).toEqual({ ...base.layout, rowHeight, gap });
      expect(t.glow).toEqual(base.glow);
    }
  });

  it('glow ayarları', () => {
    expect(applyDesign(base, { glow: 'none' }).glow).toEqual({ ...base.glow, enabled: false });
    expect(applyDesign(base, { glow: 'subtle' }).glow).toEqual({ ...base.glow, enabled: true, intensity: 0.35, spread: 12 });
    expect(applyDesign(base, { glow: 'neon' }).glow).toEqual({ ...base.glow, enabled: true, intensity: 0.9, spread: 28 });
  });

  it('material yüzey alanlarını yazar', () => {
    const flat = applyDesign(base, { material: 'flat' });
    expect(flat.surface).toMatchObject({ panelOpacity: 0.96, panelBlur: 0, animatedBorder: false, uiButtonStyle: 'minimal', uiToggleStyle: 'minimal', uiInputStyle: 'recessed' });
    const glass = applyDesign(base, { material: 'glass' });
    expect(glass.surface).toMatchObject({ panelOpacity: 0.72, panelBlur: 16, uiButtonStyle: 'liquidGlass', uiToggleStyle: 'minimal', uiInputStyle: 'glowFocus' });
    expect(glass.surface.backgroundMode).toBe(base.surface.backgroundMode);
  });

  it('fontPair typography.fontFamily = body yazar', () => {
    const t = applyDesign(base, { fontPair: 'terminal' });
    expect(t.typography.fontFamily).toBe(FONT_PAIRS.terminal.body);
    expect(t.typography.fontScale).toBe(base.typography.fontScale);
    expect(t.design.fontPair).toBe('terminal');
  });

  it('boş patch tema alanlarını değiştirmez ve girdiyi mutasyona uğratmaz', () => {
    const snapshot = structuredClone(base);
    const t = applyDesign(base, {});
    expect(t.colors).toEqual(base.colors);
    expect(t.layout).toEqual(base.layout);
    expect(base).toEqual(snapshot);
  });
});

describe('inferDesign', () => {
  it('DEFAULT_THEME.design inferDesign sonucuyla aynıdır', () => {
    const { design, ...rest } = DEFAULT_THEME;
    expect(design).toEqual(inferDesign(rest));
  });

  it('en az 3 hazır (eski) tema için geçerli ayar döner ve applyDesign tutarlıdır', () => {
    const legacy = ['hyprland-void', 'catppuccin-mocha', 'petrol-copper', 'opal-nocturne']
      .map((id) => BUILT_IN_PRESETS.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    expect(legacy.length).toBeGreaterThanOrEqual(3);
    for (const preset of legacy) {
      const { design: _d, ...rest } = preset.theme;
      void _d;
      const d = inferDesign(rest);
      expect(['dark', 'oled', 'light']).toContain(d.tone);
      expect(['flat', 'glass']).toContain(d.material);
      expect(['sharp', 'soft', 'round']).toContain(d.corners);
      expect(['compact', 'normal', 'comfortable']).toContain(d.density);
      expect(['none', 'subtle', 'neon']).toContain(d.glow);
      expect(Object.keys(FONT_PAIRS)).toContain(d.fontPair);
      expect(d.accent).toMatch(/^#[0-9a-f]{6}$/);

      const t: ThemeConfig = applyDesign({ ...rest, design: d }, d);
      expect(t.typography.fontFamily).toBe(FONT_PAIRS[d.fontPair].body);
      expect(t.layout.radius).toBe({ sharp: 2, cut: 10, soft: 10, round: 18 }[d.corners]);
      expect(t.layout.rowHeight).toBe({ compact: 34, normal: 42, comfortable: 52 }[d.density]);
    }
  });

  it('Tono temaları çizgi roman diline çevrilmiş olarak kimliklerini korur', () => {
    const ids = ['tono-graphite', 'tono-oled', 'tono-paper', 'tono-contrast', 'tono-amber'];
    // Çizgi roman (zine) temaları listenin başındadır; Tono temaları hemen ardından gelir.
    expect(BUILT_IN_PRESETS.slice(0, 5).map((p) => p.id)).toEqual([
      'zine-gazete',
      'zine-sari',
      'zine-mavi',
      'zine-pembe',
      'zine-gece',
    ]);
    expect(BUILT_IN_PRESETS.slice(5, 10).map((p) => p.id)).toEqual(ids);
    const paper = BUILT_IN_PRESETS.find((p) => p.id === 'tono-paper')!;
    expect(paper.theme.design).toMatchObject({ tone: 'light', fontPair: 'editorial', corners: 'sharp' });
    for (const p of BUILT_IN_PRESETS.slice(5, 10)) {
      expect(contrastRatio(p.theme.colors.text, p.theme.colors.bg)).toBeGreaterThanOrEqual(7);
      expect(['paper', 'kraft', 'newsprint', 'halftoneDrift', 'tornLayers', 'inkSplatter', 'speedLines', 'confetti', 'solid']).toContain(
        p.theme.surface.backgroundMode
      );
    }
  });

  it('yazı ikilisi eşlemesi ve Tono temalarının fontları', () => {
    const { design: _d, ...rest } = DEFAULT_THEME;
    void _d;
    const withFont = (f: string) => inferDesign({ ...rest, typography: { ...rest.typography, fontFamily: f } }).fontPair;
    expect(withFont('Space Grotesk')).toBe('grotesk');
    expect(withFont('Outfit')).toBe('humanist');
    expect(withFont('Syne')).toBe('editorial');
    expect(withFont('JetBrains Mono')).toBe('terminal');
    expect(withFont('Inter')).toBe('editorial');
    expect(withFont('IBM Plex Mono')).toBe('terminal');
    expect(withFont('Comic Sans')).toBe('grotesk');
    expect(withFont('Archivo Variable')).toBe('comic');
    expect(DEFAULT_THEME.typography.fontFamily).toBe('Archivo Variable');
    const font = (id: string) => BUILT_IN_PRESETS.find((p) => p.id === id)!.theme.typography.fontFamily;
    // Baskı ailesine göre: Kâğıt Fanzin (GAZETE) editoryal yazı ikilisi taşır, diğer Tono temaları çizgi roman.
    for (const id of ['tono-graphite', 'tono-oled', 'tono-contrast', 'tono-amber']) {
      expect(font(id)).toBe('Archivo Variable');
    }
    expect(font('tono-paper')).toBe('Inter');
  });
});
