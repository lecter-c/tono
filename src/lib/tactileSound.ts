import type { OrganicShapeVariant, OrganicSurfaceVariant, PlayerEngineStyle } from '../types/theme';

let audioCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let lastSoundAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) return noiseBufferCache;
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBufferCache = buf;
  return buf;
}

export function playMechanicalClick(volume = 0.35): void {
  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(volume) || !(volume > 0.01)) return;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.45, volume * 0.35), now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);

  // Subtle low mechanical "thock" body
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(68, now + 0.04);

  // Crisp high switch transient
  const clickOsc = ctx.createOscillator();
  clickOsc.type = 'sine';
  clickOsc.frequency.setValueAtTime(1450, now);
  clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.015);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(Math.min(0.25, volume * 0.18), now);
  clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);

  osc.connect(gain);
  gain.connect(ctx.destination);
  clickOsc.connect(clickGain);
  clickGain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.048);
  clickOsc.start(now);
  clickOsc.stop(now + 0.02);
}

export function playButtonSound(
  profile: PlayerEngineStyle,
  volume = 0.35,
  opts?: { shapeVariant?: OrganicShapeVariant; surfaceVariant?: OrganicSurfaceVariant }
): void {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowMs - lastSoundAt < 35) return;
  lastSoundAt = nowMs;

  if (profile === 'mechanical') {
    playMechanicalClick(volume);
    return;
  }

  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(volume) || !(volume > 0.01)) return;
  const now = ctx.currentTime;
  const pitchMul = opts?.shapeVariant === 'alt1' ? 0.86 : opts?.shapeVariant === 'alt2' ? 1.12 : 1.0;

  if (profile === 'water') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(920 * pitchMul, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.32, volume * 0.32), now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.1);
    return;
  }

  if (profile === 'liquidGlass') {
    const f1 = (opts?.surfaceVariant === 'frosted' ? 1320 : 1760) * pitchMul;
    [f1, f1 * 1.48].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(Math.min(0.18, volume * (i === 0 ? 0.18 : 0.08)), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.09);
    });
    return;
  }

  if (profile === 'smoke' || profile === 'cloud') {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = profile === 'smoke' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime((profile === 'smoke' ? 1200 : 420) * pitchMul, now);
    filter.Q.value = profile === 'smoke' ? 2.2 : 0.9;
    const g = ctx.createGain();
    const dur = profile === 'smoke' ? 0.09 : 0.11;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.28, volume * 0.28), now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(now); src.stop(now + dur + 0.01);
    return;
  }

  if (profile === 'jelly') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175 * pitchMul, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitchMul, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(190 * pitchMul, now + 0.075);
    g.gain.setValueAtTime(Math.min(0.32, volume * 0.3), now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.09);
    return;
  }

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(260 * pitchMul, now);
  osc.frequency.exponentialRampToValueAtTime(115 * pitchMul, now + 0.055);
  g.gain.setValueAtTime(Math.min(0.32, volume * 0.28), now);
  g.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(now); osc.stop(now + 0.07);
}

export function playWheelTick(volume = 0.35): void {
  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(volume) || !(volume > 0.01)) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(860, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.02);

  gain.gain.setValueAtTime(Math.min(0.18, volume * 0.14), now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.024);
}
