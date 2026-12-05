export type ButtonShape = 'keycap' | 'disc' | 'capsule' | 'block';
export type ButtonMaterial = 'matte' | 'metal' | 'glass' | 'neon';
export type SecondaryControlMode = '3d' | '2d';

export interface ColorsConfig {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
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

export interface Controls3DConfig {
  shape: ButtonShape;
  material: ButtonMaterial;
  pressDepth: number; // 0.08 .. 0.35
  cameraAngle: number; // 0 .. 45 deg
  lightIntensity: number; // 0.4 .. 2.2
  secondaryControlMode: SecondaryControlMode;
}

export interface ThemeConfig {
  colors: ColorsConfig;
  glow: GlowConfig;
  typography: TypographyConfig;
  controls3D: Controls3DConfig;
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
