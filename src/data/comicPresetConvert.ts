import { FONT_PAIRS, contrastRatio, hexToOklch, inferDesign, isHexColor } from '../lib/designSystem';
import type {
  CarouselAnimation,
  ColorsConfig,
  DesignCorners,
  FontPairId,
  PaperBackgroundMode,
  ProgressBarStyle,
  ShellDesign,
  ThemeConfig,
  ThemePreset,
  VisualizerStyle,
} from '../types/theme';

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
  /** Kopyadaki kabuk; yalnız GECE ailesinde kullanılır (diğer aileler kabuğu kendi belirler). */
  shell: ShellDesign;
  /** Baskı ailesi: ton, zemin, doku, köşe, çizgi, yoğunluk, yazı ve hareket buradan gelir. */
  family: PrintFamily;
  /** Temaya özel zemin (yüzeyler verilmezse türetilir). */
  bg?: { bg: string; surface?: string; surfaceElevated?: string };
  /** Temaya özel çizgi/metin/muted renkleri (ailenin değerlerini ezer). */
  lines?: { border: string; text: string; muted: string };
  backgroundMode?: PaperBackgroundMode;
  fontPair?: FontPairId;
}

/** `toComicPreset` çıktısı: ThemePreset + açıklama + ton. */
export interface ComicPreset extends ThemePreset {
  tagline: string;
  tone: ComicTone;
}

const INK = '#15120F';
const CREAM = '#F3E9D2';
const WHITE = '#FFFFFF';

/** İki hex rengi karıştırır: `t` = 0 -> a, 1 -> b. Saf fonksiyon, büyük harfli #RRGGBB döner. */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.replace('#', '').slice(i * 2, i * 2 + 2), 16);
  const out = [0, 1, 2].map((i) => {
    const v = Math.round(ch(a, i) * (1 - t) + ch(b, i) * t);
    return Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
  });
  return `#${out.join('').toUpperCase()}`;
}

/** Baskı ailesi: kâğıt/zemin, doku, köşe, çizgi, yoğunluk, yazı, ilerleme çubuğu, rulo animasyonu ve kabuk bir arada. */
export type PrintFamily =
  | 'GAZETE'
  | 'KRAFT'
  | 'RISO'
  | 'FOTOKOPI'
  | 'AFIS'
  | 'MANGA'
  | 'GECE'
  | 'SIYANOTIP'
  | 'NEGATIF'
  | 'SERIGRAF'
  | 'KARA_KRAFT'
  | 'GECE_MANGA';

export interface FamilySpec {
  tone: ComicTone;
  /** Varsayılan zemin; tema kendi `bg` verirse o kullanılır. */
  bg: string;
  surface?: string;
  surfaceElevated?: string;
  /** true: tema başka bg verse de surface/elevated bu sabit değerlerdir (ör. AFIS). */
  surfacesFixed?: boolean;
  border: string;
  text: string;
  muted: string;
  mode: PaperBackgroundMode;
  intensity: number;
  radius: number;
  corners: DesignCorners;
  borderWidth: number;
  rowHeight: number;
  gap: number;
  fontPair: FontPairId;
  letterSpacing: number;
  progressStyle: ProgressBarStyle;
  carouselAnimation: CarouselAnimation;
  /** GECE ailesinde (`null`) kabuk temanın kopyasından gelir. */
  shell: ShellDesign | null;
}

export const PRINT_FAMILIES: Readonly<Record<PrintFamily, FamilySpec>> = {
  GAZETE: {
    tone: 'paper', bg: '#E4DFD1', surface: '#F2EEE3', surfaceElevated: '#EAE5D8',
    border: INK, text: INK, muted: '#5A554B',
    mode: 'newsprint', intensity: 0.6, radius: 2, corners: 'sharp', borderWidth: 2, rowHeight: 36, gap: 8,
    fontPair: 'editorial', letterSpacing: 0, progressStyle: 'line', carouselAnimation: 'flip', shell: 'editorial',
  },
  KRAFT: {
    tone: 'paper', bg: '#C9A877', surface: '#E8D3AE', surfaceElevated: '#DCC195',
    border: '#2A1C10', text: '#1E140B', muted: '#4E3820',
    mode: 'kraft', intensity: 0.8, radius: 10, corners: 'cut', borderWidth: 3, rowHeight: 42, gap: 12,
    fontPair: 'comic', letterSpacing: 0.01, progressStyle: 'block', carouselAnimation: 'cascade', shell: 'hardware',
  },
  RISO: {
    tone: 'paper', bg: '#CFE3F5',
    border: INK, text: INK, muted: '#4F4A44',
    mode: 'halftoneDrift', intensity: 0.7, radius: 10, corners: 'soft', borderWidth: 2, rowHeight: 48, gap: 16,
    fontPair: 'humanist', letterSpacing: 0.01, progressStyle: 'segmented', carouselAnimation: 'fan', shell: 'spatial',
  },
  FOTOKOPI: {
    tone: 'paper', bg: '#F7F5F0', surface: '#FFFFFF', surfaceElevated: '#ECEAE4',
    border: '#0D0D0D', text: '#0D0D0D', muted: '#4A4A4A',
    mode: 'inkSplatter', intensity: 0.8, radius: 2, corners: 'sharp', borderWidth: 3, rowHeight: 38, gap: 6,
    fontPair: 'comic', letterSpacing: 0.02, progressStyle: 'block', carouselAnimation: 'coverflow', shell: 'hardware',
  },
  AFIS: {
    tone: 'paper', bg: '#FFD23F', surface: '#FFF6DC', surfaceElevated: '#FFEFC2', surfacesFixed: true,
    border: INK, text: INK, muted: '#3E372E',
    mode: 'confetti', intensity: 0.7, radius: 18, corners: 'round', borderWidth: 3, rowHeight: 46, gap: 14,
    fontPair: 'comic', letterSpacing: 0.03, progressStyle: 'block', carouselAnimation: 'orbit', shell: 'spatial',
  },
  MANGA: {
    tone: 'paper', bg: '#F4F4F1', surface: '#FFFFFF', surfaceElevated: '#E3E3DE',
    border: INK, text: INK, muted: '#55554F',
    mode: 'speedLines', intensity: 0.7, radius: 2, corners: 'sharp', borderWidth: 2, rowHeight: 40, gap: 8,
    fontPair: 'comic', letterSpacing: 0, progressStyle: 'segmented', carouselAnimation: 'coverflow', shell: 'tactical',
  },
  GECE: {
    tone: 'night', bg: '#201A18',
    border: CREAM, text: CREAM, muted: '#B5AA97',
    mode: 'tornLayers', intensity: 0.7, radius: 4, corners: 'sharp', borderWidth: 3, rowHeight: 42, gap: 12,
    fontPair: 'comic', letterSpacing: 0, progressStyle: 'block', carouselAnimation: 'cascade', shell: null,
  },
  SIYANOTIP: {
    tone: 'night', bg: '#123B66', surface: '#18497C', surfaceElevated: '#1F5590',
    border: '#EAF2FA', text: '#F3F7FB', muted: '#A9C3DD',
    mode: 'solid', intensity: 1, radius: 2, corners: 'sharp', borderWidth: 2, rowHeight: 38, gap: 10,
    fontPair: 'terminal', letterSpacing: 0.02, progressStyle: 'segmented', carouselAnimation: 'flip', shell: 'tactical',
  },
  NEGATIF: {
    tone: 'night', bg: '#0B0B0A', surface: '#161614', surfaceElevated: '#211F1C',
    border: CREAM, text: CREAM, muted: '#A89F90',
    mode: 'inkSplatter', intensity: 0.8, radius: 2, corners: 'sharp', borderWidth: 3, rowHeight: 36, gap: 6,
    fontPair: 'comic', letterSpacing: 0.02, progressStyle: 'block', carouselAnimation: 'coverflow', shell: 'hardware',
  },
  SERIGRAF: {
    tone: 'night', bg: '#1B2A4A',
    border: CREAM, text: CREAM, muted: '#C2B6A2',
    mode: 'halftoneDrift', intensity: 0.7, radius: 18, corners: 'round', borderWidth: 3, rowHeight: 50, gap: 16,
    fontPair: 'humanist', letterSpacing: 0.01, progressStyle: 'segmented', carouselAnimation: 'fan', shell: 'spatial',
  },
  KARA_KRAFT: {
    tone: 'night', bg: '#3A2A1C', surface: '#4A3725', surfaceElevated: '#59432E',
    border: '#F0DDB8', text: '#F6E8CC', muted: '#C9B08A',
    mode: 'kraft', intensity: 0.7, radius: 10, corners: 'cut', borderWidth: 3, rowHeight: 44, gap: 12,
    fontPair: 'comic', letterSpacing: 0.01, progressStyle: 'block', carouselAnimation: 'cascade', shell: 'hardware',
  },
  GECE_MANGA: {
    tone: 'night', bg: '#1F2128', surface: '#2A2C34', surfaceElevated: '#353842',
    border: '#F1F1EC', text: '#F1F1EC', muted: '#A9AAA3',
    mode: 'speedLines', intensity: 0.7, radius: 2, corners: 'sharp', borderWidth: 2, rowHeight: 40, gap: 8,
    fontPair: 'comic', letterSpacing: 0, progressStyle: 'segmented', carouselAnimation: 'coverflow', shell: 'tactical',
  },
};

/** Tema başına zemin verilip yüzeyler verilmediğinde: kâğıtta beyaza %60/%30, gecede kreme %8/%14. */
export function deriveSurfaces(bg: string, tone: ComicTone): { surface: string; surfaceElevated: string } {
  return tone === 'paper'
    ? { surface: mixHex(bg, WHITE, 0.6), surfaceElevated: mixHex(bg, WHITE, 0.3) }
    : { surface: mixHex(bg, CREAM, 0.08), surfaceElevated: mixHex(bg, CREAM, 0.14) };
}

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

/** Zeminde kaybolmayan en az kontrast (vurgu/bg). */
const MIN_ACCENT_CONTRAST = 1.6;
/** Vurgu zeminle aynı baskı renk ailesindeyse istenen daha yüksek kontrast. */
const SAME_FAMILY_ACCENT_CONTRAST = 2;

/** `preferred` zeminde yeterince görünmüyorsa, kontrastı yeterli başka bir baskı rengi seçer. */
function visibleOn(bg: string, preferred: PrintColorName, fallbacks: PrintColorName[]): PrintColorName {
  // Zeminle aynı baskı renk ailesindeki vurgu (pembe zeminde macenta) kontrast sınırına yakınsa da elenir.
  const bgFamily = snapToPrintColor(bg, { neutral: preferred });
  const ok = (n: PrintColorName) => {
    const ratio = contrastRatio(PRINT_PALETTE[n], bg);
    return ratio >= MIN_ACCENT_CONTRAST && !(n === bgFamily && ratio < SAME_FAMILY_ACCENT_CONTRAST);
  };
  if (ok(preferred)) return preferred;
  const alt = fallbacks.find(ok);
  if (alt) return alt;
  return [preferred, ...fallbacks].sort((x, y) => contrastRatio(PRINT_PALETTE[y], bg) - contrastRatio(PRINT_PALETTE[x], bg))[0];
}

/**
 * Eski (neon/cam) bir hazır temayı çizgi roman diline çevirir. Saf fonksiyon: kaynağı değiştirmez.
 * - ton, zemin, doku, köşe, çizgi, yoğunluk, yazı, ilerleme çubuğu, rulo animasyonu ve kabuk BASKI AİLESİNDEN gelir
 * - vurgu kaynaktan en yakın baskı rengine yaklaşır (zeminde kaybolursa başka baskı rengi), ikincil vurgu ayrı bir baskı rengidir
 * - parıltı kapalı, bulanıklık 0, panel opaklığı 1
 */
export function toComicPreset(source: ThemePreset, opts: ComicPresetOptions): ComicPreset {
  const src = source.theme;
  const fam = PRINT_FAMILIES[opts.family];
  const tone: ComicTone = fam.tone;

  const bgHex = opts.bg?.bg ?? fam.bg;
  const derived = deriveSurfaces(bgHex, tone);
  const surface =
    opts.bg?.surface ?? (fam.surfacesFixed ? fam.surface : opts.bg ? undefined : fam.surface) ?? derived.surface;
  const surfaceElevated =
    opts.bg?.surfaceElevated ??
    (fam.surfacesFixed ? fam.surfaceElevated : opts.bg ? undefined : fam.surfaceElevated) ??
    derived.surfaceElevated;

  const lines = opts.lines ?? { border: fam.border, text: fam.text, muted: fam.muted };

  const rawAccent = snapToPrintColor(src.colors.accent, { neutral: tone === 'paper' ? 'red' : 'yellow' });
  const others = (ex: PrintColorName[]) => PRINT_COLOR_NAMES.filter((n) => !ex.includes(n));
  const accentName = visibleOn(bgHex, rawAccent, [
    snapToPrintColor(src.colors.accentSecondary, { exclude: rawAccent }),
    ...others([rawAccent]),
  ]);
  const rawSecondary = snapToPrintColor(src.colors.accentSecondary, {
    exclude: accentName,
    neutral: accentName === 'yellow' ? 'red' : 'yellow',
  });
  const secondaryName = visibleOn(bgHex, rawSecondary, others([accentName, rawSecondary]));
  const accent = PRINT_PALETTE[accentName];
  const accentSecondary = PRINT_PALETTE[secondaryName];

  // Tuş tabanı: sarı (baskı sarısı); vurgu zaten sarıysa ikincil renk.
  const buttonBase = accentName === 'yellow' ? accentSecondary : PRINT_PALETTE.yellow;

  const colors: ColorsConfig = {
    bg: bgHex,
    surface,
    surfaceElevated,
    border: lines.border,
    text: lines.text,
    muted: lines.muted,
    accent,
    accentSecondary,
    buttonBase,
    buttonHousing: lines.border,
    buttonGlyph: INK,
  };

  const mode: PaperBackgroundMode = opts.backgroundMode ?? fam.mode;
  const intensity = mode === 'paper' ? 1 : fam.intensity;
  const fontPair: FontPairId = opts.fontPair ?? fam.fontPair;

  const theme: Omit<ThemeConfig, 'design'> = {
    colors,
    glow: { enabled: false, color: accent, intensity: 0.3, spread: 12, emissive3D: 0 },
    typography: {
      fontFamily: FONT_PAIRS[fontPair].body,
      fontScale: 1,
      headingWeight: 700,
      letterSpacing: fam.letterSpacing,
      tabularNumbers: true,
    },
    layout: {
      ...src.layout,
      gap: fam.gap,
      radius: fam.radius,
      borderWidth: fam.borderWidth,
      rowHeight: fam.rowHeight,
      progressStyle: fam.progressStyle,
      carouselAnimation: fam.carouselAnimation,
      shellDesign: fam.shell ?? opts.shell,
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

  // inferDesign 'cut' üretmez; köşe ve yazı ikilisi aileden açıkça yazılır.
  const design = { ...inferDesign(theme), corners: fam.corners, fontPair };

  return {
    id: source.id,
    name: opts.name ?? source.name,
    builtIn: true,
    theme: { ...theme, design },
    tagline: opts.tagline,
    tone,
  };
}
