import type {
  ColorsConfig,
  DesignConfig,
  DesignCorners,
  DesignDensity,
  DesignGlow,
  DesignMaterial,
  DesignTone,
  FontPairId,
  ThemeConfig,
} from '../types/theme';

// Tipler `types/theme.ts` içinde tanımlıdır (döngüsel import olmaması için); kolaylık olsun diye yeniden dışa aktarılır.
export type {
  DesignConfig,
  DesignCorners,
  DesignDensity,
  DesignGlow,
  DesignMaterial,
  DesignTone,
  FontPairId,
} from '../types/theme';

export const FONT_PAIRS: Record<FontPairId, { label: string; display: string; body: string; mono: string }> = {
  grotesk: { label: 'Grotesk', display: 'Space Grotesk', body: 'Space Grotesk', mono: 'JetBrains Mono' },
  humanist: { label: 'Yumuşak', display: 'Outfit', body: 'Outfit', mono: 'IBM Plex Mono' },
  editorial: { label: 'Editoryal', display: 'Syne', body: 'Inter', mono: 'IBM Plex Mono' },
  terminal: { label: 'Terminal', display: 'JetBrains Mono', body: 'JetBrains Mono', mono: 'JetBrains Mono' },
  comic: { label: 'Çizgi Roman', display: 'Bangers', body: 'Archivo Variable', mono: 'Archivo Variable' },
};

/** Stüdyo'da gösterilen sadeleştirilmiş ton: kayıtlı 'oled' değeri "Gece" (dark) görünür; veri değişmez. */
export type UiTone = 'light' | 'dark';
export function displayTone(tone: DesignTone): UiTone {
  return tone === 'light' ? 'light' : 'dark';
}

export const DESIGN_TONES: readonly DesignTone[] = ['dark', 'oled', 'light'];
export const DESIGN_MATERIALS: readonly DesignMaterial[] = ['flat', 'glass'];
export const DESIGN_CORNERS: readonly DesignCorners[] = ['sharp', 'cut', 'soft', 'round'];
export const DESIGN_DENSITIES: readonly DesignDensity[] = ['compact', 'normal', 'comfortable'];
export const DESIGN_GLOWS: readonly DesignGlow[] = ['none', 'subtle', 'neon'];
export const FONT_PAIR_IDS = Object.keys(FONT_PAIRS) as FontPairId[];

const CORNER_RADIUS: Record<DesignCorners, number> = { sharp: 2, cut: 10, soft: 10, round: 18 };
const DENSITY_ROW: Record<DesignDensity, number> = { compact: 34, normal: 42, comfortable: 52 };
const DENSITY_GAP: Record<DesignDensity, number> = { compact: 4, normal: 8, comfortable: 14 };

/* ---------------------------------------------------------------------------
   Renk matematiği (sRGB <-> OKLab/OKLCH, WCAG kontrast) — kütüphanesiz
   ------------------------------------------------------------------------- */

const FALLBACK_ACCENT = '#38bdf8';

export function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());
}

function parseHex(hex: string): [number, number, number] {
  let h = (isHexColor(hex) ? hex.trim() : FALLBACK_ACCENT).slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function normalizeHex(hex: string): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r, g, b);
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export interface Oklch {
  L: number;
  C: number;
  h: number; // derece
}

export function hexToOklch(hex: string): Oklch {
  const [r8, g8, b8] = parseHex(hex);
  const r = toLinear(r8 / 255);
  const g = toLinear(g8 / 255);
  const b = toLinear(b8 / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bb);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h: C < 1e-4 ? 0 : h };
}

function oklchToLinearRgb(L: number, C: number, h: number): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb: [number, number, number]) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

/** OKLCH -> hex; gamut dışındaysa kroma, aydınlık sabit tutularak azaltılır. */
export function oklchToHex(L: number, C: number, h: number): string {
  const Lc = Math.max(0, Math.min(1, L));
  let c = Math.max(0, C);
  let rgb = oklchToLinearRgb(Lc, c, h);
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinearRgb(Lc, mid, h))) lo = mid;
      else hi = mid;
    }
    c = lo;
    rgb = oklchToLinearRgb(Lc, c, h);
  }
  const [r, g, b] = rgb.map((v) => fromLinear(Math.max(0, Math.min(1, v))) * 255) as [number, number, number];
  return toHex(r, g, b);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => toLinear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const minContrast = (hex: string, against: string[]) => Math.min(...against.map((bg) => contrastRatio(hex, bg)));

/** L'yi `dir` yönünde kaydırarak tüm zeminlere karşı `min` kontrastı sağlayan ilk hex'i döndürür. */
function shiftUntilContrast(
  start: Oklch,
  against: string[],
  min: number,
  dir: 1 | -1
): string {
  let { L } = start;
  let hex = oklchToHex(L, start.C, start.h);
  for (let i = 0; i < 220 && minContrast(hex, against) < min; i++) {
    L += dir * 0.005;
    if (L > 1 || L < 0) {
      L = Math.max(0, Math.min(1, L));
      hex = oklchToHex(L, start.C, start.h);
      break;
    }
    hex = oklchToHex(L, start.C, start.h);
  }
  return hex;
}

/* ---------------------------------------------------------------------------
   Renk türetimi
   ------------------------------------------------------------------------- */

interface ToneSpec {
  bg: number;
  surface: number;
  elevated: number;
  border: number;
  text: number;
  muted: number;
  chroma: number;
}

const TONE_SPECS: Record<DesignTone, ToneSpec> = {
  // Baskı dili: koyu tonlarda çizgi (--line = border) krem mürekkep olur ("Gece Baskısı" ile aynı kontrast).
  dark: { bg: 0.16, surface: 0.2, elevated: 0.24, border: 0.93, text: 0.95, muted: 0.72, chroma: 0.012 },
  oled: { bg: 0, surface: 0.13, elevated: 0.17, border: 0.93, text: 0.95, muted: 0.72, chroma: 0.008 },
  light: { bg: 0.97, surface: 0.995, elevated: 1, border: 0.88, text: 0.2, muted: 0.45, chroma: 0.008 },
};

export function deriveColors(accent: string, tone: DesignTone): ColorsConfig {
  const spec = TONE_SPECS[tone] ?? TONE_SPECS.dark;
  const isLight = tone === 'light';
  const accentHex = normalizeHex(accent);
  const acc = hexToOklch(accentHex);
  const hue = acc.h;

  const bg = oklchToHex(spec.bg, spec.chroma, hue);
  const surface = oklchToHex(spec.surface, spec.chroma, hue);
  const surfaceElevated = oklchToHex(spec.elevated, spec.chroma, hue);
  const border = oklchToHex(spec.border, spec.chroma * 1.5, hue);
  const surfaces = [bg, surface, surfaceElevated];
  // Okunabilirlik için metin/soluk metin yönü: koyuda açığa, açıkta koyuya doğru.
  const toward: 1 | -1 = isLight ? -1 : 1;

  const text = shiftUntilContrast({ L: spec.text, C: 0.01, h: hue }, surfaces, 7, toward);
  const muted = shiftUntilContrast({ L: spec.muted, C: 0.02, h: hue }, surfaces, 4.5, toward);

  const accentDir: 1 | -1 = isLight ? -1 : 1;
  const accentOk = minContrast(accentHex, [bg]) >= 3;
  const accentFinal = accentOk ? accentHex : shiftUntilContrast(acc, [bg], 3, accentDir);
  const accFinal = hexToOklch(accentFinal);
  const accentSecondary = shiftUntilContrast(
    { L: accFinal.L, C: accFinal.C, h: (accFinal.h + 40) % 360 },
    [bg],
    3,
    accentDir
  );

  return {
    bg,
    surface,
    surfaceElevated,
    border,
    text,
    muted,
    accent: accentFinal,
    accentSecondary,
    buttonBase: surfaceElevated,
    buttonHousing: surface,
    buttonGlyph: text,
  };
}

/* ---------------------------------------------------------------------------
   Makroların alt alanlara yazılması
   ------------------------------------------------------------------------- */

export function applyDesign(theme: ThemeConfig, patch: Partial<DesignConfig>): ThemeConfig {
  const current = theme.design ?? inferDesign(theme);
  const design: DesignConfig = { ...current };
  const next: ThemeConfig = {
    ...theme,
    colors: { ...theme.colors },
    glow: { ...theme.glow },
    typography: { ...theme.typography },
    layout: { ...theme.layout },
    surface: { ...theme.surface },
  };

  if (patch.tone !== undefined) design.tone = patch.tone;
  if (patch.accent !== undefined) design.accent = normalizeHex(patch.accent);
  if (patch.material !== undefined) design.material = patch.material;
  if (patch.corners !== undefined) design.corners = patch.corners;
  if (patch.density !== undefined) design.density = patch.density;
  if (patch.glow !== undefined) design.glow = patch.glow;
  if (patch.fontPair !== undefined) design.fontPair = patch.fontPair;

  if (patch.tone !== undefined || patch.accent !== undefined) {
    next.colors = deriveColors(design.accent, design.tone);
    next.glow.color = design.accent;
  }

  if (patch.corners !== undefined) {
    next.layout.radius = CORNER_RADIUS[design.corners];
  }

  if (patch.density !== undefined) {
    next.layout.rowHeight = DENSITY_ROW[design.density];
    next.layout.gap = DENSITY_GAP[design.density];
  }

  if (patch.glow !== undefined) {
    if (design.glow === 'none') {
      next.glow.enabled = false;
    } else if (design.glow === 'subtle') {
      next.glow.enabled = true;
      next.glow.intensity = 0.35;
      next.glow.spread = 12;
    } else {
      next.glow.enabled = true;
      next.glow.intensity = 0.9;
      next.glow.spread = 28;
    }
  }

  if (patch.material !== undefined) {
    if (design.material === 'flat') {
      next.surface.panelOpacity = 0.96;
      next.surface.panelBlur = 0;
      next.surface.animatedBorder = false;
      next.surface.uiButtonStyle = 'minimal';
      next.surface.uiToggleStyle = 'minimal';
      next.surface.uiInputStyle = 'recessed';
    } else if (design.material === 'glass') {
      next.surface.panelOpacity = 0.72;
      next.surface.panelBlur = 16;
      next.surface.uiButtonStyle = 'liquidGlass';
      next.surface.uiToggleStyle = 'minimal';
      next.surface.uiInputStyle = 'glowFocus';
    }
  }

  if (patch.fontPair !== undefined) design.fontPair = patch.fontPair;

  if (patch.tone !== undefined || patch.accent !== undefined) {
    next.colors = deriveColors(design.accent, design.tone);
    next.glow.color = design.accent;
  }

  if (patch.corners !== undefined) {
    next.layout.radius = CORNER_RADIUS[design.corners];
  }

  if (patch.density !== undefined) {
    next.layout.rowHeight = DENSITY_ROW[design.density];
    next.layout.gap = DENSITY_GAP[design.density];
  }

  if (patch.glow !== undefined) {
    if (design.glow === 'none') {
      next.glow.enabled = false;
    } else if (design.glow === 'subtle') {
      next.glow.enabled = true;
      next.glow.intensity = 0.35;
      next.glow.spread = 12;
    } else {
      next.glow.enabled = true;
      next.glow.intensity = 0.9;
      next.glow.spread = 28;
    }
  }

  if (patch.material !== undefined) {
    if (design.material === 'flat') {
      next.surface.panelOpacity = 0.96;
      next.surface.panelBlur = 0;
      next.surface.animatedBorder = false;
      next.surface.uiButtonStyle = 'minimal';
      next.surface.uiToggleStyle = 'minimal';
      next.surface.uiInputStyle = 'recessed';
    } else if (design.material === 'glass') {
      next.surface.panelOpacity = 0.72;
      next.surface.panelBlur = 16;
      next.surface.uiButtonStyle = 'liquidGlass';
      next.surface.uiToggleStyle = 'minimal';
      next.surface.uiInputStyle = 'glowFocus';
    } else {
      next.surface.panelOpacity = 0.92;
      next.surface.panelBlur = 4;
      next.surface.uiButtonStyle = 'pushable3d';
      next.surface.uiToggleStyle = 'tactile3d';
      next.surface.uiInputStyle = 'recessed';
    }
  }

  if (patch.fontPair !== undefined) {
    next.typography.fontFamily = FONT_PAIRS[design.fontPair].body;
  }

  next.design = design;
  return next;
}

/** `design` alanı olmayan (eski) temalardan en yakın tasarım ayarını çıkarır. */
export function inferDesign(theme: Omit<ThemeConfig, 'design'>): DesignConfig {
  const bgL = hexToOklch(theme.colors.bg).L;
  const tone: DesignTone = bgL < 0.1 ? 'oled' : bgL > 0.6 ? 'light' : 'dark';

  const r = theme.layout.radius;
  const corners: DesignCorners = r <= 5 ? 'sharp' : r <= 14 ? 'soft' : 'round';

  const rh = theme.layout.rowHeight;
  const density: DesignDensity = rh <= 38 ? 'compact' : rh >= 48 ? 'comfortable' : 'normal';

  const glow: DesignGlow = !theme.glow.enabled ? 'none' : theme.glow.intensity >= 0.6 ? 'neon' : 'subtle';

  // Çizgi roman (kâğıt zemin) dili 2D tuşlarla gelir: pushable3d burada CSS tuş stilidir, 3B oynatıcı değil.
  const material: DesignMaterial =
    theme.surface.panelBlur >= 10 || theme.surface.uiButtonStyle === 'liquidGlass' ? 'glass' : 'flat';

  const family = theme.typography.fontFamily.trim().toLowerCase();
  const FAMILY_TO_PAIR: Record<string, FontPairId> = {
    'space grotesk': 'grotesk',
    outfit: 'humanist',
    syne: 'editorial',
    'jetbrains mono': 'terminal',
    inter: 'editorial',
    'ibm plex mono': 'terminal',
    'archivo variable': 'comic',
    archivo: 'comic',
  };
  const fontPair: FontPairId = FAMILY_TO_PAIR[family] ?? 'grotesk';

  return {
    tone,
    accent: isHexColor(theme.colors.accent) ? normalizeHex(theme.colors.accent) : FALLBACK_ACCENT,
    material,
    corners,
    density,
    glow,
    fontPair,
  };
}
