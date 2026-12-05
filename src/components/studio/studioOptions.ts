import type {
  ButtonMaterial,
  ButtonShape,
  ChassisStyle,
  Controls3DConfig,
  GlyphStyle,
  Light3DMode,
  RimStyle,
  VolumeControlMode,
} from '../../types/theme';

export const HARDWARE_KITS: Array<{
  id: string;
  name: string;
  desc: string;
  patch: Partial<Controls3DConfig>;
}> = [
  {
    id: 'analog-rocker',
    name: 'Analog Konsol',
    desc: 'Rocker + Fırçalı + İnce Hat',
    patch: { shape: 'rocker', material: 'brushed', glyphStyle: 'crisp', rimStyle: 'thin', chassisStyle: 'matte', showChassis: true },
  },
  {
    id: 'mpc-pad',
    name: 'MPC Neon Pad',
    desc: 'Silikon Pad + Mat + Alt Işık',
    patch: { shape: 'synthPad', material: 'neon', glyphStyle: 'dualTone', rimStyle: 'underlight', chassisStyle: 'carbon', showChassis: true },
  },
  {
    id: 'op1-minimal',
    name: 'Teenage Minimal',
    desc: 'OP-1 Çukur + Seramik + İnce',
    patch: { shape: 'op1Dot', material: 'ceramic', glyphStyle: 'etched', rimStyle: 'thin', chassisStyle: 'minimal', showChassis: true },
  },
  {
    id: 'vision-crystal',
    name: 'Likit Cam',
    desc: 'Kapsül + Cam + Çift Renk',
    patch: { shape: 'crystalPill', material: 'glass', glyphStyle: 'neon', rimStyle: 'dualGlow', chassisStyle: 'glass', showChassis: true },
  },
  {
    id: 'gold-toggle',
    name: 'Altın Amfi',
    desc: 'Metal Mandal + Altın + Sade',
    patch: { shape: 'toggleMetal', material: 'gold', glyphStyle: 'crisp', rimStyle: 'thin', chassisStyle: 'matte', showChassis: true },
  },
  {
    id: 'cyber-hex',
    name: 'Cyber Petek',
    desc: 'Altıgen + Karbon + Neon',
    patch: { shape: 'hexTile', material: 'carbon', glyphStyle: 'dualTone', rimStyle: 'dualGlow', chassisStyle: 'carbon', showChassis: true },
  },
];

export const SHAPE_OPTIONS: Array<{ value: ButtonShape; label: string }> = [
  { value: 'rocker', label: '✦ Stüdyo Rocker' },
  { value: 'synthPad', label: '✦ MPC Silikon Pad' },
  { value: 'op1Dot', label: '✦ OP-1 Çukur Kubbe' },
  { value: 'toggleMetal', label: '✦ Metal Mandal' },
  { value: 'crystalPill', label: '✦ Likit Cam Kapsül' },
  { value: 'hexTile', label: '✦ Altıgen Petek' },
  { value: 'keycap', label: 'Mekanik Keycap' },
  { value: 'disc', label: 'Disk' },
  { value: 'capsule', label: 'Kapsül' },
  { value: 'block', label: 'Blok' },
  { value: 'octagon', label: 'Sekizgen' },
  { value: 'diamond', label: 'Kristal Prizma' },
  { value: 'arcade', label: 'Arcade Kubbe' },
  { value: 'minimalTile', label: 'İnce Plaka' },
];

export const MATERIAL_OPTIONS: Array<{ value: ButtonMaterial; label: string }> = [
  { value: 'matte', label: 'Mat PBT' },
  { value: 'ceramic', label: 'Seramik' },
  { value: 'brushed', label: 'Fırçalı Metal' },
  { value: 'gold', label: 'Pirinç / Altın' },
  { value: 'metal', label: 'Titanyum' },
  { value: 'chrome', label: 'Krom Ayna' },
  { value: 'carbon', label: 'Karbon Fiber' },
  { value: 'holographic', label: 'Holografik' },
  { value: 'glass', label: 'Buzlu Cam' },
  { value: 'neon', label: 'Neon Akrilik' },
];

export const CHASSIS_STYLE_OPTIONS: Array<{ value: ChassisStyle; label: string }> = [
  { value: 'matte', label: 'Mat Anodize' },
  { value: 'carbon', label: 'Karbon Şasi' },
  { value: 'minimal', label: 'İnce Çerçeve' },
  { value: 'glass', label: 'Füme Cam' },
  { value: 'floating', label: 'Tablasız' },
];

export const GLYPH_STYLE_OPTIONS: Array<{ value: GlyphStyle; label: string }> = [
  { value: 'crisp', label: 'Net Lazer' },
  { value: 'neon', label: 'Parlak Neon' },
  { value: 'etched', label: 'Oyma / Gömülü' },
  { value: 'dualTone', label: 'Çift Ton' },
];

export const RIM_STYLE_OPTIONS: Array<{ value: RimStyle; label: string }> = [
  { value: 'none', label: 'Sade' },
  { value: 'thin', label: 'İnce Hat' },
  { value: 'underlight', label: 'Alt Işık' },
  { value: 'dualGlow', label: 'Çift Renk' },
];

export const VOLUME_OPTIONS: Array<{ value: VolumeControlMode; label: string }> = [
  { value: '3d', label: 'Sadece 3D' },
  { value: '2d', label: 'Sadece 2D' },
  { value: 'both', label: 'İkisi Birden' },
];

export const LIGHT_MODE_OPTIONS: Array<{ value: Light3DMode; label: string }> = [
  { value: 'mouse', label: 'Mouse Takip' },
  { value: 'orbit', label: 'Gezen Spot' },
  { value: 'manual', label: 'Manuel' },
];
