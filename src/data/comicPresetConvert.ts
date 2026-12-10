import { hexToOklch, inferDesign, isHexColor } from '../lib/designSystem';
import { resolveBackgroundMode } from '../lib/backgroundModes';
import type {
  ColorsConfig,
  PaperBackgroundMode,
  ShellDesign,
  ThemeConfig,
  ThemePreset,
  VisualizerStyle,
} from '../types/theme';
import { isLightTheme } from './themeCatalogMeta';

/** Baskı paleti: çizgi roman dilinin beş mürekkep rengi. */
export const PRINT_PALETTE = {
  red: '#E2402C',
  yellow: '#FFCC1A',
  cyan: '#1B98D5',
  magenta: '#DE4479',
  green: '#2E9E5B',
} as const;

export type PrintColorName = keyof typeof PRINT_PALETTE;
export const PRINT_COLOR_NAMES = Object.keys(PRINT_PALETTE) as PrintColorName[];
export const PRINT_HEXES: readonly string[] = Object.values(PRINT_PALETTE);

export type ComicTone = 'paper' | 'night';

export interface ComicPresetOptions {
  /** Dönüştürülmüş temanın görünen adı (varsayılan: kaynak adı). */
  name?: string;
  /** Türkçe, kısa, çizgi roman havasında açıklama. */
  tagline: string;
  /** Dönüştürülmüş temanın kabuğu (4 çizgi roman kabuğundan biri). */
  shell: ShellDesign;
}

/** `toComicPreset` çıktısı: ThemePreset + açıklama + ton. */
export interface ComicPreset extends ThemePreset {
  tagline: string;
  tone: ComicTone;
}

const INK = '#15120F';
const CREAM = '#F3E9D2';

/** Kâğıt tonları: vurgu rengine göre değişen kâğıt/karton paleti (zine temalarıyla aynı aile). */
const PAPER_TONES: Record<PrintColorName, { bg: string; surface: string; surfaceElevated: string }> = {
  red: { bg: '#F3E9D2', surface: '#FFFBF0', surfaceElevated: '#FFF4DA' },
  yellow: { bg: '#F6E7B0', surface: '#FFFBEA', surfaceElevated: '#FFF3C6' },
  cyan: { bg: '#CFE6F2', surface: '#F7FCFF', surfaceElevated: '#E4F2F9' },
  magenta: { bg: '#F7D6DF', surface: '#FFF8FA', surfaceElevated: '#FCE8EE' },
  green: { bg: '#D9EAD3', surface: '#FAFFF6', surfaceElevated: '#E8F4E2' },
};

/** Gece tonları: "Gece Baskısı" (zine-gece) değerlerinin vurgu rengine göre hafif tonlanmış hâli. */
const NIGHT_TONES: Record<PrintColorName, { bg: string; surface: string; surfaceElevated: string }> = {
  red: { bg: '#201A18', surface: '#2C2420', surfaceElevated: '#372E29' },
  yellow: { bg: '#1E1B18', surface: '#2A2621', surfaceElevated: '#34302A' },
  cyan: { bg: '#171D22', surface: '#222A30', surfaceElevated: '#2B353C' },
  magenta: { bg: '#211A1F', surface: '#2D2429', surfaceElevated: '#382D34' },
  green: { bg: '#171F1B', surface: '#222B26', surfaceElevated: '#2B362F' },
};

function oklabOf(hex: string): [number, number, number] {
  const { L, C, h } = hexToOklch(hex);
  const r = (h * Math.PI) / 180;
  return [L, C * Math.cos(r), C * Math.sin(r)];
}

function printDistance(hex: string, printName: PrintColorName): number {
  const [L1, a1, b1] = oklabOf(hex);
  const [L2, a2, b2] = oklabOf(PRINT_PALETTE[printName]);
  // Aydınlık tonu renk tonundan daha az önemli; kaynak vurgular çok farklı aydınlıktadır.
  return Math.hypot((L1 - L2) * 0.5, a1 - a2, b1 - b2);
}

/** Bir rengi en yakın baskı rengine yaklaştırır. Renksiz (gri/beyaz) girdilerde `neutral` döner. */
export function snapToPrintColor(
  hex: string,
  opts: { exclude?: PrintColorName; neutral?: PrintColorName } = {}
): PrintColorName {
  const neutral = opts.neutral ?? 'red';
  const candidates = PRINT_COLOR_NAMES.filter((n) => n !== opts.exclude);
  if (!isHexColor(hex)) return candidates.includes(neutral) ? neutral : candidates[0];
  if (hexToOklch(hex).C < 0.04) return candidates.includes(neutral) ? neutral : candidates[0];
  let best = candidates[0];
  let bestD = Infinity;
  for (const name of candidates) {
    const d = printDistance(hex, name);
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

const COMIC_VISUALIZERS: ReadonlySet<VisualizerStyle> = new Set<VisualizerStyle>(['bars', 'wave', 'halo', 'orbitRings', 'ditherOled']);

/**
 * Eski (neon/cam) bir hazır temayı çizgi roman diline çevirir. Saf fonksiyon: kaynağı değiştirmez.
 * - açık kaynak -> kâğıt tonu, koyu kaynak -> gece tonu
 * - vurgu en yakın baskı rengine, ikincil vurgu ayrı bir baskı rengine yaklaşır
 * - parıltı kapalı, çizgi roman yazı ikilisi, köşe 4, kâğıt arka plan modu
 */
export function toComicPreset(source: ThemePreset, opts: ComicPresetOptions): ComicPreset {
  const src = source.theme;
  const tone: ComicTone = isLightTheme(src) ? 'paper' : 'night';
  const accentName = snapToPrintColor(src.colors.accent, { neutral: tone === 'paper' ? 'red' : 'yellow' });
  const secondaryName = snapToPrintColor(src.colors.accentSecondary, {
    exclude: accentName,
    neutral: accentName === 'yellow' ? 'red' : 'yellow',
  });
  const accent = PRINT_PALETTE[accentName];
  const accentSecondary = PRINT_PALETTE[secondaryName];
  const base = tone === 'paper' ? PAPER_TONES[accentName] : NIGHT_TONES[accentName];

  // Tuş tabanı: sarı (baskı sarısı); vurgu zaten sarıysa ikincil renk.
  const buttonBase = accentName === 'yellow' ? accentSecondary : PRINT_PALETTE.yellow;

  const colors: ColorsConfig = {
    bg: base.bg,
    surface: base.surface,
    surfaceElevated: base.surfaceElevated,
    border: tone === 'paper' ? INK : CREAM,
    text: tone === 'paper' ? INK : CREAM,
    muted: tone === 'paper' ? '#5E5548' : '#B5AA97',
    accent,
    accentSecondary,
    buttonBase,
    buttonHousing: tone === 'paper' ? INK : CREAM,
    buttonGlyph: INK,
  };

  const mode: PaperBackgroundMode = resolveBackgroundMode(src.surface.backgroundMode) ?? 'paper';
  const intensity = mode === 'paper' ? 1 : Math.min(0.9, Math.max(0.5, src.surface.backgroundIntensity));

  const theme: Omit<ThemeConfig, 'design'> = {
    colors,
    glow: { enabled: false, color: accent, intensity: 0.3, spread: 12, emissive3D: 0 },
    typography: {
      fontFamily: 'Archivo Variable',
      fontScale: 1,
      headingWeight: 700,
      letterSpacing: 0,
      tabularNumbers: true,
    },
    layout: {
      ...src.layout,
      gap: 12,
      radius: 4,
      borderWidth: 3,
      rowHeight: 40,
      progressStyle: src.layout.progressStyle === 'segmented' ? 'segmented' : 'block',
      shellDesign: opts.shell,
      visualizerStyle: COMIC_VISUALIZERS.has(src.layout.visualizerStyle) ? src.layout.visualizerStyle : 'bars',
    },
    surface: {
      ...src.surface,
      backgroundMode: mode,
      backgroundIntensity: intensity,
      panelOpacity: 1,
      panelBlur: 0,
      animatedBorder: false,
      uiButtonStyle: 'pushable3d',
      uiToggleStyle: 'tactile3d',
      uiInputStyle: 'recessed',
      cursorGlint: false,
      filmGrain: 0,
      vignette: 0,
    },
    customCss: '',
  };

  return {
    id: source.id,
    name: opts.name ?? source.name,
    builtIn: true,
    theme: { ...theme, design: inferDesign(theme) },
    tagline: opts.tagline,
    tone,
  };
}
