import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/spotify-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/spotify-auth')>();
  return { ...actual, saveTokens: vi.fn(), clearSavedTokens: vi.fn() };
});

const getLikedTracks = vi.fn();
const getUserPlaylistsMock = vi.fn(async (..._a: number[]) => ({ items: [] as unknown[], total: 0 }));
vi.mock('../lib/spotify-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/spotify-api')>();
  class FakeClient {
    getCurrentUserId = vi.fn(async () => 'u');
    getLikedTracks = getLikedTracks;
    getUserPlaylists = getUserPlaylistsMock;
    getPlaybackState = vi.fn(async () => null);
    transferPlayback = vi.fn(async () => {});
    getDevices = vi.fn(async () => []);
  }
  return { ...actual, SpotifyApiClient: FakeClient };
});

vi.mock('../lib/spotify-sdk', () => ({
  SpotifyWebPlayerController: class {
    init = vi.fn(async () => {});
    disconnect = vi.fn();
  },
}));

import { usePlayerStore } from './playerStore';
import { cancelSpotifyReconnect, stopRemotePolling, runtime } from './player/runtime';
import type { Track } from '../types/spotify';

const tokens = { accessToken: 'a', refreshToken: 'r', clientId: 'c', expiresAt: Date.now() + 3_600_000 };
const mk = (i: number) => ({ id: `t${i}`, uri: `spotify:track:t${i}`, name: `T${i}` }) as unknown as Track;
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => mk(from + i));

describe('auto reconnect resumes truncated liked pagination', () => {
  beforeEach(() => {
    getLikedTracks.mockReset();
    cancelSpotifyReconnect();
    stopRemotePolling();
    usePlayerStore.getState().resetToDemo();
  });

  it('fetches only the missing pages from the existing offset', async () => {
    getLikedTracks.mockImplementation(async (off: number) => ({ items: range(off, Math.min(off + 50, 120)), total: 120 }));
    usePlayerStore.setState({ likedTracks: range(0, 50), likedTotal: 120 });
    runtime.reconnectInFlight = true;
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.waitFor(() => expect(usePlayerStore.getState().likedTracks.length).toBe(120));
    expect(getLikedTracks.mock.calls.map((c) => c[0])).toEqual([50, 100]);
    expect(new Set(usePlayerStore.getState().likedTracks.map((t) => t.id)).size).toBe(120);
    stopRemotePolling();
  });

  it('does not refetch when the list is already complete', async () => {
    getLikedTracks.mockImplementation(async () => ({ items: [], total: 0 }));
    usePlayerStore.setState({ likedTracks: range(0, 50), likedTotal: 50 });
    runtime.reconnectInFlight = true;
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await new Promise((r) => setTimeout(r, 20));
    expect(getLikedTracks).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().likedTracks.length).toBe(50);
    stopRemotePolling();
  });
});

describe('auto reconnect resumes truncated playlist pagination', () => {
  beforeEach(() => {
    getLikedTracks.mockReset();
    getUserPlaylistsMock.mockReset();
    cancelSpotifyReconnect();
    stopRemotePolling();
    usePlayerStore.getState().resetToDemo();
  });

  const mkPl = (i: number) => ({ id: `p${i}`, name: `P${i}`, trackCount: 0, isWritable: true }) as never;

  it('continues from playlists.length and dedupes by id', async () => {
    getLikedTracks.mockImplementation(async () => ({ items: [], total: 0 }));
    getUserPlaylistsMock.mockImplementation(async (off: number) => ({
      items: Array.from({ length: Math.min(50, 120 - off) }, (_, i) => mkPl(off + i)),
      total: 120,
    }));
    runtime.playlistsTotal = 120;
    usePlayerStore.setState({
      likedTracks: range(0, 1),
      likedTotal: 1,
      playlists: Array.from({ length: 50 }, (_, i) => mkPl(i)),
    });
    runtime.reconnectInFlight = true;
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.waitFor(() => expect(usePlayerStore.getState().playlists.length).toBe(120));
    expect(getUserPlaylistsMock.mock.calls.map((c) => c[0])).toEqual([50, 100]);
    expect(new Set(usePlayerStore.getState().playlists.map((p) => p.id)).size).toBe(120);
    stopRemotePolling();
  });
});

describe('liked pagination preserves toggleLike changes', () => {
  beforeEach(() => {
    getLikedTracks.mockReset();
    getUserPlaylistsMock.mockReset();
    getUserPlaylistsMock.mockImplementation(async () => ({ items: [], total: 0 }));
    cancelSpotifyReconnect();
    stopRemotePolling();
    usePlayerStore.getState().resetToDemo();
  });

  it('keeps a like added while later pages load', async () => {
    let releaseSecond: () => void = () => {};
    getLikedTracks.mockImplementation(async (off: number) => {
      if (off === 0) return { items: range(0, 50), total: 100 };
      await new Promise<void>((r) => { releaseSecond = r; });
      return { items: range(50, 100), total: 100 };
    });
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.waitFor(() => expect(getLikedTracks).toHaveBeenCalledTimes(2));
    const extra = mk(999);
    usePlayerStore.setState((s) => ({
      likedTracks: [extra, ...s.likedTracks],
      savedTrackIds: new Set([...s.savedTrackIds, extra.id]),
    }));
    releaseSecond();
    await vi.waitFor(() => expect(usePlayerStore.getState().likedTracks.length).toBe(101));
    expect(usePlayerStore.getState().likedTracks.some((t) => t.id === 't999')).toBe(true);
    stopRemotePolling();
  });
});

describe('playlistsTotal reset', () => {
  it('resetToDemo and disconnectSpotify zero runtime.playlistsTotal', () => {
    runtime.playlistsTotal = 99;
    usePlayerStore.getState().resetToDemo();
    expect(runtime.playlistsTotal).toBe(0);
    runtime.playlistsTotal = 99;
    usePlayerStore.getState().disconnectSpotify();
    expect(runtime.playlistsTotal).toBe(0);
  });
});

describe('addTrackToPlaylist error toasts', () => {
  beforeEach(() => usePlayerStore.getState().resetToDemo());

  it('toasts when playlist is unknown', async () => {
    expect(await usePlayerStore.getState().addTrackToPlaylist('nope', mk(1))).toBe(false);
    expect(usePlayerStore.getState().toasts.some((t) => t.message === 'Liste bulunamadı.')).toBe(true);
  });

  it('toasts when Spotify is not connected', async () => {
    usePlayerStore.setState({
      sessionMode: 'spotify',
      mode: 'spotify',
      apiClient: null,
      playlists: [{ id: 'px', name: 'X', trackCount: 0, isWritable: true }] as never,
    });
    expect(await usePlayerStore.getState().addTrackToPlaylist('px', mk(1))).toBe(false);
    expect(usePlayerStore.getState().toasts.some((t) => t.message === 'Spotify bağlı değil.')).toBe(true);
  });
});

describe('addTrackToPlaylist return value', () => {
  beforeEach(() => usePlayerStore.getState().resetToDemo());

  it('returns false when the playlist is unknown, true on success', async () => {
    const track = mk(1);
    expect(await usePlayerStore.getState().addTrackToPlaylist('nope', track)).toBe(false);
    const pl = usePlayerStore.getState().playlists.find((p) => p.isWritable);
    if (pl) expect(await usePlayerStore.getState().addTrackToPlaylist(pl.id, track)).toBe(true);
  });

  it('returns false when the API rejects', async () => {
    const pl = usePlayerStore.getState().playlists[0];
    usePlayerStore.setState({
      mode: 'spotify',
      sessionMode: 'spotify',
      apiClient: { addTrackToPlaylist: vi.fn().mockRejectedValue(new Error('x')) } as never,
    });
    expect(await usePlayerStore.getState().addTrackToPlaylist(pl.id, mk(2))).toBe(false);
  });
});
