const peakCache = new Map<string, number[]>();

export async function extractWaveformPeaks(
  trackId: string,
  localUrl: string,
  bins = 120
): Promise<number[]> {
  const cached = peakCache.get(trackId);
  if (cached) return cached;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return [];

  const res = await fetch(localUrl);
  const buf = await res.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const audioBuf = await ctx.decodeAudioData(buf);
    const ch = audioBuf.getChannelData(0);
    const step = Math.max(1, Math.floor(ch.length / bins));
    const peaks = new Array<number>(bins);
    let maxPeak = 0.001;
    for (let i = 0; i < bins; i++) {
      const start = i * step;
      const end = Math.min(ch.length, start + step);
      let peak = 0;
      for (let j = start; j < end; j += Math.max(1, Math.floor(step / 32))) {
        const abs = Math.abs(ch[j]);
        if (abs > peak) peak = abs;
      }
      peaks[i] = peak;
      if (peak > maxPeak) maxPeak = peak;
    }
    const normalized = peaks.map((p) => Math.min(1, p / maxPeak));
    peakCache.set(trackId, normalized);
    return normalized;
  } finally {
    await ctx.close().catch(() => {});
  }
}
