/** UI level stays linear (0..1); output has finer resolution near silence. */
export function clampVolume(level: number): number {
  return Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
}

export function volumeToGain(level: number): number {
  return clampVolume(level) ** 2;
}
