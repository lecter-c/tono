const MAX_BYTES = 80 * 1024 * 1024;
const NEGATIVE_TTL_MS = 5 * 60 * 1000;
/** Geçici hatalar (ağ kopması, 5xx) için kısa negatif önbellek. */
const TRANSIENT_TTL_MS = 15 * 1000;

const negKey = (trackId: string, url: string): string => `${trackId}\u0000${url}`;

const peakCache = new Map<string, number[]>();
const inflight = new Map<string, Promise<number[]>>();
const failedUntil = new Map<string, number>();

/** Test helper: clears all caches. */
export function __resetWaveformCache(): void {
  peakCache.clear();
  inflight.clear();
  failedUntil.clear();
}

async function compute(trackId: string, localUrl: string, bins: number): Promise<number[]> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return [];

  const fail = (ttl: number = NEGATIVE_TTL_MS): number[] => {
    failedUntil.set(negKey(trackId, localUrl), Date.now() + ttl);
    return [];
  };

  let buf: ArrayBuffer;
  try {
    const res = await fetch(localUrl);
    if (!res.ok) return fail(
      res.status >= 500 || res.status === 404 || res.status === 408 || res.status === 429
        ? TRANSIENT_TTL_MS
        : NEGATIVE_TTL_MS,
    );
    const len = Number(res.headers?.get?.('content-length'));
    if (Number.isFinite(len) && len > MAX_BYTES) return fail();
    buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return fail();
  } catch {
    return fail(TRANSIENT_TTL_MS);
  }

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
  } catch {
    return fail();
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function extractWaveformPeaks(
  trackId: string,
  localUrl: string,
  bins = 120
): Promise<number[]> {
  const cached = peakCache.get(trackId);
  if (cached) return cached;

  const nk = negKey(trackId, localUrl);
  const until = failedUntil.get(nk);
  if (until !== undefined) {
    if (Date.now() < until) return [];
    failedUntil.delete(nk);
  }

  const key = `${trackId}\u0000${localUrl}\u0000${bins}`;
  const pending = inflight.get(key);
  if (pending) return pending;

  const p = compute(trackId, localUrl, bins).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}
