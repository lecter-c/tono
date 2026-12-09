import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../lib/spotify-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/spotify-auth')>();
  return {
    ...actual,
    saveTokens: vi.fn(),
    clearSavedTokens: vi.fn(),
    loadSavedTokens: vi.fn(() => ({
      accessToken: 'a',
      refreshToken: 'r',
      clientId: 'c',
      expiresAt: Date.now() + 3_600_000,
    })),
  };
});

const getCurrentUserId = vi.fn();
vi.mock('../lib/spotify-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/spotify-api')>();
  class FakeClient {
    getCurrentUserId = getCurrentUserId;
    getLikedTracks = vi.fn(async () => ({ items: [], total: 0 }));
    getUserPlaylists = vi.fn(async () => ({ items: [], total: 0 }));
    getPlaybackState = vi.fn(async () => null);
    transferPlayback = vi.fn(async () => {});
    getDevices = vi.fn(async () => []);
  }
  return { ...actual, SpotifyApiClient: FakeClient };
});

let sdkOpts: { onReady: (id: string) => void } | null = null;
vi.mock('../lib/spotify-sdk', () => ({
  SpotifyWebPlayerController: class {
    init = vi.fn(async (opts: { onReady: (id: string) => void }) => {
      sdkOpts = opts;
    });
    disconnect = vi.fn();
  },
}));

import { usePlayerStore } from './playerStore';
import { SpotifyAuthError, SpotifyTransientError } from '../lib/spotify-api';
import { cancelSpotifyReconnect, stopRemotePolling, runtime } from './player/runtime';

const tokens = { accessToken: 'a', refreshToken: 'r', clientId: 'c', expiresAt: Date.now() + 3_600_000 };

describe('spotify auto reconnect', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getCurrentUserId.mockReset();
    cancelSpotifyReconnect();
    runtime.rateLimitedUntil = 0;
  });
  afterEach(() => {
    cancelSpotifyReconnect();
    usePlayerStore.getState().resetToDemo();
    vi.useRealTimers();
  });

  it('retries connect 5s after a transient failure', async () => {
    getCurrentUserId.mockRejectedValueOnce(new Error('network down')).mockResolvedValue('u');
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    expect(usePlayerStore.getState().connectionStatus).toBe('disconnected');
    expect(getCurrentUserId).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(4_900);
    expect(getCurrentUserId).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(getCurrentUserId).toHaveBeenCalledTimes(2);
    expect(runtime.reconnectTimer).toBeNull();
  });

  it('while offline waits for the online event, then retries', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    getCurrentUserId.mockRejectedValueOnce(new Error('network down')).mockResolvedValue('u');
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    expect(getCurrentUserId).toHaveBeenCalledTimes(1);
    expect(runtime.reconnectTimer).toBeNull();
    expect(runtime.reconnectOnlineHandler).toBeTypeOf('function');

    await vi.advanceTimersByTimeAsync(300_000);
    expect(getCurrentUserId).toHaveBeenCalledTimes(1);

    onLine.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(10);
    expect(getCurrentUserId).toHaveBeenCalledTimes(2);
    onLine.mockRestore();
  });

  it('does not retry after SpotifyAuthError', async () => {
    getCurrentUserId.mockRejectedValue(new SpotifyAuthError());
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(getCurrentUserId).toHaveBeenCalledTimes(1);
    expect(runtime.reconnectTimer).toBeNull();
  });

  type PollClient = { getPlaybackState: ReturnType<typeof vi.fn>; transferPlayback: ReturnType<typeof vi.fn> };
  async function connectForPolling(): Promise<PollClient> {
    getCurrentUserId.mockResolvedValue('u');
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.advanceTimersByTimeAsync(0);
    runtime.remotePollInFlight = false;
    runtime.remotePollFailures = 0;
    return usePlayerStore.getState().apiClient as unknown as PollClient;
  }

  it('disconnects when remote polling hits SpotifyAuthError', async () => {
    const client = await connectForPolling();
    client.getPlaybackState = vi.fn().mockRejectedValue(new SpotifyAuthError());
    await usePlayerStore.getState().syncRemotePlayback();
    const s = usePlayerStore.getState();
    expect(s.apiClient).toBeNull();
    expect(s.needsReconnect).toBe(true);
    expect(s.toasts.some((t) => t.message === 'Spotify oturumu sona erdi. Lütfen tekrar bağlan.')).toBe(true);
  });

  it('schedules a reconnect after 3 consecutive transient polling failures', async () => {
    const client = await connectForPolling();
    client.getPlaybackState = vi.fn().mockRejectedValue(new SpotifyTransientError());
    await usePlayerStore.getState().syncRemotePlayback();
    await usePlayerStore.getState().syncRemotePlayback();
    expect(runtime.reconnectTimer).toBeNull();
    expect(usePlayerStore.getState().connectionStatus).not.toBe('disconnected');
    await usePlayerStore.getState().syncRemotePlayback();
    expect(usePlayerStore.getState().connectionStatus).toBe('disconnected');
    expect(runtime.reconnectTimer).not.toBeNull();
  });

  it('resets the polling failure counter on success', async () => {
    const client = await connectForPolling();
    client.getPlaybackState = vi
      .fn()
      .mockRejectedValueOnce(new SpotifyTransientError())
      .mockRejectedValueOnce(new SpotifyTransientError())
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new SpotifyTransientError());
    for (let i = 0; i < 4; i++) await usePlayerStore.getState().syncRemotePlayback();
    expect(runtime.remotePollFailures).toBe(1);
    expect(runtime.reconnectTimer).toBeNull();
  });

  it('calls transferPlayback only on the first SDK ready', async () => {
    const client = await connectForPolling();
    expect(sdkOpts).not.toBeNull();
    sdkOpts!.onReady('dev-1');
    expect(client.transferPlayback).toHaveBeenCalledTimes(1);
    sdkOpts!.onReady('dev-1');
    expect(client.transferPlayback).toHaveBeenCalledTimes(1);
  });

  it('does not transferPlayback or toast on SDK ready during an auto retry', async () => {
    getCurrentUserId.mockResolvedValue('u');
    runtime.reconnectInFlight = true;
    await usePlayerStore.getState().connectSpotifyWithTokens(tokens);
    await vi.advanceTimersByTimeAsync(0);
    const client = usePlayerStore.getState().apiClient as unknown as PollClient;
    sdkOpts!.onReady('dev-auto');
    expect(client.transferPlayback).not.toHaveBeenCalled();
    const s = usePlayerStore.getState();
    expect(s.sdkReady).toBe(true);
    expect(s.deviceId).toBe('dev-auto');
    expect(s.toasts.some((t) => t.message === 'Spotify oynatıcı bağlandı.')).toBe(false);
  });

  it('resets remotePollFailures on stopRemotePolling and cancelSpotifyReconnect', () => {
    runtime.remotePollFailures = 2;
    stopRemotePolling();
    expect(runtime.remotePollFailures).toBe(0);
    runtime.remotePollFailures = 2;
    cancelSpotifyReconnect();
    expect(runtime.remotePollFailures).toBe(0);
  });
});
