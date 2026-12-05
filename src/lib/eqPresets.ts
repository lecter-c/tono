export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export interface EqPreset {
  id: string;
  name: string;
  preampDb: number;
  gains: number[];
}

export const BUILT_IN_EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Düz', preampDb: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Bas Vurgulu', preampDb: -2, gains: [6, 5, 4, 2, 0, 0, 0, 1, 2, 2] },
  { id: 'vocal', name: 'Vokal', preampDb: -1, gains: [-2, -2, -1, 1, 3, 4, 4, 3, 1, 0] },
  { id: 'night', name: 'Gece', preampDb: -1, gains: [3, 2, 1, 0, -1, 0, 1, 2, 1, -1] },
];
