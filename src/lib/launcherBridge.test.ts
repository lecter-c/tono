import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { usePlayerStore } from '../store/playerStore';
import { detectLauncher, handleRemoteCommand, startLauncherBridge } from './launcherBridge';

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

describe('detectLauncher (5xx)', () => {
  it('returns false on 5xx without throwing', async () => {
    const f = vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });
    expect(await detectLauncher(f as unknown as typeof fetch)).toBe(false);
  });
});

class MockEventSource {
  static instances: MockEventSource[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  readyState = 1;
  constructor(public url: string) {
    MockEventSource.instances.push(this);
  }
  close() {
    this.closed = true;
  }
}

describe('startLauncherBridge reconnect', () => {
  const origFetch = globalThis.fetch;
  const origES = (globalThis as { EventSource?: unknown }).EventSource;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    MockEventSource.instances = [];
    (globalThis as { EventSource?: unknown }).EventSource = MockEventSource;
    fetchMock = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono' }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = origFetch;
    (globalThis as { EventSource?: unknown }).EventSource = origES;
  });

  const failFive = (es: MockEventSource) => {
    for (let i = 0; i < 5; i++) es.onerror?.();
  };

  it('reopens with exponential backoff after 5 errors and resets on open', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    expect(MockEventSource.instances).toHaveLength(1);

    failFive(MockEventSource.instances[0]);
    expect(MockEventSource.instances[0].closed).toBe(true);
    await vi.advanceTimersByTimeAsync(999);
    expect(MockEventSource.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(2);

    failFive(MockEventSource.instances[1]);
    await vi.advanceTimersByTimeAsync(1999);
    expect(MockEventSource.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(3);

    MockEventSource.instances[2].onopen?.();
    await vi.advanceTimersByTimeAsync(5000);
    failFive(MockEventSource.instances[2]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(4);
    stop();
  });

  it('does not reset backoff when the server accepts and closes immediately', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    failFive(MockEventSource.instances[0]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(2);
    MockEventSource.instances[1].onopen?.();
    failFive(MockEventSource.instances[1]);
    await vi.advanceTimersByTimeAsync(1999);
    expect(MockEventSource.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(3);
    stop();
  });

  it('resets backoff on the first message', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    failFive(MockEventSource.instances[0]);
    await vi.advanceTimersByTimeAsync(1000);
    MockEventSource.instances[1].onopen?.();
    MockEventSource.instances[1].onmessage?.({ data: '{"cmd":"bogus"}' } as MessageEvent);
    failFive(MockEventSource.instances[1]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(3);
    stop();
  });

  it('caps the delay at 30s', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 7; i++) {
      failFive(MockEventSource.instances[MockEventSource.instances.length - 1]);
      await vi.advanceTimersByTimeAsync(30000);
    }
    const n = MockEventSource.instances.length;
    expect(n).toBe(8);
    failFive(MockEventSource.instances[n - 1]);
    await vi.advanceTimersByTimeAsync(29999);
    expect(MockEventSource.instances).toHaveLength(n);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(n + 1);
    stop();
  });

  it('reconnects after a single error when the EventSource is permanently CLOSED', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    const es = MockEventSource.instances[0];
    es.readyState = 2;
    es.onerror?.();
    expect(es.closed).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(2);
    stop();
  });

  it('cleanup cancels the pending reconnect', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    failFive(MockEventSource.instances[0]);
    stop();
    await vi.advanceTimersByTimeAsync(60000);
    expect(MockEventSource.instances).toHaveLength(1);
  });

  it('retries immediately on online when disconnected', async () => {
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    failFive(MockEventSource.instances[0]);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(MockEventSource.instances).toHaveLength(2);
    // connected: online is ignored
    MockEventSource.instances[1].onopen?.();
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(MockEventSource.instances).toHaveLength(2);
    stop();
  });

  it('keeps retrying detection after a network error instead of giving up', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    const stop = startLauncherBridge();
    await vi.advanceTimersByTimeAsync(0);
    expect(MockEventSource.instances).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(1);
    stop();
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
