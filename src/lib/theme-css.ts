import { DEFAULT_LAYOUT, DEFAULT_ORGANIC_PROFILES, DEFAULT_SURFACE, DEFAULT_THEME } from '../data/presets';
import {
  DESIGN_CORNERS,
  DESIGN_DENSITIES,
  DESIGN_GLOWS,
  DESIGN_MATERIALS,
  DESIGN_TONES,
  FONT_PAIRS,
  FONT_PAIR_IDS,
  inferDesign,
  isHexColor,
} from './designSystem';
import type {
  DesignConfig,
  BackgroundMode,
  ButtonMaterial,
  ButtonShape,
  CarouselAnimation,
  ChassisStyle,
  GlyphStyle,
  Light3DMode,
  ListDockPosition,
  OrganicFamilyKey,
  OrganicFamilyProfile,
  OrganicGlyphMode,
  OrganicProfilesMap,
  OrganicShapeVariant,
  OrganicSurfaceVariant,
  PlayerEngineStyle,
  ProgressBarStyle,
  RimStyle,
  SecondaryControlMode,
  ShellDesign,
  SidebarPosition,
  ThemeConfig,
  UiButtonStyle,
  UiInputStyle,
  UiToggleStyle,
  VisualizerStyle,
  VolumeControlMode,
  VuMeterStyle,
  ZenScale,
} from '../types/theme';

const VALID_PLAYER_STYLES = new Set<PlayerEngineStyle>([
  'mechanical',
  'water',
  'smoke',
  'cloud',
  'ink',
  'jelly',
  'liquidGlass',
]);
const VALID_SHAPES = new Set<ButtonShape>([
  'keycap',
  'disc',
  'capsule',
  'block',
  'octagon',
  'diamond',
  'arcade',
  'minimalTile',
  'rocker',
  'synthPad',
  'op1Dot',
  'toggleMetal',
  'crystalPill',
  'hexTile',
]);
const VALID_MATERIALS = new Set<ButtonMaterial>([
  'matte',
  'ceramic',
  'brushed',
  'gold',
  'metal',
  'glass',
  'neon',
  'chrome',
  'carbon',
  'holographic',
]);
const VALID_CHASSIS = new Set<ChassisStyle>(['matte', 'carbon', 'minimal', 'glass', 'floating']);
const VALID_GLYPH_STYLE = new Set<GlyphStyle>(['crisp', 'neon', 'etched', 'dualTone']);
const VALID_RIM_STYLE = new Set<RimStyle>(['none', 'thin', 'underlight', 'dualGlow']);
const VALID_SECONDARY = new Set<SecondaryControlMode>(['3d', '2d']);
const VALID_VOLUME = new Set<VolumeControlMode>(['3d', '2d', 'both']);
const VALID_SIDEBAR = new Set<SidebarPosition>(['left', 'right', 'hidden']);
const VALID_BG = new Set<BackgroundMode>([
  'silkShader',
  'plasmaShader',
  'iridescentSea',
  'prismaticBurst',
  'voronoiCells',
  'topoFlow',
  'volumetricFog',
  'moireField',
  'eclipseCorona',
  'spiralInk',
  'sandRipples',
  'grainGradient',
  'threads',
  'magnetGrid',
  'constellation',
  'fluidTrail',
  'solid',
  'aurora',
  'dots',
  'grid',
  'scanlines',
  'paper',
  'orbs3d',
  'wave3d',
  'particles3d',
]);
const VALID_PROGRESS = new Set<ProgressBarStyle>(['line', 'neon', 'segmented', 'block']);
const VALID_CAROUSEL = new Set<CarouselAnimation>(['cascade', 'coverflow', 'orbit', 'flip', 'fan']);
const VALID_SHELL = new Set<ShellDesign>(['hardware', 'editorial', 'tactical', 'spatial']);
const VALID_DOCK_POS = new Set<ListDockPosition>(['top', 'left', 'right', 'bottom']);
const VALID_VIZ = new Set<VisualizerStyle>([
  'bars',
  'halo',
  'wave',
  'orbitRings',
  'kineticRibbon',
  'sculpture3d',
  'ditherOled',
  'gyroscope3d',
  'kineticIris3d',
  'doubleHelix3d',
  'crystalCluster3d',
  'origamiFlower3d',
  'tensegrity3d',
  'lissajous3d',
  'helicoid3d',
  'metaball3d',
  'waveDisc3d',
  'off',
]);
const VALID_ZEN_SCALE = new Set<ZenScale>(['compact', 'stage', 'panoramic']);
const VALID_VU_STYLE = new Set<VuMeterStyle>(['analog', 'led', 'off']);
const VALID_LIGHT = new Set<Light3DMode>(['mouse', 'orbit', 'manual']);
const VALID_UI_BTN = new Set<UiButtonStyle>(['pushable3d', 'neonBeam', 'cyberClip', 'liquidGlass', 'neumorph', 'minimal']);
const VALID_UI_TOGGLE = new Set<UiToggleStyle>(['neonPill', 'tactile3d', 'cyber', 'minimal']);
const VALID_UI_INPUT = new Set<UiInputStyle>(['glowFocus', 'recessed', 'cyber']);

export function applyThemeToDocument(
  theme: ThemeConfig,
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null
): void {
  if (!root) return;
  const s = root.style;
  s.setProperty('--color-bg', theme.colors.bg);
  s.setProperty('--color-surface', theme.colors.surface);
  s.setProperty('--color-surface-elevated', theme.colors.surfaceElevated);
  s.setProperty('--color-border', theme.colors.border);
  s.setProperty('--line', theme.colors.border);
  s.setProperty('--color-text', theme.colors.text);
  s.setProperty('--color-muted', theme.colors.muted);
  s.setProperty('--color-accent', theme.colors.accent);
  s.setProperty('--color-accent-2', theme.colors.accentSecondary);

  s.setProperty('--glow-enabled', theme.glow.enabled ? '1' : '0');
  s.setProperty('--glow-color', theme.glow.color);
  s.setProperty('--glow-intensity', String(theme.glow.intensity));
  s.setProperty('--glow-spread', `${theme.glow.spread}px`);

  const family = theme.typography.fontFamily.replace(/["\\]/g, '').trim() || 'Space Grotesk';
  s.setProperty('--font-family', `"${family}", system-ui, -apple-system, sans-serif`);
  const design = theme.design ?? inferDesign(theme);
  const pair = FONT_PAIRS[design.fontPair] ?? FONT_PAIRS.grotesk;
  s.setProperty('--font-display', `"${pair.display}", system-ui, -apple-system, sans-serif`);
  s.setProperty('--font-body', `"${pair.body}", system-ui, -apple-system, sans-serif`);
  s.setProperty('--font-mono', `"${pair.mono}", ui-monospace, SFMono-Regular, Menlo, monospace`);
  const radius = theme.layout.radius;
  s.setProperty('--radius-sm', `${Math.round(radius * 0.5)}px`);
  s.setProperty('--radius-md', `${radius}px`);
  s.setProperty('--radius-lg', `${Math.round(radius * 1.5)}px`);
  root.dataset.material = design.material;
  root.dataset.density = design.density;
  root.dataset.corners = design.corners;
  root.dataset.tone = design.tone;
  root.dataset.fontPair = design.fontPair;
  s.setProperty('--font-scale', String(theme.typography.fontScale));
  s.setProperty('--font-weight-heading', String(theme.typography.headingWeight));
  s.setProperty('--letter-spacing', `${theme.typography.letterSpacing}em`);

  // Hyprland Layout & Surface Glassmorphism vars
  s.setProperty('--deck-gap', `${theme.layout.gap}px`);
  s.setProperty('--deck-radius', `${theme.layout.radius}px`);
  s.setProperty('--deck-border-width', `${theme.layout.borderWidth}px`);
  s.setProperty('--sidebar-width', `${theme.layout.sidebarWidth}px`);
  s.setProperty('--panel-opacity', `${Math.round(theme.surface.panelOpacity * 100)}%`);
  s.setProperty('--panel-blur', `${theme.surface.panelBlur}px`);
  s.setProperty('--film-grain', String(theme.surface.filmGrain));
  s.setProperty('--vignette-opacity', String(theme.surface.vignette));

  // Uiverse.io & Tono 2.0 style attributes (zero React re-renders)
  root.dataset.uiBtn = theme.surface.uiButtonStyle;
  root.dataset.uiToggle = theme.surface.uiToggleStyle;
  root.dataset.uiInput = theme.surface.uiInputStyle;
  root.dataset.shell = theme.layout.shellDesign;
  root.dataset.glint = theme.surface.cursorGlint ? 'on' : 'off';

  // Live Custom CSS Injection (Spicetify-style)
  if (typeof document !== 'undefined') {
    let styleEl = document.getElementById('deck-custom-css') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'deck-custom-css';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = isSafeMode() ? '' : sanitizeCustomCss(theme.customCss || '').css;
  }
}

export const MAX_CUSTOM_CSS_LENGTH = 50_000;

function isSafeMode(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  try {
    return new URLSearchParams(window.location.search).get('safe') === '1';
  } catch {
    return false;
  }
}

/**
 * Strips risky constructs from user supplied CSS: @import rules, external url(),
 * expression(), javascript: and "</style". data: and relative urls are kept.
 */
export function sanitizeCustomCss(css: string): { css: string; removed: string[] } {
  const removed: string[] = [];
  let out = typeof css === 'string' ? css : '';

  if (out.length > MAX_CUSTOM_CSS_LENGTH) {
    out = out.slice(0, MAX_CUSTOM_CSS_LENGTH);
    removed.push('length');
  }

  // Strip comments; the output keeps the ORIGINAL text. Escape decoding is used for detection only.
  out = out.replace(/\/\*[\s\S]*?\*\//g, '');

  const kept: string[] = [];
  // skipDepth > 0: inside a block whose header was forbidden; drop everything up to its matching `}`.
  let skipDepth = 0;
  for (const seg of splitCssSegments(out)) {
    if (skipDepth > 0) {
      if (seg.endsWith('{')) skipDepth++;
      else if (seg.endsWith('}')) skipDepth--;
      continue;
    }
    const reason = forbiddenReason(decodeCssEscapes(seg));
    if (reason) {
      removed.push(reason);
      if (seg.endsWith('{')) skipDepth = 1;
      else if (seg.endsWith('}')) kept.push('}');
    } else kept.push(seg);
  }
  out = kept.join('');

  // Dengesiz girdi: kapanmayan bloklar için eksik `}` ekle (dize/parantez dışı sayım).
  let balance = 0;
  for (const seg of splitCssSegments(out)) {
    if (seg.endsWith('{')) balance++;
    else if (seg.endsWith('}')) balance = Math.max(0, balance - 1);
  }
  if (balance > 0) out += '}'.repeat(balance);

  return { css: out, removed };
}

function decodeCssEscapes(text: string): string {
  // Tek geçiş: `\\` (kaçışlı ters eğik çizgi) sonrasındaki harfler hex kaçışı sayılmaz.
  // `\` + yeni satır dize içinde satır devamıdır: ikisi de silinir.
  return text.replace(
    /\\(?:(\r\n|[\n\r\f])|([0-9a-fA-F]{1,6})\s?|([\s\S]))/g,
    (_m, nl: string | undefined, hex: string | undefined, ch: string | undefined) => {
      if (nl !== undefined) return '';
      if (hex === undefined) return ch ?? '';
      const cp = parseInt(hex, 16);
      if (!Number.isFinite(cp) || cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '';
      return String.fromCodePoint(cp);
    },
  );
}

/** Splits CSS into segments ending at `;`, `{` or `}` (outside strings/parentheses). Lossless: join('') === input. */
function splitCssSegments(text: string): string[] {
  const segs: string[] = [];
  let start = 0;
  let quote = '';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (quote) {
      if (c === quote || c === '\n') quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && (c === ';' || c === '{' || c === '}')) {
      segs.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length) segs.push(text.slice(start));
  return segs;
}

/* eslint-disable no-control-regex -- kontrol karakterleri bilerek eşleştirilir (WHATWG URL kırpma/silme davranışı) */
function forbiddenReason(decoded: string): string | null {
  // WHATWG URL ayrıştırıcısı TAB/LF/CR'yi siler; analiz kopyasında da silinir.
  const n = decoded.replace(/[\t\n\r]/g, '');
  // data: urls and data: strings (quoted or not, closed or running to EOF) are fully exempt.
  // Baştaki C0 kontrol + boşluk (URL ayrıştırıcısı kırpar) da atlanır.
  const d = n
    .replace(/url\(\s*(?:"[\u0000-\u0020]*data:[^"]*(?:"|$)|'[\u0000-\u0020]*data:[^']*(?:'|$)|['"]?[\u0000-\u0020]*data:[^)]*(?:\)|$))\s*\)?/gi, ' ')
    .replace(/"[\u0000-\u0020]*data:[^"]*(?:"|$)|'[\u0000-\u0020]*data:[^']*(?:'|$)/gi, ' ');

  if (/@import\b/i.test(d)) return '@import';
  // Protocol-relative url: yalnız url( argümanının başındaki `//` yasak (url(a//b.png) göreli ve serbest).
  if (/url\(\s*['"]?[\u0000-\u0020]*[\/\\]{2}/i.test(d)) return '//';

  // Scheme check does not require a closing parenthesis (unterminated url( at EOF).
  const urlRe = /url\(\s*['"]?[\u0000-\u0020]*([a-z][a-z0-9+.-]*:)/gi;
  let m: RegExpExecArray | null;
  while ((m = urlRe.exec(d))) {
    if (!/^data:$/i.test(m[1])) return `url(${m[1]})`;
  }

  // Dize kuralı yalnız bildirim segmentlerinde: seçici başlıklarındaki dizeler (`a[href^="https://"]`)
  // kaynak yüklemez. `@` ile başlayan at-rule başlıkları için url(/@import kuralları yukarıda geçerli.
  const isSelectorHeader = d.trimEnd().endsWith('{') && !d.trimStart().startsWith('@');
  // Unterminated strings (EOF) are matched as well.
  const strRe = /"([^"]*)(?:"|$)|'([^']*)(?:'|$)/g;
  while (!isSelectorHeader && (m = strRe.exec(d))) {
    const body = (m[1] ?? m[2] ?? '').replace(/^[\u0000-\u0020]+/, '');
    if (/^(?:[\/\\]{2}|(?:https?|ftp|wss?|file|blob|javascript|vbscript):)/i.test(body)) return `string(${body.slice(0, 60)})`;
  }

  if (/expression\s*\(/i.test(d)) return 'expression(';
  if (/javascript\s*:/i.test(d)) return 'javascript:';
  if (/<\/style/i.test(d)) return '</style';
  return null;
}
/* eslint-enable no-control-regex */

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

const VALID_ORGANIC_SHAPE = new Set<OrganicShapeVariant>(['primary', 'alt1', 'alt2']);
const VALID_ORGANIC_SURFACE = new Set<OrganicSurfaceVariant>(['pure', 'tinted', 'frosted']);
const VALID_ORGANIC_GLYPH = new Set<OrganicGlyphMode>(['crisp', 'core', 'glow', 'etched']);
const ORGANIC_FAMILIES: OrganicFamilyKey[] = ['water', 'smoke', 'cloud', 'ink', 'jelly', 'liquidGlass'];

function normalizeOrganicProfiles(raw: unknown): OrganicProfilesMap {
  const src = isObject(raw) ? raw : {};
  const out = structuredClone(DEFAULT_ORGANIC_PROFILES);
  for (const key of ORGANIC_FAMILIES) {
    const entry = isObject(src[key]) ? src[key] : {};
    const def = DEFAULT_ORGANIC_PROFILES[key];
    out[key] = {
      shapeVariant: VALID_ORGANIC_SHAPE.has(entry.shapeVariant as OrganicShapeVariant)
        ? (entry.shapeVariant as OrganicShapeVariant)
        : def.shapeVariant,
      surfaceVariant: VALID_ORGANIC_SURFACE.has(entry.surfaceVariant as OrganicSurfaceVariant)
        ? (entry.surfaceVariant as OrganicSurfaceVariant)
        : def.surfaceVariant,
      glyphMode: VALID_ORGANIC_GLYPH.has(entry.glyphMode as OrganicGlyphMode)
        ? (entry.glyphMode as OrganicGlyphMode)
        : def.glyphMode,
      rimStyle: VALID_RIM_STYLE.has(entry.rimStyle as RimStyle)
        ? (entry.rimStyle as RimStyle)
        : def.rimStyle,
      stiffness: isFiniteNumber(entry.stiffness) ? Math.max(0.5, Math.min(1.5, entry.stiffness)) : def.stiffness,
      damping: isFiniteNumber(entry.damping) ? Math.max(0.5, Math.min(1.5, entry.damping)) : def.damping,
      soundAuto: typeof entry.soundAuto === 'boolean' ? entry.soundAuto : def.soundAuto,
      soundProfile: VALID_PLAYER_STYLES.has(entry.soundProfile as PlayerEngineStyle)
        ? (entry.soundProfile as PlayerEngineStyle)
        : def.soundProfile,
    } satisfies OrganicFamilyProfile;
  }
  return out;
}

const NAMED_COLORS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
    'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
    'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
    'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
    'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
    'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
    'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
    'whitesmoke yellow yellowgreen transparent currentcolor'
  ).split(' '),
);
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_FN_RE = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\([\w\s.,%/+\-#()]+\)$/i;
const VAR_RE = /^var\(\s*--[\w-]+\s*(?:,[\w\s.,%/+\-#()]*)?\)$/i;

/** Tema renk değeri güvenli ve geçerli bir CSS rengi mi? ('banana', 'red;}' vb. reddedilir) */
export function isValidColor(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v || v.length > 200) return false;
  if (/[;{}\\]/.test(v) || /url\s*\(/i.test(v) || /expression\s*\(/i.test(v)) return false;
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    try {
      return CSS.supports('color', v);
    } catch {
      /* yedek yola düş */
    }
  }
  if (HEX_COLOR_RE.test(v)) return true;
  if (COLOR_FN_RE.test(v) || VAR_RE.test(v)) return true;
  return NAMED_COLORS.has(v.toLowerCase());
}

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampOr(v: unknown, min: number, max: number, fallback: number): number {
  return isFiniteNumber(v) ? clampNum(v, min, max) : fallback;
}

export function normalizeThemeConfig(candidate: unknown): ThemeConfig | null {
  if (!isObject(candidate)) return null;
  const { colors, glow, typography, controls3D } = candidate;
  if (!isObject(colors) || !isObject(glow) || !isObject(typography) || !isObject(controls3D)) {
    return null;
  }

  const colorKeys = [
    'bg',
    'surface',
    'surfaceElevated',
    'border',
    'text',
    'muted',
    'accent',
    'buttonBase',
    'buttonHousing',
    'buttonGlyph',
  ] as const;
  for (const key of colorKeys) {
    if (!isNonEmptyString(colors[key])) return null;
  }
  const color = (v: unknown, fallback: string): string =>
    isValidColor(v) ? v.trim() : fallback;

  if (
    typeof glow.enabled !== 'boolean' ||
    !isNonEmptyString(glow.color) ||
    !isFiniteNumber(glow.intensity) ||
    !isFiniteNumber(glow.spread) ||
    !isFiniteNumber(glow.emissive3D)
  ) {
    return null;
  }

  if (
    !isNonEmptyString(typography.fontFamily) ||
    !isFiniteNumber(typography.fontScale) ||
    !isFiniteNumber(typography.headingWeight) ||
    !isFiniteNumber(typography.letterSpacing) ||
    typeof typography.tabularNumbers !== 'boolean'
  ) {
    return null;
  }

  if (
    !VALID_SHAPES.has(controls3D.shape as ButtonShape) ||
    !VALID_MATERIALS.has(controls3D.material as ButtonMaterial) ||
    !isFiniteNumber(controls3D.pressDepth) ||
    !isFiniteNumber(controls3D.cameraAngle) ||
    !isFiniteNumber(controls3D.lightIntensity) ||
    !VALID_SECONDARY.has(controls3D.secondaryControlMode as SecondaryControlMode)
  ) {
    return null;
  }

  const rawLayout = isObject(candidate.layout) ? candidate.layout : {};
  const rawSurface = isObject(candidate.surface) ? candidate.surface : {};

  const normalized: Omit<ThemeConfig, 'design'> = {
    colors: {
      bg: color(colors.bg, DEFAULT_THEME.colors.bg),
      surface: color(colors.surface, DEFAULT_THEME.colors.surface),
      surfaceElevated: color(colors.surfaceElevated, DEFAULT_THEME.colors.surfaceElevated),
      border: color(colors.border, DEFAULT_THEME.colors.border),
      text: color(colors.text, DEFAULT_THEME.colors.text),
      muted: color(colors.muted, DEFAULT_THEME.colors.muted),
      accent: color(colors.accent, DEFAULT_THEME.colors.accent),
      accentSecondary: isNonEmptyString(colors.accentSecondary)
        ? color(colors.accentSecondary, color(colors.accent, DEFAULT_THEME.colors.accentSecondary))
        : color(colors.accent, DEFAULT_THEME.colors.accentSecondary),
      buttonBase: color(colors.buttonBase, DEFAULT_THEME.colors.buttonBase),
      buttonHousing: color(colors.buttonHousing, DEFAULT_THEME.colors.buttonHousing),
      buttonGlyph: color(colors.buttonGlyph, DEFAULT_THEME.colors.buttonGlyph),
    },
    glow: {
      enabled: glow.enabled,
      color: color(glow.color, DEFAULT_THEME.glow.color),
      intensity: clampNum(glow.intensity as number, 0, 1.5),
      spread: clampNum(glow.spread as number, 4, 48),
      emissive3D: clampNum(glow.emissive3D as number, 0, 2),
    },
    typography: {
      fontFamily: typography.fontFamily,
      fontScale: clampNum(typography.fontScale as number, 0.85, 1.25),
      headingWeight: clampNum(typography.headingWeight as number, 400, 700),
      letterSpacing: clampNum(typography.letterSpacing as number, -0.1, 0.5),
      tabularNumbers: typography.tabularNumbers,
    },
    controls3D: {
      playerStyle: VALID_PLAYER_STYLES.has(controls3D.playerStyle as PlayerEngineStyle)
        ? (controls3D.playerStyle as PlayerEngineStyle)
        : 'mechanical',
      organicIntensity: isFiniteNumber(controls3D.organicIntensity)
        ? Math.max(0.2, Math.min(1.5, controls3D.organicIntensity))
        : 0.85,
      organicProfiles: normalizeOrganicProfiles(controls3D.organicProfiles),
      shape: controls3D.shape as ButtonShape,
      material: controls3D.material as ButtonMaterial,
      pressDepth: clampNum(controls3D.pressDepth as number, 0.08, 0.35),
      cameraAngle: clampNum(controls3D.cameraAngle as number, 0, 42),
      lightIntensity: clampNum(controls3D.lightIntensity as number, 0.4, 2.2),
      secondaryControlMode: controls3D.secondaryControlMode as SecondaryControlMode,
      volumeControlMode: VALID_VOLUME.has(controls3D.volumeControlMode as VolumeControlMode)
        ? (controls3D.volumeControlMode as VolumeControlMode)
        : DEFAULT_THEME.controls3D.volumeControlMode,
      buttonScale: clampOr(controls3D.buttonScale, 0.75, 1.25, DEFAULT_THEME.controls3D.buttonScale),
      buttonSpacing: clampOr(controls3D.buttonSpacing, 0.85, 1.25, DEFAULT_THEME.controls3D.buttonSpacing),
      showChassis:
        typeof controls3D.showChassis === 'boolean'
          ? controls3D.showChassis
          : DEFAULT_THEME.controls3D.showChassis,
      idlePulse:
        typeof controls3D.idlePulse === 'boolean'
          ? controls3D.idlePulse
          : DEFAULT_THEME.controls3D.idlePulse,
      tactileSound:
        typeof controls3D.tactileSound === 'boolean'
          ? controls3D.tactileSound
          : DEFAULT_THEME.controls3D.tactileSound,
      tactileVolume: clampOr(controls3D.tactileVolume, 0.05, 1, DEFAULT_THEME.controls3D.tactileVolume),
      lightMode: VALID_LIGHT.has(controls3D.lightMode as Light3DMode)
        ? (controls3D.lightMode as Light3DMode)
        : DEFAULT_THEME.controls3D.lightMode,
      lightX: clampOr(controls3D.lightX, -8, 8, DEFAULT_THEME.controls3D.lightX),
      lightY: clampOr(controls3D.lightY, 1, 9, DEFAULT_THEME.controls3D.lightY),
      chassisStyle: VALID_CHASSIS.has(controls3D.chassisStyle as ChassisStyle)
        ? (controls3D.chassisStyle as ChassisStyle)
        : DEFAULT_THEME.controls3D.chassisStyle,
      glyphStyle: VALID_GLYPH_STYLE.has(controls3D.glyphStyle as GlyphStyle)
        ? (controls3D.glyphStyle as GlyphStyle)
        : DEFAULT_THEME.controls3D.glyphStyle,
      rimStyle: VALID_RIM_STYLE.has(controls3D.rimStyle as RimStyle)
        ? (controls3D.rimStyle as RimStyle)
        : DEFAULT_THEME.controls3D.rimStyle,
      showLedStrip:
        typeof controls3D.showLedStrip === 'boolean'
          ? controls3D.showLedStrip
          : DEFAULT_THEME.controls3D.showLedStrip,
      showJogWheel:
        typeof controls3D.showJogWheel === 'boolean'
          ? controls3D.showJogWheel
          : true,
    },
    layout: {
      gap: clampOr(rawLayout.gap, 0, 20, DEFAULT_LAYOUT.gap),
      radius: clampOr(rawLayout.radius, 0, 24, DEFAULT_LAYOUT.radius),
      borderWidth: clampOr(rawLayout.borderWidth, 0, 3, DEFAULT_LAYOUT.borderWidth),
      sidebarPosition: VALID_SIDEBAR.has(rawLayout.sidebarPosition as SidebarPosition)
        ? (rawLayout.sidebarPosition as SidebarPosition)
        : DEFAULT_LAYOUT.sidebarPosition,
      sidebarWidth: clampOr(rawLayout.sidebarWidth, 160, 480, DEFAULT_LAYOUT.sidebarWidth),
      rowHeight: clampOr(rawLayout.rowHeight, 34, 56, DEFAULT_LAYOUT.rowHeight),
      floatingDock:
        typeof rawLayout.floatingDock === 'boolean'
          ? rawLayout.floatingDock
          : DEFAULT_LAYOUT.floatingDock,
      showTopBar:
        typeof rawLayout.showTopBar === 'boolean' ? rawLayout.showTopBar : DEFAULT_LAYOUT.showTopBar,
      showRowIndex:
        typeof rawLayout.showRowIndex === 'boolean'
          ? rawLayout.showRowIndex
          : DEFAULT_LAYOUT.showRowIndex,
      showArtist:
        typeof rawLayout.showArtist === 'boolean' ? rawLayout.showArtist : DEFAULT_LAYOUT.showArtist,
      showDuration:
        typeof rawLayout.showDuration === 'boolean'
          ? rawLayout.showDuration
          : DEFAULT_LAYOUT.showDuration,
      showFilterBar:
        typeof rawLayout.showFilterBar === 'boolean'
          ? rawLayout.showFilterBar
          : DEFAULT_LAYOUT.showFilterBar,
      showShortcutGuide:
        typeof rawLayout.showShortcutGuide === 'boolean'
          ? rawLayout.showShortcutGuide
          : DEFAULT_LAYOUT.showShortcutGuide,
      progressStyle: VALID_PROGRESS.has(rawLayout.progressStyle as ProgressBarStyle)
        ? (rawLayout.progressStyle as ProgressBarStyle)
        : DEFAULT_LAYOUT.progressStyle,
      carouselAnimation: VALID_CAROUSEL.has(rawLayout.carouselAnimation as CarouselAnimation)
        ? (rawLayout.carouselAnimation as CarouselAnimation)
        : DEFAULT_LAYOUT.carouselAnimation,
      shellDesign: VALID_SHELL.has(rawLayout.shellDesign as ShellDesign)
        ? (rawLayout.shellDesign as ShellDesign)
        : DEFAULT_LAYOUT.shellDesign,
      listDockPosition: VALID_DOCK_POS.has(rawLayout.listDockPosition as ListDockPosition)
        ? (rawLayout.listDockPosition as ListDockPosition)
        : DEFAULT_LAYOUT.listDockPosition,
      visualizerStyle: VALID_VIZ.has(rawLayout.visualizerStyle as VisualizerStyle)
        ? (rawLayout.visualizerStyle as VisualizerStyle)
        : DEFAULT_LAYOUT.visualizerStyle,
      zenScale: VALID_ZEN_SCALE.has(rawLayout.zenScale as ZenScale)
        ? (rawLayout.zenScale as ZenScale)
        : DEFAULT_LAYOUT.zenScale,
      vuMeterStyle: VALID_VU_STYLE.has(rawLayout.vuMeterStyle as VuMeterStyle)
        ? (rawLayout.vuMeterStyle as VuMeterStyle)
        : DEFAULT_LAYOUT.vuMeterStyle,
    },
    surface: {
      backgroundMode: VALID_BG.has(rawSurface.backgroundMode as BackgroundMode)
        ? (rawSurface.backgroundMode as BackgroundMode)
        : DEFAULT_SURFACE.backgroundMode,
      backgroundIntensity: clampOr(rawSurface.backgroundIntensity, 0, 1, DEFAULT_SURFACE.backgroundIntensity),
      panelOpacity: clampOr(rawSurface.panelOpacity, 0.5, 1, DEFAULT_SURFACE.panelOpacity),
      panelBlur: clampOr(rawSurface.panelBlur, 0, 24, DEFAULT_SURFACE.panelBlur),
      animatedBorder:
        typeof rawSurface.animatedBorder === 'boolean'
          ? rawSurface.animatedBorder
          : DEFAULT_SURFACE.animatedBorder,
      uiButtonStyle: VALID_UI_BTN.has(rawSurface.uiButtonStyle as UiButtonStyle)
        ? (rawSurface.uiButtonStyle as UiButtonStyle)
        : DEFAULT_SURFACE.uiButtonStyle,
      uiToggleStyle: VALID_UI_TOGGLE.has(rawSurface.uiToggleStyle as UiToggleStyle)
        ? (rawSurface.uiToggleStyle as UiToggleStyle)
        : DEFAULT_SURFACE.uiToggleStyle,
      uiInputStyle: VALID_UI_INPUT.has(rawSurface.uiInputStyle as UiInputStyle)
        ? (rawSurface.uiInputStyle as UiInputStyle)
        : DEFAULT_SURFACE.uiInputStyle,
      cursorGlint:
        typeof rawSurface.cursorGlint === 'boolean'
          ? rawSurface.cursorGlint
          : DEFAULT_SURFACE.cursorGlint,
      filmGrain: clampOr(rawSurface.filmGrain, 0, 0.18, DEFAULT_SURFACE.filmGrain),
      vignette: clampOr(rawSurface.vignette, 0, 0.85, DEFAULT_SURFACE.vignette),
    },
    customCss:
      typeof candidate.customCss === 'string' ? sanitizeCustomCss(candidate.customCss).css : '',
  };

  return { ...normalized, design: normalizeDesign(candidate.design, normalized) };
}

function normalizeDesign(raw: unknown, theme: Omit<ThemeConfig, 'design'>): DesignConfig {
  const inferred = inferDesign(theme);
  const src = isObject(raw) ? raw : {};
  const pick = <T extends string>(value: unknown, valid: readonly T[], fallback: T): T =>
    valid.includes(value as T) ? (value as T) : fallback;
  return {
    tone: pick(src.tone, DESIGN_TONES, inferred.tone),
    accent: isHexColor(src.accent) ? src.accent.trim().toLowerCase() : inferred.accent,
    material: pick(src.material, DESIGN_MATERIALS, inferred.material),
    corners: pick(src.corners, DESIGN_CORNERS, inferred.corners),
    density: pick(src.density, DESIGN_DENSITIES, inferred.density),
    glow: pick(src.glow, DESIGN_GLOWS, inferred.glow),
    fontPair: pick(src.fontPair, FONT_PAIR_IDS, inferred.fontPair),
  };
}

export function isValidThemeConfig(candidate: unknown): candidate is ThemeConfig {
  return normalizeThemeConfig(candidate) !== null;
}

export function parseThemeJson(raw: string): ThemeConfig | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return normalizeThemeConfig(parsed);
  } catch {
    return null;
  }
}
