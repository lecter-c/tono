export interface LyricLine {
  timeMs: number;
  text: string;
}

export type LyricsResult =
  | { kind: 'synced'; lines: LyricLine[] }
  | { kind: 'plain'; text: string }
  | { kind: 'instrumental' }
  | { kind: 'none' };

export interface LyricsTrackQuery {
  name: string;
  artist: string;
  album?: string;
  durationMs: number;
}

const LRCLIB_ENDPOINT = 'https://lrclib.net/api/get';
const UNKNOWN_ARTIST = 'Yerel Ses Dosyası';
const CACHE_LIMIT = 100;

const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_TAG = /^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i;

function tagToMs(min: string, sec: string, frac?: string): number {
  let ms = Number(min) * 60_000 + Number(sec) * 1000;
  if (frac) ms += Math.round(Number(`0.${frac}`) * 1000);
  return ms;
}

/** `[offset:+N]` (LRC spec): positive offset shows lyrics earlier, so it is subtracted from stamps. */
export function parseLrc(raw: string): LyricLine[] {
  if (!raw) return [];
  let offset = 0;
  const lines: LyricLine[] = [];
  for (const row of raw.split(/\r?\n/)) {
    const off = OFFSET_TAG.exec(row);
    if (off) {
      offset = Number(off[1]);
      continue;
    }
    const times: number[] = [];
    let lastEnd = 0;
    TIME_TAG.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TIME_TAG.exec(row)) !== null) {
      // Time tags must be contiguous at the start of the line
      if (row.slice(lastEnd, m.index).trim() !== '') break;
      times.push(tagToMs(m[1], m[2], m[3]));
      lastEnd = m.index + m[0].length;
    }
    if (times.length === 0) continue; // meta tag or garbage
    const text = row.slice(lastEnd).trim();
    for (const t of times) lines.push({ timeMs: Math.max(0, t - offset), text });
  }
  // Array.prototype.sort is stable, so equal timestamps keep source order
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export function findLineIndex(lines: LyricLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= positionMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

const cache = new Map<string, LyricsResult>();

export function clearLyricsCache(): void {
  cache.clear();
}

function remember(key: string, value: LyricsResult): void {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, value);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function isAbort(err: unknown): boolean {
  return (
    typeof err === 'object' && err !== null && (err as { name?: string }).name === 'AbortError'
  );
}

export async function fetchLyrics(
  track: LyricsTrackQuery,
  opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<LyricsResult> {
  const artist = track.artist.trim();
  const name = track.name.trim();
  if (!name || !artist || artist === UNKNOWN_ARTIST) return { kind: 'none' };

  const durationSec = Math.round(track.durationMs / 1000);
  const key = `${artist}|${name}|${durationSec}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const params = [
    `track_name=${encodeURIComponent(name)}`,
    `artist_name=${encodeURIComponent(artist)}`,
  ];
  if (track.album?.trim()) params.push(`album_name=${encodeURIComponent(track.album.trim())}`);
  if (durationSec > 0) params.push(`duration=${durationSec}`);
  const url = `${LRCLIB_ENDPOINT}?${params.join('&')}`;

  const doFetch = opts.fetchImpl ?? fetch;
  let result: LyricsResult = { kind: 'none' };
  let cacheable = true;
  try {
    const res = await doFetch(url, { signal: opts.signal });
    if (res.status === 404) {
      result = { kind: 'none' };
    } else if (!res.ok) {
      cacheable = false;
    } else {
      const data = (await res.json()) as {
        instrumental?: boolean;
        plainLyrics?: string | null;
        syncedLyrics?: string | null;
      };
      if (data.instrumental === true) {
        result = { kind: 'instrumental' };
      } else if (typeof data.syncedLyrics === 'string' && data.syncedLyrics.trim()) {
        const lines = parseLrc(data.syncedLyrics);
        if (lines.length > 0) result = { kind: 'synced', lines };
        else if (typeof data.plainLyrics === 'string' && data.plainLyrics.trim())
          result = { kind: 'plain', text: data.plainLyrics };
      } else if (typeof data.plainLyrics === 'string' && data.plainLyrics.trim()) {
        result = { kind: 'plain', text: data.plainLyrics };
      }
    }
  } catch (err) {
    if (isAbort(err) || opts.signal?.aborted) throw err;
    cacheable = false; // network errors are transient
  }
  if (opts.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (cacheable) remember(key, result);
  return result;
}
