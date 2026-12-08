import { useEffect, useState } from 'react';
import { fetchLyrics, type LyricsResult } from '../lib/lyrics';
import { usePlayerStore } from '../store/playerStore';
import { useZenPreferencesStore } from '../store/zenPreferencesStore';

export interface UseLyricsState {
  status: 'off' | 'loading' | 'ready';
  result: LyricsResult | null;
}

interface Settled {
  trackId: string;
  result: LyricsResult;
}

/**
 * Privacy: when `lyricsEnabled` is false this hook never calls fetch.
 */
export function useLyrics(): UseLyricsState {
  const enabled = useZenPreferencesStore((s) => s.lyricsEnabled);
  const track = usePlayerStore((s) => s.playback.currentTrack);
  const trackId = track?.id ?? null;
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    if (!enabled || !track) return;
    const controller = new AbortController();
    const id = track.id;
    fetchLyrics(
      { name: track.name, artist: track.artist, album: track.album, durationMs: track.durationMs },
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) setSettled({ trackId: id, result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettled({ trackId: id, result: { kind: 'none' } });
      });
    return () => controller.abort();
    // Refetch only when the track identity or the toggle changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, trackId]);

  if (!enabled) return { status: 'off', result: null };
  if (!track) return { status: 'off', result: null };
  if (settled && settled.trackId === track.id) return { status: 'ready', result: settled.result };
  return { status: 'loading', result: null };
}
