import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SpotifyApiClient } from '../lib/spotify-api';
import { usePlayerStore } from './playerStore';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { createSocketGeometry } from '../components/deck3d/buttonGeometries';
import { DEMO_LIKED_TRACKS } from '../data/demoData';
import { localAudioEngine } from '../lib/localAudioEngine';

describe('Final review TDD fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    usePlayerStore.getState().resetToDemo();
  });

  it('sends the refreshed nextToken on 401 retry even if getToken closure is unchanged', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(
      () => 'expired-token',
      async () => 'fresh-token-123'
    );
    await api.getUserPlaylists(0, 50);

    const secondInit = fetchMock.mock.calls[1][1] as RequestInit;
    const headers = secondInit.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer fresh-token-123');
  });

  it('preserves session-expired error toast and sets needsReconnect on SpotifyAuthError', async () => {
    const track = DEMO_LIKED_TRACKS[0];
    const { SpotifyAuthError } = await import('../lib/spotify-api');
    const failingApi = {
      removeTrack: vi.fn().mockRejectedValue(new SpotifyAuthError()),
      saveTrack: vi.fn().mockRejectedValue(new SpotifyAuthError()),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: failingApi });

    await usePlayerStore.getState().toggleLike(track);

    const state = usePlayerStore.getState();
    expect(state.mode).toBe('demo');
    expect(state.needsReconnect).toBe(true);
    expect(state.toasts.some((t) => t.tone === 'error' && /oturumu sona erdi/i.test(t.message))).toBe(true);
  });

  it('rolls back only the failed track in overlapping toggleLike calls without clobbering a succeeded call', async () => {
    const t1 = DEMO_LIKED_TRACKS[0];
    const t2 = DEMO_LIKED_TRACKS[1];
    let rejectFirst!: (err: Error) => void;
    const firstPromise = new Promise<void>((_, rej) => {
      rejectFirst = rej;
    });
    const api = {
      removeTrack: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce(undefined),
      saveTrack: vi.fn().mockResolvedValue(undefined),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: api });

    const p1 = usePlayerStore.getState().toggleLike(t1);
    const p2 = usePlayerStore.getState().toggleLike(t2);
    await p2; // t2 succeeded in being removed
    rejectFirst(new Error('fail t1'));
    await p1; // t1 failed and should roll back, while t2 stays removed

    expect(usePlayerStore.getState().savedTrackIds.has(t1.id)).toBe(true);
    expect(usePlayerStore.getState().savedTrackIds.has(t2.id)).toBe(false);
  });

  it('ignores keyboard shortcuts on Radix sliders and when a modal dialog is open', () => {
    const onToggleStudio = vi.fn();
    function TestUI() {
      useKeyboardShortcuts({ onToggleStudio });
      return (
        <div>
          <div role="slider" tabIndex={0} aria-label="slider" />
          <div role="dialog" aria-modal="true" />
        </div>
      );
    }

    const { getByLabelText } = render(<TestUI />);
    const slider = getByLabelText('slider');
    slider.focus();
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'c' });
    expect(onToggleStudio).not.toHaveBeenCalled();
  });

  it('slices contextTracks starting from clicked track index when playing track #55+', async () => {
    const tracks = Array.from({ length: 65 }, (_, i) => ({
      id: `t-${i}`,
      uri: `spotify:track:t-${i}`,
      name: `Track ${i}`,
      artist: 'Artist',
      durationMs: 180000,
    }));
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({
      mode: 'spotify',
      deviceId: 'dev-1',
      apiClient: { play: playMock } as any,
    });

    await usePlayerStore.getState().playTrack(tracks[55], tracks, null);
    const body = playMock.mock.calls[0][1] as { uris: string[]; offset?: { uri: string } };
    expect(body.uris[0]).toBe('spotify:track:t-55');
    expect(body.uris[1]).toBe('spotify:track:t-56');
    expect(body.uris[10]).toBe('spotify:track:t-0');
    expect(body.uris).toHaveLength(65);
  });

  it('caps the Spotify uris queue at 100, circular from the selected track', async () => {
    const tracks = Array.from({ length: 150 }, (_, i) => ({
      id: `t-${i}`,
      uri: `spotify:track:t-${i}`,
      name: `Track ${i}`,
      artist: 'Artist',
      durationMs: 180000,
    }));
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({ mode: 'spotify', deviceId: 'dev-1', apiClient: { play: playMock } as any });

    await usePlayerStore.getState().playTrack(tracks[120], tracks, null);
    const body = playMock.mock.calls[0][1] as { uris: string[] };
    expect(body.uris).toHaveLength(100);
    expect(body.uris[0]).toBe('spotify:track:t-120');
    expect(body.uris[29]).toBe('spotify:track:t-149');
    expect(body.uris[30]).toBe('spotify:track:t-0');
    expect(body.uris[99]).toBe('spotify:track:t-69');
  });

  it('does not call Spotify and toasts when the list has no spotify: tracks', async () => {
    const local = Array.from({ length: 3 }, (_, i) => ({
      id: `l-${i}`,
      uri: `local:l-${i}`,
      name: `L ${i}`,
      artist: 'A',
      durationMs: 1000,
    }));
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({ mode: 'spotify', deviceId: 'dev-1', apiClient: { play: playMock } as any });
    const before = usePlayerStore.getState().playback.currentTrack;

    await usePlayerStore.getState().playTrack(local[0], local, null);

    expect(playMock).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().playback.currentTrack).toBe(before);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('çalınabilecek parça yok'))).toBe(true);
  });

  it('exits without writing currentTrack when the clicked track is not spotify-playable', async () => {
    const list = [
      { id: 'l-0', uri: 'local:l-0', name: 'L', artist: 'A', durationMs: 1000 },
      { id: 's-0', uri: 'spotify:track:s-0', name: 'S', artist: 'A', durationMs: 1000 },
    ];
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({ mode: 'spotify', deviceId: 'dev-1', apiClient: { play: playMock } as any });
    const before = usePlayerStore.getState().playback.currentTrack;

    await usePlayerStore.getState().playTrack(list[0], list, null);

    expect(playMock).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().playback.currentTrack).toBe(before);
  });

  it('shows the "first 100" toast at most once per session', async () => {
    const tracks = Array.from({ length: 150 }, (_, i) => ({
      id: `t-${i}`,
      uri: `spotify:track:t-${i}`,
      name: `Track ${i}`,
      artist: 'Artist',
      durationMs: 180000,
    }));
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({ mode: 'spotify', deviceId: 'dev-1', apiClient: { play: playMock } as any });
    await usePlayerStore.getState().playTrack(tracks[0], tracks, null);
    await usePlayerStore.getState().playTrack(tracks[1], tracks, null);
    const hits = usePlayerStore.getState().toasts.filter((t) => t.message.includes('ilk 100'));
    expect(hits.length).toBeLessThanOrEqual(1);
  });

  describe('local playback failures', () => {
    const lt = (id: string) => ({
      id,
      uri: `local:${id}`,
      name: id,
      artist: 'A',
      durationMs: 1000,
      localUrl: `blob:${id}`,
      isLocal: true,
    });

    it('auto-advance skips one broken track', async () => {
      const pool = [lt('a'), lt('b'), lt('c')];
      const playSpy = vi
        .spyOn(localAudioEngine, 'play')
        .mockImplementation(async (t) => {
          if (t.id === 'b') throw new Error('bad');
          return 1000;
        });
      usePlayerStore.setState({
        mode: 'local',
        playbackSource: 'local',
        localPlaybackTracks: pool,
        localTracks: pool,
        playback: { ...usePlayerStore.getState().playback, currentTrack: pool[0], isPlaying: true, repeatMode: 'context' },
      });
      await usePlayerStore.getState().nextTrack({ auto: true });
      expect(playSpy.mock.calls.map((c) => c[0].id)).toEqual(['b', 'c']);
      expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c');
      expect(usePlayerStore.getState().playback.isPlaying).toBe(true);
    });

    it('stops after 3 consecutive broken tracks', async () => {
      const pool = [lt('a'), lt('b'), lt('c'), lt('d'), lt('e')];
      const playSpy = vi.spyOn(localAudioEngine, 'play').mockRejectedValue(new Error('bad'));
      vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
      usePlayerStore.setState({
        mode: 'local',
        playbackSource: 'local',
        localPlaybackTracks: pool,
        localTracks: pool,
        playback: { ...usePlayerStore.getState().playback, currentTrack: pool[0], isPlaying: true, repeatMode: 'context' },
      });
      await usePlayerStore.getState().nextTrack({ auto: true });
      expect(playSpy).toHaveBeenCalledTimes(3);
      const s = usePlayerStore.getState();
      expect(s.playback.isPlaying).toBe(false);
      expect(s.toasts.some((t) => t.message === 'Art arda 3 parça çalınamadı; çalma durduruldu.')).toBe(true);
    });

    it('manual next skips a broken track', async () => {
      const pool = [lt('a'), lt('b'), lt('c')];
      const playSpy = vi.spyOn(localAudioEngine, 'play').mockImplementation(async (t) => {
        if (t.id === 'b') throw new Error('bad');
        return 1000;
      });
      usePlayerStore.setState({
        mode: 'local',
        playbackSource: 'local',
        localPlaybackTracks: pool,
        localTracks: pool,
        playback: { ...usePlayerStore.getState().playback, currentTrack: pool[0], isPlaying: true, repeatMode: 'context' },
      });
      await usePlayerStore.getState().nextTrack();
      expect(playSpy.mock.calls.map((c) => c[0].id)).toEqual(['b', 'c']);
      expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c');
    });

    it('auto advance with repeat off does not wrap past broken trailing tracks', async () => {
      const pool = [lt('a'), lt('b'), lt('c'), lt('d')];
      const playSpy = vi.spyOn(localAudioEngine, 'play').mockImplementation(async (t) => {
        if (t.id === 'c' || t.id === 'd') throw new Error('bad');
        return 1000;
      });
      vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
      usePlayerStore.setState({
        mode: 'local',
        playbackSource: 'local',
        localPlaybackTracks: pool,
        localTracks: pool,
        playback: { ...usePlayerStore.getState().playback, currentTrack: pool[1], isPlaying: true, repeatMode: 'off', shuffle: false },
      });
      await usePlayerStore.getState().nextTrack({ auto: true });
      expect(playSpy.mock.calls.map((c) => c[0].id)).toEqual(['c', 'd']);
      expect(usePlayerStore.getState().playback.isPlaying).toBe(false);
    });

    it('a new playTrack during the skip loop stops the loop', async () => {
      const pool = [lt('a'), lt('b'), lt('c'), lt('d')];
      const playSpy = vi.spyOn(localAudioEngine, 'play').mockImplementation(async (t) => {
        if (t.id === 'b') {
          void usePlayerStore.getState().playTrack(pool[3], pool);
          throw new Error('bad');
        }
        return 1000;
      });
      usePlayerStore.setState({
        mode: 'local',
        playbackSource: 'local',
        localPlaybackTracks: pool,
        localTracks: pool,
        playback: { ...usePlayerStore.getState().playback, currentTrack: pool[0], isPlaying: true, repeatMode: 'context' },
      });
      await usePlayerStore.getState().nextTrack({ auto: true });
      await Promise.resolve();
      expect(playSpy.mock.calls.map((c) => c[0].id)).toEqual(['b', 'd']);
    });
  });

  it('uris early exit does not pause the local engine', async () => {
    const list = [
      { id: 'l-0', uri: 'local:l-0', name: 'L', artist: 'A', durationMs: 1000 },
      { id: 's-0', uri: 'spotify:track:s-0', name: 'S', artist: 'A', durationMs: 1000 },
    ];
    const pauseSpy = vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({ mode: 'local', playbackSource: 'local', deviceId: 'dev-1', apiClient: { play: playMock } as any });

    const ok1 = await usePlayerStore.getState().playTrack(list[0], list, null);
    const ok2 = await usePlayerStore.getState().playTrack(list[0], [list[0]], null);

    expect(ok1).toBe(false);
    expect(ok2).toBe(false);
    expect(pauseSpy).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().mode).toBe('local');
    expect(usePlayerStore.getState().playbackSource).toBe('local');
  });

  it('creates a hollow recessed socket cavity with open center', () => {
    const geo = createSocketGeometry('keycap', false);
    const pos = geo.attributes.position;
    let centerVertexCount = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.hypot(pos.getX(i), pos.getY(i)) < 0.25) centerVertexCount++;
    }
    expect(centerVertexCount).toBe(0);
    geo.dispose();
  });
});
