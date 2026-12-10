import type { BackgroundMode, PaperBackgroundMode } from '../types/theme';

/** Çizgi roman dilinde geçerli arka plan modları (Stüdyo yalnızca bunları listeler). */
export const PAPER_BG_MODES: readonly PaperBackgroundMode[] = [
  'paper',
  'kraft',
  'newsprint',
  'halftoneDrift',
  'tornLayers',
  'inkSplatter',
  'speedLines',
  'confetti',
  'solid',
];

export const PAPER_BG_LABELS: Record<PaperBackgroundMode, string> = {
  paper: 'Kâğıt (Zine)',
  kraft: 'Kraft Karton',
  newsprint: 'Gazete Kâğıdı',
  halftoneDrift: 'Kayan Tram',
  tornLayers: 'Yırtık Kâğıt',
  inkSplatter: 'Mürekkep Lekesi',
  speedLines: 'Hız Çizgileri',
  confetti: 'Kâğıt Konfeti',
  solid: 'Düz Renk',
};

/** Eski (shader / etkileşimli / 3B / klasik) modların en yakın kâğıt karşılığı. */
export const LEGACY_BG_TO_PAPER: Readonly<Record<string, PaperBackgroundMode>> = {
  silkShader: 'halftoneDrift',
  plasmaShader: 'halftoneDrift',
  iridescentSea: 'halftoneDrift',
  prismaticBurst: 'halftoneDrift',
  voronoiCells: 'tornLayers',
  topoFlow: 'tornLayers',
  volumetricFog: 'halftoneDrift',
  moireField: 'newsprint',
  eclipseCorona: 'speedLines',
  spiralInk: 'inkSplatter',
  sandRipples: 'kraft',
  grainGradient: 'kraft',
  threads: 'speedLines',
  magnetGrid: 'newsprint',
  constellation: 'confetti',
  fluidTrail: 'speedLines',
  orbs3d: 'halftoneDrift',
  wave3d: 'tornLayers',
  particles3d: 'confetti',
  aurora: 'halftoneDrift',
  dots: 'newsprint',
  grid: 'newsprint',
  scanlines: 'newsprint',
};

const PAPER_SET: ReadonlySet<string> = new Set(PAPER_BG_MODES);

/** Bilinmeyen değer `null`; eski mod kâğıt karşılığına, geçerli mod kendisine döner. */
export function resolveBackgroundMode(value: unknown): PaperBackgroundMode | null {
  if (typeof value !== 'string') return null;
  if (PAPER_SET.has(value)) return value as PaperBackgroundMode;
  return LEGACY_BG_TO_PAPER[value] ?? null;
}

export function isLegacyBackgroundMode(value: BackgroundMode): boolean {
  return !PAPER_SET.has(value);
}
