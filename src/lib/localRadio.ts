import type { Track } from '../types/spotify';

export const UNKNOWN_LOCAL_ARTIST = 'Yerel Ses Dosyası';
const DEFAULT_COUNT = 10;
const MAX_SAME_ARTIST_RUN = 2;

export interface RadioInput {
  seed: Track;
  library: Track[];
  recentIds: string[];
  exclude: string[];
  count?: number;
  random?: () => number;
}

function artistKey(track: Track): string | null {
  const artist = track.artist?.trim();
  if (!artist || artist === UNKNOWN_LOCAL_ARTIST) return null;
  return artist.toLocaleLowerCase('tr');
}

function albumKey(track: Track): string | null {
  const album = track.album?.trim();
  return album ? album.toLocaleLowerCase('tr') : null;
}

function scoreTrack(seed: Track, candidate: Track, recent: Set<string>): number {
  let score = 0;
  const seedArtist = artistKey(seed);
  if (seedArtist && seedArtist === artistKey(candidate)) score += 3;
  const seedAlbum = albumKey(seed);
  if (seedAlbum && seedAlbum === albumKey(candidate)) score += 2;
  if (seed.folderId != null && seed.folderId === candidate.folderId) score += 1;
  if (recent.has(candidate.id)) score -= 4;
  return score;
}

/** Picks a continuation set of local tracks similar to the seed. Pure; inject `random` for determinism. */
export function pickRadioTracks(input: RadioInput): Track[] {
  const { seed, library, recentIds, exclude } = input;
  const count = Math.max(0, input.count ?? DEFAULT_COUNT);
  const random = input.random ?? Math.random;
  const blocked = new Set<string>([seed.id, ...exclude]);
  const recent = new Set(recentIds);

  const seen = new Set<string>();
  const pool: Track[] = [];
  for (const t of library) {
    if (!t.localUrl || blocked.has(t.id) || seen.has(t.id)) continue;
    seen.add(t.id);
    pool.push(t);
  }
  if (pool.length === 0 || count === 0) return [];

  // Shuffle first so the stable sort below breaks score ties randomly.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const ranked = pool
    .map((track) => ({ track, score: scoreTrack(seed, track, recent) }))
    .sort((a, b) => b.score - a.score)
    .map((e) => e.track);

  const picked: Track[] = [];
  while (picked.length < count && ranked.length > 0) {
    const last = picked.slice(-MAX_SAME_ARTIST_RUN).map(artistKey);
    const runFull =
      last.length === MAX_SAME_ARTIST_RUN && last[0] !== null && last.every((a) => a === last[0]);
    let idx = 0;
    if (runFull) {
      const found = ranked.findIndex((t) => artistKey(t) !== last[0]);
      idx = found >= 0 ? found : 0;
    }
    picked.push(ranked.splice(idx, 1)[0]);
  }
  return picked;
}
