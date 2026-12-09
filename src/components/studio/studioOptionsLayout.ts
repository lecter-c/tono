import type {
  BackgroundMode,
  CarouselAnimation,
  ColorsConfig,
  ListDockPosition,
  ProgressBarStyle,
  ShellDesign,
  SidebarPosition,
  UiButtonStyle,
  UiInputStyle,
  UiToggleStyle,
  VuMeterStyle,
  ZenScale,
} from '../../types/theme';

export const BG_SHADER_OPTIONS: Array<{ value: BackgroundMode; label: string }> = [
  { value: 'silkShader', label: '✦ Sıvı İpek' },
  { value: 'plasmaShader', label: '✦ Plazma' },
  { value: 'iridescentSea', label: '✦ Sedef Denizi' },
  { value: 'prismaticBurst', label: '✦ Prizmatik Kırılma' },
  { value: 'voronoiCells', label: '✦ Mineral Hücreler' },
  { value: 'topoFlow', label: '✦ Topoğrafik Akış' },
  { value: 'volumetricFog', label: '✦ Hacimsel Sis' },
  { value: 'moireField', label: '✦ Moiré Alanı' },
  { value: 'eclipseCorona', label: '✦ Tutulma Koronası' },
  { value: 'spiralInk', label: '✦ Spiral Mürekkep' },
  { value: 'sandRipples', label: '✦ Kum Dalgaları' },
  { value: 'grainGradient', label: '✦ Grenli Alanlar' },
];

export const BG_INTERACTIVE_OPTIONS: Array<{ value: BackgroundMode; label: string }> = [
  { value: 'threads', label: 'İplik Dalgaları' },
  { value: 'magnetGrid', label: 'Manyetik Alan' },
  { value: 'constellation', label: 'Etkileşimli Ağ' },
  { value: 'fluidTrail', label: 'Sıvı Işık İzi' },
];

export const BG_3D_OPTIONS: Array<{ value: BackgroundMode; label: string }> = [
  { value: 'orbs3d', label: '3D Cam Küreler' },
  { value: 'wave3d', label: '3D Dalga Uzayı' },
  { value: 'particles3d', label: '3D Parçacık' },
];

export const BG_CLASSIC_OPTIONS: Array<{ value: BackgroundMode; label: string }> = [
  { value: 'aurora', label: 'Aurora Işık' },
  { value: 'dots', label: 'Nokta Matris' },
  { value: 'grid', label: 'Teknik Izgara' },
  { value: 'scanlines', label: 'CRT Tarama' },
  { value: 'paper', label: 'Kâğıt (Zine)' },
  { value: 'solid', label: 'Düz Renk' },
];

export const SHELL_OPTIONS: Array<{ value: ShellDesign; label: string }> = [
  { value: 'hardware', label: 'Analog Deck' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'tactical', label: 'Taktik HUD' },
  { value: 'spatial', label: 'Spatial Cam' },
];

export const DOCK_POS_OPTIONS: Array<{ value: ListDockPosition; label: string }> = [
  { value: 'top', label: 'Altta' },
  { value: 'bottom', label: 'Üstte' },
  { value: 'right', label: 'Solda (yan yana)' },
  { value: 'left', label: 'Sağda (yan yana)' },
];

export const SIDEBAR_OPTIONS: Array<{ value: SidebarPosition; label: string }> = [
  { value: 'left', label: 'Sol' },
  { value: 'right', label: 'Sağ' },
  { value: 'hidden', label: 'Gizli' },
];

export const CAROUSEL_OPTIONS: Array<{ value: CarouselAnimation; label: string }> = [
  { value: 'cascade', label: '3D Şelale' },
  { value: 'coverflow', label: '3D CoverFlow' },
  { value: 'orbit', label: '3D Yörünge' },
  { value: 'flip', label: '3D Çevirme' },
  { value: 'fan', label: '3D Yelpaze' },
];

export const PROGRESS_OPTIONS: Array<{ value: ProgressBarStyle; label: string }> = [
  { value: 'neon', label: 'Neon Tüp' },
  { value: 'segmented', label: 'LED Segment' },
  { value: 'line', label: 'İnce Çizgi' },
  { value: 'block', label: 'Kalın Blok' },
];

export const ZEN_SCALE_OPTIONS: Array<{ value: ZenScale; label: string }> = [
  { value: 'compact', label: 'Odak' },
  { value: 'stage', label: 'Vitrin' },
  { value: 'panoramic', label: 'Sinema' },
];

export const VU_METER_OPTIONS: Array<{ value: VuMeterStyle; label: string }> = [
  { value: 'analog', label: 'Analog İbre' },
  { value: 'led', label: 'LED Segment' },
  { value: 'off', label: 'Kapalı' },
];

export const UI_BTN_OPTIONS: Array<{ value: UiButtonStyle; label: string }> = [
  { value: 'pushable3d', label: '3D Basmalı' },
  { value: 'neonBeam', label: 'Neon Işın' },
  { value: 'cyberClip', label: 'Cyber Kesim' },
  { value: 'liquidGlass', label: 'Sıvı Cam' },
  { value: 'neumorph', label: 'Neumorph' },
  { value: 'minimal', label: 'Minimal' },
];

export const UI_TOGGLE_OPTIONS: Array<{ value: UiToggleStyle; label: string }> = [
  { value: 'neonPill', label: 'Neon Kapsül' },
  { value: 'tactile3d', label: '3D Yuvalı' },
  { value: 'cyber', label: 'Cyber' },
  { value: 'minimal', label: 'Minimal' },
];

export const UI_INPUT_OPTIONS: Array<{ value: UiInputStyle; label: string }> = [
  { value: 'glowFocus', label: 'Glow Odak' },
  { value: 'recessed', label: 'Gömülü' },
  { value: 'cyber', label: 'Cyber' },
];

export const UI_COLORS: Array<{ key: keyof ColorsConfig; label: string }> = [
  { key: 'bg', label: 'Arka Plan' },
  { key: 'surface', label: 'Panel Yüzeyi' },
  { key: 'surfaceElevated', label: 'Yükseltilmiş' },
  { key: 'border', label: 'Kenarlık' },
  { key: 'text', label: 'Ana Metin' },
  { key: 'muted', label: 'İkincil Metin' },
  { key: 'accent', label: 'Vurgu 1' },
  { key: 'accentSecondary', label: 'Vurgu 2' },
];

export const DECK_COLORS: Array<{ key: keyof ColorsConfig; label: string }> = [
  { key: 'buttonBase', label: 'Tuş Gövdesi' },
  { key: 'buttonHousing', label: 'Tuş Yuvası' },
  { key: 'buttonGlyph', label: 'Sembol Rengi' },
];
