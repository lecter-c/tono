export type PlayerEngineStyle =
  | 'mechanical'
  | 'water'
  | 'smoke'
  | 'cloud'
  | 'ink'
  | 'jelly'
  | 'liquidGlass';
export type ButtonShape =
  | 'keycap'
  | 'disc'
  | 'capsule'
  | 'block'
  | 'octagon'
  | 'diamond'
  | 'arcade'
  | 'minimalTile'
  | 'rocker'
  | 'synthPad'
  | 'op1Dot'
  | 'toggleMetal'
  | 'crystalPill'
  | 'hexTile';
export type ButtonMaterial =
  | 'matte'
  | 'ceramic'
  | 'brushed'
  | 'gold'
  | 'metal'
  | 'glass'
  | 'neon'
  | 'chrome'
  | 'carbon'
  | 'holographic';
export type ChassisStyle = 'matte' | 'carbon' | 'minimal' | 'glass' | 'floating';
export type GlyphStyle = 'crisp' | 'neon' | 'etched' | 'dualTone';
export type RimStyle = 'none' | 'thin' | 'underlight' | 'dualGlow';
export type Light3DMode = 'mouse' | 'orbit' | 'manual';
export type SecondaryControlMode = '3d' | '2d';
export type VolumeControlMode = '3d' | '2d' | 'both';
export type SidebarPosition = 'left' | 'right' | 'hidden';
export type BackgroundMode =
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
  | 'scanlines'
  | 'paper'
  | 'solid';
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

export type OrganicShapeVariant = 'primary' | 'alt1' | 'alt2';
export type OrganicSurfaceVariant = 'pure' | 'tinted' | 'frosted';
export type OrganicGlyphMode = 'crisp' | 'core' | 'glow' | 'etched';

export interface OrganicFamilyProfile {
  shapeVariant: OrganicShapeVariant;
  surfaceVariant: OrganicSurfaceVariant;
  glyphMode: OrganicGlyphMode;
  rimStyle: RimStyle;
  stiffness: number; // 0.5 .. 1.5
  damping: number; // 0.5 .. 1.5
  soundAuto: boolean;
  soundProfile: PlayerEngineStyle;
}

export type OrganicFamilyKey = Exclude<PlayerEngineStyle, 'mechanical'>;
export type OrganicProfilesMap = Record<OrganicFamilyKey, OrganicFamilyProfile>;

export interface Controls3DConfig {
  playerStyle: PlayerEngineStyle;
  organicIntensity: number; // 0.2 .. 1.5
  organicProfiles: OrganicProfilesMap;
  shape: ButtonShape;
  material: ButtonMaterial;
  pressDepth: number; // 0.08 .. 0.35
  cameraAngle: number; // 0 .. 45 deg
  lightIntensity: number; // 0.4 .. 2.2
  secondaryControlMode: SecondaryControlMode;
  volumeControlMode: VolumeControlMode;
  buttonScale: number; // 0.75 .. 1.3
  buttonSpacing: number; // 0.8 .. 1.3
  showChassis: boolean;
  idlePulse: boolean;
  tactileSound: boolean;
  tactileVolume: number; // 0 .. 1
  lightMode: Light3DMode;
  lightX: number; // -8 .. 8
  lightY: number; // 1 .. 9
  chassisStyle: ChassisStyle;
  glyphStyle: GlyphStyle;
  rimStyle: RimStyle;
  showLedStrip: boolean;
  showJogWheel: boolean;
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
export type DesignMaterial = 'flat' | 'glass' | 'physical';
export type DesignCorners = 'sharp' | 'soft' | 'round';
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
  controls3D: Controls3DConfig;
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
