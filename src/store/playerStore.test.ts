import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import { DEMO_LIKED_TRACKS, DEMO_PLAYLISTS } from '../data/demoData';

describe('playerStore', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
  });

  it('mutes and restores the selected remote device rather than the local SDK', async () => {
    const remoteVolume = vi.fn().mockResolvedValue(undefined);
    const sdkVolume = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({
      mode: 'spotify', playbackSource: 'spotify', deviceId: 'remote', localDeviceId: 'tono',
      apiClient: { setVolume: remoteVolume } as any,
      sdkController: { setVolume: sdkVolume, disconnect: vi.fn() } as any,
      playback: { ...usePlayerStore.getState().playback, volume: 0.08, muted: false },
    });
    await usePlayerStore.getState().toggleMute();
    expect(remoteVolume).toHaveBeenLastCalledWith(0, 'remote');
    await usePlayerStore.getState().toggleMute();
    expect(remoteVolume).toHaveBeenLastCalledWith(8, 'remote');
    expect(sdkVolume).not.toHaveBeenCalled();
  });

  it('cycles repeat modes off -> context -> track -> off and toggles shuffle', async () => {
    const s = usePlayerStore.getState();
    expect(s.playback.repeatMode).toBe('off');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('context');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('track');
    await s.cycleRepeat();
    expect(usePlayerStore.getState().playback.repeatMode).toBe('off');
    await s.toggleShuffle();
    expect(usePlayerStore.getState().playback.shuffle).toBe(true);
  });

  it('rolls back optimistic toggleLike and emits toast when Spotify API rejects', async () => {
    const track = DEMO_LIKED_TRACKS[0];
    const failingApi = {
      removeTrack: vi.fn().mockRejectedValue(new Error('Network fail')),
      saveTrack: vi.fn().mockRejectedValue(new Error('Network fail')),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: failingApi });

    expect(usePlayerStore.getState().savedTrackIds.has(track.id)).toBe(true);
    await usePlayerStore.getState().toggleLike(track);
    expect(usePlayerStore.getState().savedTrackIds.has(track.id)).toBe(true);
    expect(usePlayerStore.getState().toasts.length).toBeGreaterThan(0);
  });

  it('ignores stale search responses when a newer query supersedes them', async () => {
    let resolveFirst!: (v: any) => void;
    const firstPromise = new Promise((r) => {
      resolveFirst = r;
    });
    const api = {
      searchTracks: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce([
          { id: 'new', uri: 'spotify:track:new', name: 'New', artist: 'A', durationMs: 1000 },
        ]),
      checkSavedTracks: vi.fn().mockResolvedValue([false]),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: api });

    const p1 = usePlayerStore.getState().runSearchNow('old');
    const p2 = usePlayerStore.getState().runSearchNow('new');
    await p2;
    resolveFirst([
      { id: 'old', uri: 'spotify:track:old', name: 'Old', artist: 'B', durationMs: 1000 },
    ]);
    await p1;

    expect(usePlayerStore.getState().searchResults.map((t) => t.id)).toEqual(['new']);
  });

  it('adds a track to a demo playlist and updates trackCount', async () => {
    const playlist = DEMO_PLAYLISTS[0];
    const before = playlist.trackCount;
    await usePlayerStore.getState().addTrackToPlaylist(playlist.id, DEMO_LIKED_TRACKS[0]);
    const updated = usePlayerStore.getState().playlists.find((p) => p.id === playlist.id)!;
    expect(updated.trackCount).toBe(before + 1);
  });

  it('creates a new playlist, removes a track from it, and queues tracks', async () => {
    const created = await usePlayerStore.getState().createPlaylist('Gece Mix');
    expect(created?.name).toBe('Gece Mix');
    await usePlayerStore.getState().addTrackToPlaylist(created!.id, DEMO_LIKED_TRACKS[0]);
    expect(
      usePlayerStore.getState().playlists.find((p) => p.id === created!.id)?.trackCount
    ).toBe(1);
    await usePlayerStore.getState().removeTrackFromPlaylist(created!.id, DEMO_LIKED_TRACKS[0]);
    expect(
      usePlayerStore.getState().playlists.find((p) => p.id === created!.id)?.trackCount
    ).toBe(0);

    await usePlayerStore.getState().addToQueue(DEMO_LIKED_TRACKS[1]);
    expect(usePlayerStore.getState().queueTracks.map((t) => t.id)).toEqual([DEMO_LIKED_TRACKS[1].id]);
  });
});
