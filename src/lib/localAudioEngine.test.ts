import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalAudioEngine } from './localAudioEngine';
import type { Track } from '../types/spotify';

class FakeParam {
  value = 1;
  cancelScheduledValues = vi.fn();
  cancelAndHoldAtTime = vi.fn();
  setValueAtTime = vi.fn();
  setValueCurveAtTime = vi.fn();
  setTargetAtTime = vi.fn();
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  Q = new FakeParam();
  type = '';
  fftSize = 0;
  smoothingTimeConstant = 0;
  frequencyBinCount = 64;
  connect = vi.fn();
}
class FakeCtx {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => {});
  createGain() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createAnalyser() { return new FakeNode(); }
  createMediaElementSource() { return new FakeNode(); }
}
class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  currentTime = 0;
  duration = 100;
  volume = 1;
  preload = '';
  paused = true;
  pause = vi.fn(() => { this.paused = true; });
  play = vi.fn(async () => { this.paused = false; });
  addEventListener = vi.fn();
  constructor() { FakeAudio.instances.push(this); }
}

const track = (id: string): Track =>
  ({ id, uri: `local:${id}`, name: id, artist: 'a', durationMs: 0, localUrl: `blob:${id}`, isLocal: true }) as Track;

describe('LocalAudioEngine crossfade decks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeAudio.instances = [];
    vi.stubGlobal('Audio', FakeAudio);
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeCtx;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('restarts a reused deck from 0 and keeps the old fade timer from pausing it', async () => {
    const eng = new LocalAudioEngine();
    eng.setCrossfadeSeconds(2);
    const t1 = track('t1');
    const t2 = track('t2');

    await eng.play(t1);
    const d0 = FakeAudio.instances[0];
    d0.currentTime = 42;
    await eng.play(t2, 0.7, true); // deck1 active, timer pauses deck0
    const d1 = FakeAudio.instances[1];
    d0.currentTime = 55;
    await eng.play(t1, 0.7, true); // reuses deck0 with same url
    expect(d0.currentTime).toBe(0);
    expect(d0.src).toBe('blob:t1');

    d0.pause.mockClear();
    d1.pause.mockClear();
    await vi.advanceTimersByTimeAsync(3000);
    expect(d0.pause).not.toHaveBeenCalled(); // active deck untouched
    expect(d1.pause).toHaveBeenCalledTimes(1); // only the latest timer fired
  });

  it('rolls back activeDeck and gains when a crossfade play() is rejected', async () => {
    const eng = new LocalAudioEngine();
    eng.setCrossfadeSeconds(2);
    await eng.play(track('a'));
    const [d0] = FakeAudio.instances;
    // second deck is created lazily during the crossfade play; make its play() reject
    const OrigAudio = FakeAudio;
    vi.stubGlobal(
      'Audio',
      class extends OrigAudio {
        constructor() {
          super();
          this.play = vi.fn(async () => {
            throw new Error('NotAllowed');
          });
        }
      }
    );
    // deck1 not yet created? ensureDeck builds it on demand
    await expect(eng.play(track('b'), 0.7, true)).rejects.toThrow('NotAllowed');
    // active deck is back on deck 0: resume() plays deck 0
    d0.play.mockClear();
    await eng.resume();
    expect(d0.play).toHaveBeenCalledTimes(1);
    const gains = (eng as unknown as { deckGains: FakeNode[] }).deckGains;
    expect(gains[0].gain.setValueAtTime).toHaveBeenLastCalledWith(1, expect.anything());
    expect(gains[1].gain.setValueAtTime).toHaveBeenLastCalledWith(0, expect.anything());
  });

  it('clears the pending fade timer at the start of play()', async () => {
    const eng = new LocalAudioEngine();
    eng.setCrossfadeSeconds(2);
    await eng.play(track('a'));
    await eng.play(track('b'), 0.7, true);
    const spy = vi.spyOn(globalThis, 'clearTimeout');
    await eng.play(track('c'));
    expect(spy).toHaveBeenCalled();
    const [d0, d1] = FakeAudio.instances;
    d0.pause.mockClear();
    d1.pause.mockClear();
    await vi.advanceTimersByTimeAsync(3000);
    expect(d1.pause).not.toHaveBeenCalled();
  });

  it('does not re-arm auto crossfade on the old deck after a failed crossfade play()', async () => {
    const eng = new LocalAudioEngine();
    eng.setCrossfadeSeconds(2);
    await eng.play(track('a'));
    const priv = eng as unknown as { crossfadeStartedForTrack: boolean };
    priv.crossfadeStartedForTrack = true; // auto crossfade already fired for 'a'
    const OrigAudio = FakeAudio;
    vi.stubGlobal(
      'Audio',
      class extends OrigAudio {
        constructor() {
          super();
          this.play = vi.fn(async () => {
            throw new Error('NotAllowed');
          });
        }
      }
    );
    await expect(eng.play(track('b'), 0.7, true)).rejects.toThrow('NotAllowed');
    expect(priv.crossfadeStartedForTrack).toBe(true);
  });

  it('does not roll back when a newer play() superseded a rejected one', async () => {
    const eng = new LocalAudioEngine();
    await eng.play(track('a'));
    const d0 = FakeAudio.instances[0];
    let rejectFirst!: (e: Error) => void;
    d0.play = vi.fn(
      () =>
        new Promise<void>((_, rej) => {
          rejectFirst = rej;
        })
    );
    const p1 = eng.play(track('b'));
    p1.catch(() => {});
    await Promise.resolve();
    await Promise.resolve();
    d0.play = vi.fn(async () => {
      d0.paused = false;
    });
    const p2 = eng.play(track('c'));
    await p2;
    const decksBefore = (eng as unknown as { activeDeck: number }).activeDeck;
    d0.pause.mockClear();
    rejectFirst(new DOMException('aborted', 'AbortError'));
    await expect(p1).rejects.toThrow();
    expect((eng as unknown as { activeDeck: number }).activeDeck).toBe(decksBefore);
    expect(d0.pause).not.toHaveBeenCalled();
    expect(d0.paused).toBe(false);
  });
});
