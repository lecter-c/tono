import { localAudioEngine } from './localAudioEngine';

export interface RhythmFrame {
  bass: number; // 0 .. 1
  mid: number; // 0 .. 1
  treble: number; // 0 .. 1
  energy: number; // 0 .. 1
  bands: number[]; // length 32, each 0 .. 1
}

function hashSeed(id: string | null): number {
  if (!id) return 1.0;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function sampleRhythmFrame(
  timeSec: number,
  isPlaying: boolean,
  trackId: string | null
): RhythmFrame {
  // 'local-' = tarayıcıdan eklenen dosyalar, 'native:' = Tauri yerel klasör parçaları; ikisi de localAudioEngine'den çalar.
  if (isPlaying && (trackId?.startsWith('local-') || trackId?.startsWith('native:'))) {
    const realFft = localAudioEngine.sampleFftFrame();
    if (realFft) return realFft;
  }

  const bands = new Array<number>(32);

  if (!isPlaying) {
    for (let i = 0; i < 32; i++) {
      bands[i] = 0.02 + Math.sin(timeSec * 0.9 + i * 0.35) * 0.01;
    }
    return { bass: 0.02, mid: 0.02, treble: 0.01, energy: 0.02, bands };
  }

  // Deterministic per-track tempo feel (105..142 BPM equivalent)
  const seed = hashSeed(trackId);
  const beatHz = 1.75 + seed * 0.62;
  const beatPhase = (timeSec * beatHz) % 1;
  // Punchy exponential kick envelope
  const kick = Math.exp(-beatPhase * 5.2);
  const offBeat = Math.exp(-(((timeSec * beatHz + 0.5) % 1) * 7.5)) * 0.55;

  let bassSum = 0;
  let midSum = 0;
  let trebleSum = 0;

  for (let i = 0; i < 32; i++) {
    const norm = i / 31;
    const harmonicA = 0.5 + 0.5 * Math.sin(timeSec * (2.6 + norm * 5.2) + i * 0.55 + seed * 10);
    const harmonicB = 0.5 + 0.5 * Math.cos(timeSec * (4.1 - norm * 2.1) - i * 0.8 + seed * 6);
    const lowWeight = Math.max(0, 1 - norm * 2.4);
    const midWeight = Math.exp(-Math.pow((norm - 0.45) / 0.25, 2));
    const highWeight = Math.max(0, (norm - 0.55) / 0.45);

    const raw =
      lowWeight * (0.28 + kick * 0.72) +
      midWeight * (0.2 + harmonicA * 0.48 + offBeat * 0.32) +
      highWeight * (0.12 + harmonicB * 0.56 * harmonicA);

    const clamped = Math.max(0.04, Math.min(1, raw));
    bands[i] = clamped;

    if (i < 8) bassSum += clamped;
    else if (i < 20) midSum += clamped;
    else trebleSum += clamped;
  }

  const bass = bassSum / 8;
  const mid = midSum / 12;
  const treble = trebleSum / 12;
  const energy = bass * 0.5 + mid * 0.35 + treble * 0.15;

  return { bass, mid, treble, energy, bands };
}
