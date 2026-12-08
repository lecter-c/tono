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
    styleEl.textContent = theme.customCss || '';
  }
}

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
      bg: colors.bg as string,
      surface: colors.surface as string,
      surfaceElevated: colors.surfaceElevated as string,
      border: colors.border as string,
      text: colors.text as string,
      muted: colors.muted as string,
      accent: colors.accent as string,
      accentSecondary: isNonEmptyString(colors.accentSecondary)
        ? (colors.accentSecondary as string)
        : (colors.accent as string),
      buttonBase: colors.buttonBase as string,
      buttonHousing: colors.buttonHousing as string,
      buttonGlyph: colors.buttonGlyph as string,
    },
    glow: {
      enabled: glow.enabled,
      color: glow.color,
      intensity: glow.intensity,
      spread: glow.spread,
      emissive3D: glow.emissive3D,
    },
    typography: {
      fontFamily: typography.fontFamily,
      fontScale: typography.fontScale,
      headingWeight: typography.headingWeight,
      letterSpacing: typography.letterSpacing,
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
      pressDepth: controls3D.pressDepth,
      cameraAngle: controls3D.cameraAngle,
      lightIntensity: controls3D.lightIntensity,
      secondaryControlMode: controls3D.secondaryControlMode as SecondaryControlMode,
      volumeControlMode: VALID_VOLUME.has(controls3D.volumeControlMode as VolumeControlMode)
        ? (controls3D.volumeControlMode as VolumeControlMode)
        : DEFAULT_THEME.controls3D.volumeControlMode,
      buttonScale: isFiniteNumber(controls3D.buttonScale)
        ? controls3D.buttonScale
        : DEFAULT_THEME.controls3D.buttonScale,
      buttonSpacing: isFiniteNumber(controls3D.buttonSpacing)
        ? controls3D.buttonSpacing
        : DEFAULT_THEME.controls3D.buttonSpacing,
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
      tactileVolume: isFiniteNumber(controls3D.tactileVolume)
        ? controls3D.tactileVolume
        : DEFAULT_THEME.controls3D.tactileVolume,
      lightMode: VALID_LIGHT.has(controls3D.lightMode as Light3DMode)
        ? (controls3D.lightMode as Light3DMode)
        : DEFAULT_THEME.controls3D.lightMode,
      lightX: isFiniteNumber(controls3D.lightX)
        ? controls3D.lightX
        : DEFAULT_THEME.controls3D.lightX,
      lightY: isFiniteNumber(controls3D.lightY)
        ? controls3D.lightY
        : DEFAULT_THEME.controls3D.lightY,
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
      gap: isFiniteNumber(rawLayout.gap) ? rawLayout.gap : DEFAULT_LAYOUT.gap,
      radius: isFiniteNumber(rawLayout.radius) ? rawLayout.radius : DEFAULT_LAYOUT.radius,
      borderWidth: isFiniteNumber(rawLayout.borderWidth)
        ? rawLayout.borderWidth
        : DEFAULT_LAYOUT.borderWidth,
      sidebarPosition: VALID_SIDEBAR.has(rawLayout.sidebarPosition as SidebarPosition)
        ? (rawLayout.sidebarPosition as SidebarPosition)
        : DEFAULT_LAYOUT.sidebarPosition,
      sidebarWidth: isFiniteNumber(rawLayout.sidebarWidth)
        ? rawLayout.sidebarWidth
        : DEFAULT_LAYOUT.sidebarWidth,
      rowHeight: isFiniteNumber(rawLayout.rowHeight) ? rawLayout.rowHeight : DEFAULT_LAYOUT.rowHeight,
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
      backgroundIntensity: isFiniteNumber(rawSurface.backgroundIntensity)
        ? rawSurface.backgroundIntensity
        : DEFAULT_SURFACE.backgroundIntensity,
      panelOpacity: isFiniteNumber(rawSurface.panelOpacity)
        ? rawSurface.panelOpacity
        : DEFAULT_SURFACE.panelOpacity,
      panelBlur: isFiniteNumber(rawSurface.panelBlur)
        ? rawSurface.panelBlur
        : DEFAULT_SURFACE.panelBlur,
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
      filmGrain: isFiniteNumber(rawSurface.filmGrain)
        ? rawSurface.filmGrain
        : DEFAULT_SURFACE.filmGrain,
      vignette: isFiniteNumber(rawSurface.vignette)
        ? rawSurface.vignette
        : DEFAULT_SURFACE.vignette,
    },
    customCss: typeof candidate.customCss === 'string' ? candidate.customCss : '',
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
