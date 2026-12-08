import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { usePlayerStore } from '../store/playerStore';
import { detectLauncher, handleRemoteCommand } from './launcherBridge';

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe('detectLauncher', () => {
  it('returns true for the tono health payload', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono' }));
    expect(await detectLauncher(f as unknown as typeof fetch)).toBe(true);
    expect(f).toHaveBeenCalledWith('/api/health');
  });

  it('returns false on 404, other apps, non-JSON, and rejected fetch', async () => {
    const notFound = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono' }, false));
    const other = vi.fn().mockResolvedValue(jsonResponse({ app: 'other' }));
    const html = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        throw new SyntaxError('not json');
      },
    });
    const rejected = vi.fn().mockRejectedValue(new Error('network'));
    expect(await detectLauncher(notFound as unknown as typeof fetch)).toBe(false);
    expect(await detectLauncher(other as unknown as typeof fetch)).toBe(false);
    expect(await detectLauncher(html as unknown as typeof fetch)).toBe(false);
    expect(await detectLauncher(rejected as unknown as typeof fetch)).toBe(false);
  });
});

describe('handleRemoteCommand', () => {
  const original = usePlayerStore.getState();
  const togglePlay = vi.fn();
  const nextTrack = vi.fn();
  const prevTrack = vi.fn();
  const setVolume = vi.fn();

  function setVol(volume: number) {
    usePlayerStore.setState({ playback: { ...usePlayerStore.getState().playback, volume } });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    usePlayerStore.setState({ togglePlay, nextTrack, prevTrack, setVolume } as never);
    setVol(0.5);
  });

  afterEach(() => {
    usePlayerStore.setState({
      togglePlay: original.togglePlay,
      nextTrack: original.nextTrack,
      prevTrack: original.prevTrack,
      setVolume: original.setVolume,
    } as never);
  });

  it('maps commands to store actions', () => {
    handleRemoteCommand('toggle');
    handleRemoteCommand('next');
    handleRemoteCommand('prev');
    expect(togglePlay).toHaveBeenCalledTimes(1);
    expect(nextTrack).toHaveBeenCalledTimes(1);
    expect(prevTrack).toHaveBeenCalledTimes(1);
    expect(setVolume).not.toHaveBeenCalled();
  });

  it('adjusts volume by 5% and clamps to 0..1', () => {
    handleRemoteCommand('volUp');
    expect(setVolume).toHaveBeenLastCalledWith(0.55);
    handleRemoteCommand('volDown');
    expect(setVolume).toHaveBeenLastCalledWith(0.45);
    setVol(0.98);
    handleRemoteCommand('volUp');
    expect(setVolume).toHaveBeenLastCalledWith(1);
    setVol(0.02);
    handleRemoteCommand('volDown');
    expect(setVolume).toHaveBeenLastCalledWith(0);
  });

  it('focuses the window on show and ignores unknown commands', () => {
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => undefined);
    handleRemoteCommand('show');
    expect(focus).toHaveBeenCalledTimes(1);
    handleRemoteCommand('bogus');
    expect(togglePlay).not.toHaveBeenCalled();
    expect(nextTrack).not.toHaveBeenCalled();
    expect(prevTrack).not.toHaveBeenCalled();
    expect(setVolume).not.toHaveBeenCalled();
    focus.mockRestore();
  });
});
