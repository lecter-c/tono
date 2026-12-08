import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import type { RemotePlaybackSnapshot } from '../lib/spotify-api';

function makeSnapshot(deviceId: string): RemotePlaybackSnapshot {
  return {
    deviceId,
    deviceName: deviceId,
    isPlaying: true,
    progressMs: 30_000,
    durationMs: 200_000,
    track: { id: 'r1', uri: 'spotify:track:r1', name: 'Uzak Şarkı', artist: 'Sanatçı', durationMs: 200_000 },
    shuffle: true,
    repeatMode: 'context',
    contextUri: 'spotify:playlist:p1',
  };
}

describe('remote playback sync', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    usePlayerStore.getState().resetToDemo();
  });

  it('adopts state of a remote device without touching volume', async () => {
    const getPlaybackState = vi.fn().mockResolvedValue(makeSnapshot('phone'));
    usePlayerStore.setState({
      mode: 'spotify',
      sessionMode: 'spotify',
      playbackSource: 'spotify',
      localDeviceId: 'tono',
      deviceId: 'tono',
      apiClient: { getPlaybackState, getAvailableDevices: vi.fn().mockResolvedValue([]) } as any,
    });
    const volumeBefore = usePlayerStore.getState().playback.volume;

    await usePlayerStore.getState().syncRemotePlayback();

    const st = usePlayerStore.getState();
    expect(st.deviceId).toBe('phone');
    expect(st.playback.currentTrack?.name).toBe('Uzak Şarkı');
    expect(st.playback.isPlaying).toBe(true);
    expect(st.playback.positionMs).toBe(30_000);
    expect(st.playback.volume).toBe(volumeBefore);
    expect(st.connectionStatus).toBe('playing');
  });

  it('leaves playback untouched when the local SDK device is active', async () => {
    const getPlaybackState = vi.fn().mockResolvedValue(makeSnapshot('tono'));
    usePlayerStore.setState({
      mode: 'spotify',
      sessionMode: 'spotify',
      playbackSource: 'spotify',
      localDeviceId: 'tono',
      deviceId: 'tono',
      apiClient: { getPlaybackState } as any,
    });
    const before = usePlayerStore.getState().playback;

    await usePlayerStore.getState().syncRemotePlayback();

    expect(getPlaybackState).toHaveBeenCalled();
    expect(usePlayerStore.getState().playback).toBe(before);
    expect(usePlayerStore.getState().deviceId).toBe('tono');
  });
});
