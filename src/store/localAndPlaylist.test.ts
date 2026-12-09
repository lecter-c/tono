import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import { localAudioEngine } from '../lib/localAudioEngine';
import { DEMO_LIKED_TRACKS } from '../data/demoData';
import type { Track } from '../types/spotify';

function makeLocalTrack(id: string, name: string, folderId: string | null = null): Track {
  return {
    id,
    uri: `local:track:${name}`,
    name,
    artist: 'Yerel Ses Dosyası',
    durationMs: 180_000,
    localUrl: `blob:mock-${id}`,
    isLocal: true,
    folderId,
  };
}

describe('Playlist delete/rename & Local catalog + Spotify session isolation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    usePlayerStore.getState().resetToDemo();
  });

  it('deletes an empty playlist in demo mode and returns safely to liked view', async () => {
    const created = await usePlayerStore.getState().createPlaylist('sa lo');
    expect(created).not.toBeNull();
    await usePlayerStore.getState().selectPlaylist(created!.id);
    expect(usePlayerStore.getState().activeView).toBe('playlist');

    const ok = await usePlayerStore.getState().deletePlaylist(created!.id);
    expect(ok).toBe(true);
    expect(usePlayerStore.getState().playlists.some((p) => p.id === created!.id)).toBe(false);
    expect(usePlayerStore.getState().activeView).toBe('liked');
    expect(usePlayerStore.getState().selectedPlaylistId).toBeNull();
  });

  it('calls unfollowPlaylist in Spotify mode and keeps playlist on API error', async () => {
    const unfollowPlaylist = vi
      .fn()
      .mockRejectedValueOnce(new Error('API fail'))
      .mockResolvedValueOnce(undefined);
    usePlayerStore.setState({
      mode: 'spotify',
      sessionMode: 'spotify',
      playbackSource: 'spotify',
      apiClient: { unfollowPlaylist } as any,
      playlists: [
        { id: 'sp-1', uri: 'spotify:playlist:sp-1', name: 'Test SP', trackCount: 0, ownerId: 'u1', isWritable: true },
      ],
    });

    const firstTry = await usePlayerStore.getState().deletePlaylist('sp-1');
    expect(firstTry).toBe(false);
    expect(usePlayerStore.getState().playlists).toHaveLength(1);

    const secondTry = await usePlayerStore.getState().deletePlaylist('sp-1');
    expect(secondTry).toBe(true);
    expect(unfollowPlaylist).toHaveBeenCalledWith('spotify:playlist:sp-1');
    expect(usePlayerStore.getState().playlists).toHaveLength(0);
  });

  it('preserves Spotify session when playing a local track and resumes Spotify playback when returning', async () => {
    vi.spyOn(localAudioEngine, 'play').mockResolvedValue(120_000);
    vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
    const playMock = vi.fn().mockResolvedValue(undefined);
    const pausePlaybackMock = vi.fn().mockResolvedValue(undefined);

    usePlayerStore.setState({
      mode: 'spotify',
      sessionMode: 'spotify',
      playbackSource: 'spotify',
      sdkReady: true,
      deviceId: 'dev-1',
      localDeviceId: 'dev-other',
      apiClient: { play: playMock, pausePlayback: pausePlaybackMock } as any,
      playback: { ...usePlayerStore.getState().playback, isPlaying: true },
    });

    const localTrack = makeLocalTrack('loc-1', 'Local Song');
    await usePlayerStore.getState().playTrack(localTrack, [localTrack], 'local:files');

    expect(usePlayerStore.getState().playbackSource).toBe('local');
    expect(usePlayerStore.getState().sessionMode).toBe('spotify');
    expect(usePlayerStore.getState().apiClient).not.toBeNull();
    expect(pausePlaybackMock).toHaveBeenCalledWith('dev-1');

    const spotifyTracks = DEMO_LIKED_TRACKS.map((t) => ({ ...t, uri: `spotify:track:${t.id}` }));
    await usePlayerStore.getState().playTrack(spotifyTracks[0], spotifyTracks, null);
    expect(usePlayerStore.getState().playbackSource).toBe('spotify');
    expect(usePlayerStore.getState().mode).toBe('spotify');
    expect(playMock).toHaveBeenCalled();
  });

  it('restores the current quiet level before switching from local audio back to Tono Spotify', async () => {
    const setVolume = vi.fn().mockResolvedValue(undefined);
    const play = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({
      mode: 'local', sessionMode: 'spotify', playbackSource: 'local',
      deviceId: 'tono', localDeviceId: 'tono',
      sdkController: { setVolume, disconnect: vi.fn() } as any,
      apiClient: { play } as any,
      playback: { ...usePlayerStore.getState().playback, volume: 0.01, muted: false },
    });
    await usePlayerStore.getState().playTrack(DEMO_LIKED_TRACKS[0]);
    expect(setVolume).toHaveBeenCalledWith(0.01);
    expect(setVolume.mock.invocationCallOrder[0]).toBeLessThan(play.mock.invocationCallOrder[0]);
  });

  it('manages local folders, local playlists, reordering, likes without Spotify API, and context-scoped nextTrack', async () => {
    const playSpy = vi.spyOn(localAudioEngine, 'play').mockResolvedValue(180_000);
    const saveTrackMock = vi.fn();
    usePlayerStore.setState({ sessionMode: 'spotify', apiClient: { saveTrack: saveTrackMock } as any });

    const t1 = makeLocalTrack('l1', 'Track One', 'fld-1');
    const t2 = makeLocalTrack('l2', 'Track Two', 'fld-1');
    const t3 = makeLocalTrack('l3', 'Track Three', null);
    usePlayerStore.setState({ localTracks: [t1, t2, t3] });

    await usePlayerStore.getState().toggleLike(t1);
    expect(usePlayerStore.getState().localLikedIds.has('l1')).toBe(true);
    expect(saveTrackMock).not.toHaveBeenCalled();

    const folder = usePlayerStore.getState().createLocalFolder('Rock');
    expect(folder).not.toBeNull();
    const pl = usePlayerStore.getState().createLocalPlaylist('Favorilerim', folder!.id, ['l1', 'l2']);
    expect(pl?.trackIds).toEqual(['l1', 'l2']);

    usePlayerStore.getState().reorderLocalPlaylistTrack(pl!.id, 'l1', 'l2');
    expect(usePlayerStore.getState().localPlaylists.find((p) => p.id === pl!.id)?.trackIds).toEqual(['l2', 'l1']);

    // Eksik id'li listede id ile taşıma: görünen [a,b,c], ham [a,missing,b,c]
    usePlayerStore.setState((s) => ({
      localPlaylists: s.localPlaylists.map((p) => (p.id === pl!.id ? { ...p, trackIds: ['a', 'missing', 'b', 'c'] } : p)),
    }));
    usePlayerStore.getState().reorderLocalPlaylistTrack(pl!.id, 'b', 'a');
    expect(usePlayerStore.getState().localPlaylists.find((p) => p.id === pl!.id)?.trackIds).toEqual(['b', 'a', 'missing', 'c']);
    usePlayerStore.setState((s) => ({
      localPlaylists: s.localPlaylists.map((p) => (p.id === pl!.id ? { ...p, trackIds: ['l2', 'l1'] } : p)),
    }));

    usePlayerStore.getState().deleteLocalFolder(folder!.id);
    expect(usePlayerStore.getState().localPlaylists.find((p) => p.id === pl!.id)?.folderId).toBeNull();

    await usePlayerStore.getState().playTrack(t2, [t2, t1], `local:playlist:${pl!.id}`);
    await usePlayerStore.getState().addToQueue(t3);
    await usePlayerStore.getState().nextTrack();
    expect(playSpy).toHaveBeenLastCalledWith(t3, expect.any(Number));
    expect(usePlayerStore.getState().queueTracks).toHaveLength(0);

    await usePlayerStore.getState().nextTrack();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('l2');
  });
});