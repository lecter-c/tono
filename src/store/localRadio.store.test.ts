import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePlayerStore } from './playerStore';
import { useUiPreferencesStore } from './uiPreferencesStore';
import { localAudioEngine } from '../lib/localAudioEngine';
import type { Track } from '../types/spotify';

function lt(id: string, artist = 'Yerel Ses Dosyası'): Track {
  return {
    id,
    uri: `local:track:${id}`,
    name: id,
    artist,
    durationMs: 180_000,
    localUrl: `blob:mock-${id}`,
    isLocal: true,
    folderId: null,
  };
}

describe('local radio at end of local context', () => {
  const ctx = [lt('c1', 'A'), lt('c2', 'A'), lt('c3', 'A')];
  const extras = [lt('r1', 'A'), lt('r2', 'B')];

  function setup(repeatMode: 'off' | 'context' | 'track', radio: boolean) {
    useUiPreferencesStore.getState().setLocalRadio(radio);
    const s = usePlayerStore.getState();
    usePlayerStore.setState({
      mode: 'local',
      playbackSource: 'local',
      queueTracks: [],
      localTracks: [...ctx, ...extras],
      localPlaybackTracks: ctx,
      playback: { ...s.playback, currentTrack: ctx[2], repeatMode, shuffle: false, isPlaying: true },
    });
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    usePlayerStore.getState().resetToDemo();
    vi.spyOn(localAudioEngine, 'play').mockResolvedValue(120_000);
    vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
  });

  it('continues with a radio pick outside the context when enabled', async () => {
    setup('off', true);
    await usePlayerStore.getState().nextTrack();
    const st = usePlayerStore.getState();
    const id = st.playback.currentTrack?.id;
    expect(['r1', 'r2']).toContain(id);
    expect(st.localPlaybackTracks.map((x) => x.id).sort()).toEqual(['r1', 'r2']);
  });

  it('wraps to the first track when radio is off', async () => {
    setup('off', false);
    await usePlayerStore.getState().nextTrack();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c1');
  });

  it('wraps to the first track when repeat is context', async () => {
    setup('context', true);
    await usePlayerStore.getState().nextTrack();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c1');
  });

  it('wraps when radio finds no candidates', async () => {
    setup('off', true);
    usePlayerStore.setState({ localTracks: ctx });
    await usePlayerStore.getState().nextTrack();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c1');
  });
});
