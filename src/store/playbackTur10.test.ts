import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import { runtime } from './player/runtime';
import { localAudioEngine } from '../lib/localAudioEngine';
import type { Track } from '../types/spotify';

function lt(id: string): Track {
  return {
    id,
    uri: `local:track:${id}`,
    name: id,
    artist: 'A',
    durationMs: 180_000,
    localUrl: `blob:mock-${id}`,
    isLocal: true,
    folderId: null,
  };
}

describe('playTrack local catch branch', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    usePlayerStore.getState().resetToDemo();
    usePlayerStore.setState({ toasts: [] });
    vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
  });

  it('stays silent and returns false when a newer action superseded the failed play', async () => {
    vi.spyOn(localAudioEngine, 'play').mockImplementation(async () => {
      runtime.playbackActionCounter++;
      throw new DOMException('aborted', 'AbortError');
    });
    const before = usePlayerStore.getState().playback;
    const ok = await usePlayerStore.getState().playTrack(lt('a'), [lt('a')]);
    expect(ok).toBe(false);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('oynatılamadı'))).toBe(false);
    expect(usePlayerStore.getState().playback.isPlaying).toBe(before.isPlaying);
  });

  it('still toasts when the failed play is the current action', async () => {
    vi.spyOn(localAudioEngine, 'play').mockRejectedValue(new Error('bad format'));
    const ok = await usePlayerStore.getState().playTrack(lt('a'), [lt('a')]);
    expect(ok).toBe(false);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('Yerel ses dosyası oynatılamadı'))).toBe(true);
  });
});

describe('nextTrack playLocal skip loop', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    usePlayerStore.getState().resetToDemo();
    usePlayerStore.setState({ toasts: [] });
    vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
  });

  it('continues from the current track in the pool when the failed queued track is not in the pool', async () => {
    const pool = [lt('p1'), lt('p2'), lt('p3')];
    const queued = lt('q1');
    const s = usePlayerStore.getState();
    usePlayerStore.setState({
      mode: 'local',
      playbackSource: 'local',
      queueTracks: [queued],
      localTracks: pool,
      localPlaybackTracks: pool,
      playback: { ...s.playback, currentTrack: pool[0], repeatMode: 'off', shuffle: false, isPlaying: true },
    });
    const play = vi.spyOn(localAudioEngine, 'play').mockRejectedValue(new Error('bad'));
    await usePlayerStore.getState().nextTrack();
    expect(play).toHaveBeenCalledTimes(3);
    expect(play.mock.calls[0][0]).toEqual(expect.objectContaining({ id: 'q1' }));
    expect(play.mock.calls[1][0]).toEqual(expect.objectContaining({ id: 'p2' }));
    expect(play.mock.calls[2][0]).toEqual(expect.objectContaining({ id: 'p3' }));
  });

  it('makes a single attempt when neither the failed track nor the current track is in the pool', async () => {
    const pool = [lt('p1'), lt('p2'), lt('p3')];
    const queued = lt('q1');
    const s = usePlayerStore.getState();
    usePlayerStore.setState({
      mode: 'local',
      playbackSource: 'local',
      queueTracks: [queued],
      localTracks: pool,
      localPlaybackTracks: pool,
      playback: { ...s.playback, currentTrack: lt('x1'), repeatMode: 'off', shuffle: false, isPlaying: true },
    });
    const play = vi.spyOn(localAudioEngine, 'play').mockRejectedValue(new Error('bad'));
    await usePlayerStore.getState().nextTrack();
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ id: 'q1' }), expect.any(Number));
  });
});
