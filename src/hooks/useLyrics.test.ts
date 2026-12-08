import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useLyrics } from './useLyrics';
import { clearLyricsCache } from '../lib/lyrics';
import { usePlayerStore } from '../store/playerStore';
import { useZenPreferencesStore } from '../store/zenPreferencesStore';

const baseTrack = { id: 't1', name: 'Song', artist: 'Artist', durationMs: 180_000 };

function setTrack(t: typeof baseTrack) {
  usePlayerStore.setState((s) => ({
    playback: { ...s.playback, currentTrack: t as never },
  }));
}

describe('useLyrics', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    clearLyricsCache();
    useZenPreferencesStore.getState().resetPreferences();
    fetchSpy = vi.fn(async () => new Response(JSON.stringify({ plainLyrics: 'la la' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    setTrack(baseTrack);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never calls fetch while lyrics are disabled (privacy guarantee)', async () => {
    const { result, rerender } = renderHook(() => useLyrics());
    expect(result.current).toEqual({ status: 'off', result: null });
    act(() => setTrack({ ...baseTrack, id: 't2', name: 'Other' }));
    rerender();
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.current.status).toBe('off');
  });

  it('fetches once enabled and refetches on track change', async () => {
    act(() => useZenPreferencesStore.getState().setLyricsEnabled(true));
    const { result } = renderHook(() => useLyrics());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.result).toEqual({ kind: 'plain', text: 'la la' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    act(() => setTrack({ ...baseTrack, id: 't2', name: 'Other' }));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });
});
