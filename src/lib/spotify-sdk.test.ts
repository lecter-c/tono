import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpotifyWebPlayerController, type SdkCallbacks } from './spotify-sdk';

const callbacks = (getVolume: () => number): SdkCallbacks => ({
  getAccessToken: async () => 'test-token', getVolume,
  onReady: vi.fn(), onStateChange: vi.fn(), onError: vi.fn(),
});

describe('Spotify SDK script loading', () => {
  afterEach(() => {
    delete window.Spotify;
    document.querySelectorAll('script[src="https://sdk.scdn.co/spotify-player.js"]').forEach((s) => s.remove());
  });

  it('retries with a fresh script tag after a load error', async () => {
    const src = 'script[src="https://sdk.scdn.co/spotify-player.js"]';
    const c1 = new SpotifyWebPlayerController();
    const p1 = c1.init(callbacks(() => 0.5));
    const first = document.querySelector<HTMLScriptElement>(src)!;
    expect(first).toBeTruthy();
    first.onerror?.(new Event('error'));
    await expect(p1).rejects.toThrow(/yüklenemedi/);
    expect(document.querySelector(src)).toBeNull();

    const c2 = new SpotifyWebPlayerController();
    const p2 = c2.init(callbacks(() => 0.5));
    const second = document.querySelector<HTMLScriptElement>(src);
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
    p2.catch(() => {});
    second!.onerror?.(new Event('error'));
    await expect(p2).rejects.toThrow();
  });
});

describe('Spotify SDK volume', () => {
  let options: { volume?: number };
  let listeners: Record<string, (payload: any) => void>;
  let setVolume: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    listeners = {};
    setVolume = vi.fn().mockResolvedValue(undefined);
    window.Spotify = { Player: class {
      constructor(opts: { volume?: number }) { options = opts; }
      connect = async () => true;
      disconnect = vi.fn();
      addListener = (event: string, cb: (payload: any) => void) => { listeners[event] = cb; };
      togglePlay = async () => {};
      nextTrack = async () => {};
      previousTrack = async () => {};
      seek = async () => {};
      setVolume = (v: number) => setVolume(v);
    } };
  });
  afterEach(() => { delete window.Spotify; });

  it('starts at the current quiet UI level, not a fixed 75 percent', async () => {
    const controller = new SpotifyWebPlayerController();
    await controller.init(callbacks(() => 0.01));
    expect(options.volume).toBeCloseTo(0.0001, 8);
    await controller.setVolume(0.1);
    expect(setVolume).toHaveBeenLastCalledWith(expect.closeTo(0.01, 8));
  });

  it('reapplies the latest muted state before reporting ready', async () => {
    let volume = 0.8;
    const cb = callbacks(() => volume);
    const controller = new SpotifyWebPlayerController();
    await controller.init(cb);
    volume = 0;
    await listeners.ready({ device_id: 'tono' });
    expect(setVolume).toHaveBeenLastCalledWith(0);
    expect(cb.onReady).toHaveBeenCalledWith('tono');
  });

  it('calls onNotReady (not onError) on not_ready when provided, else falls back to onError', async () => {
    const withCb = { ...callbacks(() => 0.5), onNotReady: vi.fn() };
    await new SpotifyWebPlayerController().init(withCb);
    listeners.not_ready({ device_id: 'tono' });
    expect(withCb.onNotReady).toHaveBeenCalledTimes(1);
    expect(withCb.onError).not.toHaveBeenCalled();

    const without = callbacks(() => 0.5);
    await new SpotifyWebPlayerController().init(without);
    listeners.not_ready({ device_id: 'tono' });
    expect(without.onError).toHaveBeenCalledWith('Spotify oynatıcı cihazı çevrimdışı oldu.');
  });

  it('does not lose a quiet command queued during the final promise microtask', async () => {
    const controller = new SpotifyWebPlayerController();
    await controller.init(callbacks(() => 0));
    const first = controller.setVolume(0.8);
    let last!: Promise<void>;
    queueMicrotask(() => { last = controller.setVolume(0.01); });
    await first;
    await last;
    expect(setVolume).toHaveBeenLastCalledWith(expect.closeTo(0.0001, 8));
  });

  it('still applies the final quiet level after an older volume command fails', async () => {
    const controller = new SpotifyWebPlayerController();
    await controller.init(callbacks(() => 0));
    let reject!: (error: Error) => void;
    setVolume.mockImplementationOnce(() => new Promise<void>((_, fail) => { reject = fail; }));
    const first = controller.setVolume(0.8);
    const last = controller.setVolume(0.01);
    reject(new Error('temporary SDK failure'));
    await Promise.allSettled([first, last]);
    expect(setVolume).toHaveBeenLastCalledWith(expect.closeTo(0.0001, 8));
  });

  it('does not report ready if the player was disconnected during volume synchronization', async () => {
    const controller = new SpotifyWebPlayerController();
    const cb = callbacks(() => 0.01);
    await controller.init(cb);
    let release!: () => void;
    setVolume.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
    const ready = listeners.ready({ device_id: 'old-device' });
    controller.disconnect();
    release();
    await ready;
    expect(cb.onReady).not.toHaveBeenCalled();
  });

  it('serializes rapid changes and coalesces pending values to the last level', async () => {
    const controller = new SpotifyWebPlayerController();
    await controller.init(callbacks(() => 0));
    let release!: () => void;
    setVolume.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
    const first = controller.setVolume(0.9);
    const second = controller.setVolume(0.4);
    const last = controller.setVolume(0.01);
    expect(setVolume).toHaveBeenCalledTimes(1);
    release();
    await Promise.all([first, second, last]);
    expect(setVolume).toHaveBeenCalledTimes(2);
    expect(setVolume).toHaveBeenLastCalledWith(expect.closeTo(0.0001, 8));
  });
});
