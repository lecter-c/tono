let audioCtx: AudioContext | null = null;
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

/** Tuş sesi: kısa aralıkta tekrarlanan tetiklemeleri atlar. */
export function playButtonSound(volume = 0.35): void {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowMs - lastSoundAt < 35) return;
  lastSoundAt = nowMs;
  playMechanicalClick(volume);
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
