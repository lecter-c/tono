export type SidebarPosition = 'left' | 'right' | 'hidden';
/** Çizgi roman dilinde geçerli arka planlar (CSS/SVG/Canvas2D, WebGL yok). */
export type PaperBackgroundMode =
  | 'paper'
  | 'kraft'
  | 'newsprint'
  | 'halftoneDrift'
  | 'tornLayers'
  | 'inkSplatter'
  | 'speedLines'
  | 'confetti'
  | 'solid';
/**
 * Eski değerler (shader/etkileşimli/3B/klasik) yalnız eski kayıtlar ve preset verisi için tipte kalır;
 * normalizeThemeConfig ve AmbientBackground bunları en yakın kâğıt moduna çevirir (lib/backgroundModes.ts).
 */
export type LegacyBackgroundMode =
  | 'silkShader'
  | 'plasmaShader'
  | 'iridescentSea'
  | 'prismaticBurst'
  | 'voronoiCells'
  | 'topoFlow'
  | 'volumetricFog'
  | 'moireField'
  | 'eclipseCorona'
  | 'spiralInk'
  | 'sandRipples'
  | 'grainGradient'
  | 'threads'
  | 'magnetGrid'
  | 'constellation'
  | 'fluidTrail'
  | 'orbs3d'
  | 'wave3d'
  | 'particles3d'
  | 'aurora'
  | 'dots'
  | 'grid'
  | 'scanlines';
export type BackgroundMode = PaperBackgroundMode | LegacyBackgroundMode;
export type ProgressBarStyle = 'line' | 'neon' | 'segmented' | 'block';
export type CarouselAnimation = 'cascade' | 'coverflow' | 'orbit' | 'flip' | 'fan';
export type ShellDesign = 'hardware' | 'editorial' | 'tactical' | 'spatial';
export type ListDockPosition = 'top' | 'left' | 'right' | 'bottom';
export type VisualizerStyle =
  | 'bars'
  | 'halo'
  | 'wave'
  | 'orbitRings'
  | 'kineticRibbon'
  | 'sculpture3d'
  | 'ditherOled'
  | 'gyroscope3d'
  | 'kineticIris3d'
  | 'doubleHelix3d'
  | 'crystalCluster3d'
  | 'origamiFlower3d'
  | 'tensegrity3d'
  | 'lissajous3d'
  | 'helicoid3d'
  | 'metaball3d'
  | 'waveDisc3d'
  | 'off';
export type ZenScale = 'compact' | 'stage' | 'panoramic';
export type VuMeterStyle = 'analog' | 'led' | 'off';
export type UiButtonStyle = 'pushable3d' | 'neonBeam' | 'cyberClip' | 'liquidGlass' | 'neumorph' | 'minimal';
export type UiToggleStyle = 'neonPill' | 'tactile3d' | 'cyber' | 'minimal';
export type UiInputStyle = 'glowFocus' | 'recessed' | 'cyber';

export interface ColorsConfig {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSecondary: string;
  buttonBase: string;
  buttonHousing: string;
  buttonGlyph: string;
}

export interface GlowConfig {
  enabled: boolean;
  color: string;
  intensity: number; // 0 .. 1.5
  spread: number; // px (4 .. 48)
  emissive3D: number; // 0 .. 2
}

export interface TypographyConfig {
  fontFamily: string;
  fontScale: number; // 0.85 .. 1.25
  headingWeight: number; // 400 .. 700
  letterSpacing: number; // -0.04 .. 0.12 em
  tabularNumbers: boolean;
}

export interface LayoutConfig {
  gap: number; // 0 .. 20 px (Hyprland window gaps)
  radius: number; // 0 .. 24 px
  borderWidth: number; // 0 .. 3 px
  sidebarPosition: SidebarPosition;
  sidebarWidth: number; // 180 .. 320 px
  rowHeight: number; // 34 .. 56 px
  floatingDock: boolean;
  showTopBar: boolean;
  showRowIndex: boolean;
  showArtist: boolean;
  showDuration: boolean;
  showFilterBar: boolean;
  showShortcutGuide: boolean;
  progressStyle: ProgressBarStyle;
  carouselAnimation: CarouselAnimation;
  shellDesign: ShellDesign;
  listDockPosition: ListDockPosition;
  visualizerStyle: VisualizerStyle;
  zenScale: ZenScale;
  vuMeterStyle: VuMeterStyle;
}

export interface SurfaceConfig {
  backgroundMode: BackgroundMode;
  backgroundIntensity: number; // 0 .. 1
  panelOpacity: number; // 0.5 .. 1
  panelBlur: number; // 0 .. 24 px
  animatedBorder: boolean;
  uiButtonStyle: UiButtonStyle;
  uiToggleStyle: UiToggleStyle;
  uiInputStyle: UiInputStyle;
  cursorGlint: boolean;
  filmGrain: number; // 0 .. 0.18
  vignette: number; // 0 .. 0.85
}

export type DesignTone = 'dark' | 'oled' | 'light';
export type DesignMaterial = 'flat' | 'glass';
/** 'round' eski kayıtlarda kalır; normalize 'soft'a çevirir. 'cut' = kesik (pah) köşe. */
export type DesignCorners = 'sharp' | 'cut' | 'soft' | 'round';
export type DesignDensity = 'compact' | 'normal' | 'comfortable';
export type DesignGlow = 'none' | 'subtle' | 'neon';
export type FontPairId = 'grotesk' | 'humanist' | 'editorial' | 'terminal' | 'comic';

export interface DesignConfig {
  tone: DesignTone;
  accent: string;
  material: DesignMaterial;
  corners: DesignCorners;
  density: DesignDensity;
  glow: DesignGlow;
  fontPair: FontPairId;
}

export interface ThemeConfig {
  design: DesignConfig;
  colors: ColorsConfig;
  glow: GlowConfig;
  typography: TypographyConfig;
  layout: LayoutConfig;
  surface: SurfaceConfig;
  customCss: string;
}

export interface AutoThemeConfig {
  enabled: boolean;
  dayPresetId: string;
  nightPresetId: string;
  dayStartHour: number; // 0..23
  nightStartHour: number; // 0..23
}

export interface ThemePreset {
  id: string;
  name: string;
  builtIn: boolean;
  theme: ThemeConfig;
}

export const CURATED_FONTS = [
  { label: 'Space Grotesk', value: 'Space Grotesk' },
  { label: 'JetBrains Mono', value: 'JetBrains Mono' },
  { label: 'Inter', value: 'Inter' },
  { label: 'Outfit', value: 'Outfit' },
  { label: 'IBM Plex Mono', value: 'IBM Plex Mono' },
  { label: 'Syne', value: 'Syne' },
] as const;
