import { useEffect, useState } from 'react';
import { fetchLyrics, type LyricsResult } from '../lib/lyrics';
import { usePlayerStore } from '../store/playerStore';
import { useZenPreferencesStore } from '../store/zenPreferencesStore';

export interface UseLyricsState {
  status: 'off' | 'loading' | 'ready';
  result: LyricsResult | null;
}

interface Settled {
  key: string;
  result: LyricsResult;
}

function lyricsKey(t: { id: string; name: string; artist: string }): string {
  return `${t.id}\u0000${t.name}\u0000${t.artist}`;
}

/**
 * Privacy: when `lyricsEnabled` is false this hook never calls fetch.
 */
export function useLyrics(): UseLyricsState {
  const enabled = useZenPreferencesStore((s) => s.lyricsEnabled);
  const track = usePlayerStore((s) => s.playback.currentTrack);
  const trackId = track?.id ?? null;
  const trackName = track?.name;
  const trackArtist = track?.artist;
  const durationSec = Math.round((track?.durationMs ?? 0) / 1000);
  const key = track ? lyricsKey(track) : null;
  const [settled, setSettled] = useState<Settled | null>(null);
  // Local files: until tags are read the artist is a filename fallback, so a lookup would leak junk.
  const isLocal = Boolean(track && (track.localUrl || track.id.startsWith('local-')));
  const skipLocal = isLocal && (track?.tagsResolved !== true || !track?.album);

  useEffect(() => {
    if (!enabled || !track || skipLocal) return;
    const controller = new AbortController();
    const settledKey = lyricsKey(track);
    fetchLyrics(
      { name: track.name, artist: track.artist, album: track.album, durationMs: track.durationMs },
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) setSettled({ key: settledKey, result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettled({ key: settledKey, result: { kind: 'none' } });
      });
    return () => controller.abort();
    // Refetch when the track identity, enriched tags/duration, or the toggle change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, trackId, trackName, trackArtist, durationSec, skipLocal]);

  if (!enabled) return { status: 'off', result: null };
  if (!track) return { status: 'off', result: null };
  if (skipLocal) return { status: 'ready', result: { kind: 'none' } };
  if (settled && settled.key === key) return { status: 'ready', result: settled.result };
  return { status: 'loading', result: null };
}
