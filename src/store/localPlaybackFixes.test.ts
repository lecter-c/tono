import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/localCatalogDb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/localCatalogDb')>();
  return {
    ...actual,
    saveLocalTrackRecords: vi.fn(async (records: unknown[]) => ({ saved: records.length, quotaExceeded: false })),
    saveLocalCatalogState: vi.fn(async () => {}),
  };
});

import { usePlayerStore } from './playerStore';
import { localAudioEngine, localTrackIdFor } from '../lib/localAudioEngine';
import { saveLocalTrackRecords } from '../lib/localCatalogDb';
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

function audioFile(name: string, rel = ''): File {
  const f = new File(['x'], name, { type: 'audio/mpeg', lastModified: 1000 });
  Object.defineProperty(f, 'webkitRelativePath', { value: rel });
  return f;
}

describe('local catalog: addLocalFiles', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(saveLocalTrackRecords).mockClear();
    usePlayerStore.getState().resetToDemo();
    usePlayerStore.setState({ localTracks: [] });
    let n = 0;
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => `blob:mock-${++n}`;
    (URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => {};
  });

  it('persists a record for a file with empty webkitRelativePath', async () => {
    const f = audioFile('song.mp3', '');
    expect(f.webkitRelativePath).toBe('');
    await usePlayerStore.getState().addLocalFiles([f]);
    expect(usePlayerStore.getState().localTracks).toHaveLength(1);
    expect(usePlayerStore.getState().localTracks[0].id).toBe(localTrackIdFor(f));
    const calls = vi.mocked(saveLocalTrackRecords).mock.calls;
    expect(calls[0][0]).toHaveLength(1);
    expect(calls[0][0][0].file).toBe(f);
  });

  it('revokes object URLs of tracks dropped as duplicates', async () => {
    const f = audioFile('dup.mp3');
    await usePlayerStore.getState().addLocalFiles([f]);
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    await usePlayerStore.getState().addLocalFiles([f]);
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().localTracks).toHaveLength(1);
  });
});

describe('local playback behaviour', () => {
  const ctx = [lt('c1'), lt('c2'), lt('c3')];

  function setup(repeatMode: 'off' | 'context' | 'track', current: Track) {
    const s = usePlayerStore.getState();
    usePlayerStore.setState({
      mode: 'local',
      playbackSource: 'local',
      queueTracks: [],
      localTracks: ctx,
      localPlaybackTracks: ctx,
      playback: { ...s.playback, currentTrack: current, repeatMode, shuffle: false, isPlaying: true },
    });
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    usePlayerStore.getState().resetToDemo();
    vi.spyOn(localAudioEngine, 'play').mockResolvedValue(120_000);
    vi.spyOn(localAudioEngine, 'pause').mockImplementation(() => {});
  });

  it('stops at the end of the last track when repeat is off (natural end)', async () => {
    setup('off', ctx[2]);
    await usePlayerStore.getState().nextTrack({ auto: true });
    const st = usePlayerStore.getState();
    expect(st.playback.isPlaying).toBe(false);
    expect(st.playback.currentTrack?.id).toBe('c3');
    expect(localAudioEngine.pause).toHaveBeenCalled();
  });

  it('manual next on the last track still wraps with repeat off', async () => {
    setup('off', ctx[2]);
    await usePlayerStore.getState().nextTrack();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c1');
  });

  it('wraps to the start on natural end with repeat context', async () => {
    setup('context', ctx[2]);
    await usePlayerStore.getState().nextTrack({ auto: true });
    const st = usePlayerStore.getState();
    expect(st.playback.currentTrack?.id).toBe('c1');
    expect(st.playback.isPlaying).toBe(true);
  });

  it('auto-crossfade callback goes through playTrack and updates the store', async () => {
    setup('off', ctx[0]);
    const cb = (localAudioEngine as unknown as { onAutoCrossfadeCb: (() => void) | null }).onAutoCrossfadeCb;
    expect(cb).toBeTypeOf('function');
    cb!();
    await vi.waitFor(() => expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c2'));
    expect(localAudioEngine.play).toHaveBeenCalledWith(expect.objectContaining({ id: 'c2' }), expect.any(Number), true);
    expect(usePlayerStore.getState().playback.isPlaying).toBe(true);
  });

  it('auto-crossfade callback uses the shuffle path of nextTrack', async () => {
    setup('off', ctx[0]);
    usePlayerStore.setState({ playback: { ...usePlayerStore.getState().playback, shuffle: true } });
    // idx 0, pool 3: nextIdx = (0 + 1 + floor(0.99 * 2)) % 3 = 2
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const cb = (localAudioEngine as unknown as { onAutoCrossfadeCb: (() => void) | null }).onAutoCrossfadeCb;
    cb!();
    await vi.waitFor(() => expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c3'));
    expect(localAudioEngine.play).toHaveBeenCalledWith(expect.objectContaining({ id: 'c3' }), expect.any(Number), true);
  });

  it('auto-crossfade callback plays the queued local track first', async () => {
    setup('off', ctx[0]);
    const queued = lt('q1');
    usePlayerStore.setState({ queueTracks: [queued] });
    const cb = (localAudioEngine as unknown as { onAutoCrossfadeCb: (() => void) | null }).onAutoCrossfadeCb;
    cb!();
    await vi.waitFor(() => expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('q1'));
    expect(localAudioEngine.play).toHaveBeenCalledWith(expect.objectContaining({ id: 'q1' }), expect.any(Number), true);
    expect(usePlayerStore.getState().queueTracks).toHaveLength(0);
  });

  it('auto-crossfade callback does nothing on the last track with repeat off', async () => {
    setup('off', ctx[2]);
    const cb = (localAudioEngine as unknown as { onAutoCrossfadeCb: (() => void) | null }).onAutoCrossfadeCb;
    cb!();
    await Promise.resolve();
    expect(localAudioEngine.play).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe('c3');
  });

  it('togglePlay keeps isPlaying false when resume rejects', async () => {
    setup('off', ctx[0]);
    usePlayerStore.setState({ playback: { ...usePlayerStore.getState().playback, isPlaying: false } });
    vi.spyOn(localAudioEngine, 'resume').mockRejectedValue(new Error('NotAllowedError'));
    await usePlayerStore.getState().togglePlay();
    expect(usePlayerStore.getState().playback.isPlaying).toBe(false);
  });
});
