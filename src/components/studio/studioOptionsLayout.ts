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
import { PAPER_BG_LABELS, PAPER_BG_MODES } from '../../lib/backgroundModes';

/** Çizgi roman dilinin arka planları (yalnız kâğıt/karton; WebGL yok). */
export const BG_PAPER_OPTIONS: Array<{ value: BackgroundMode; label: string }> = PAPER_BG_MODES.map((value) => ({
  value,
  label: PAPER_BG_LABELS[value],
}));

export const SHELL_OPTIONS: Array<{ value: ShellDesign; label: string }> = [
  { value: 'hardware', label: 'Klasik Panel' },
  { value: 'editorial', label: 'Gazete Sayfası' },
  { value: 'tactical', label: 'Manga' },
  { value: 'spatial', label: 'Kolaj' },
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
