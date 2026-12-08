import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMediaSessionCache, syncMediaSessionState } from './mediaSessionBridge';
import type { Track } from '../types/spotify';

const track = (id: string): Track => ({ id, name: `n-${id}`, artist: 'a' }) as unknown as Track;

describe('syncMediaSessionState artwork', () => {
  let sets: MediaMetadataInit[];
  beforeEach(() => {
    resetMediaSessionCache();
    sets = [];
    vi.stubGlobal(
      'MediaMetadata',
      class {
        constructor(init: MediaMetadataInit) {
          Object.assign(this, init);
        }
      }
    );
    const session = {
      playbackState: 'none',
      setPositionState: vi.fn(),
      set metadata(v: MediaMetadataInit) {
        sets.push(v);
      },
    };
    Object.defineProperty(navigator, 'mediaSession', { value: session, configurable: true });
  });

  it('adds logo artwork once ready and does not reassign for the same track', async () => {
    const loader = vi.fn().mockResolvedValue('data:image/png;base64,AAA');
    syncMediaSessionState(track('1'), true, 0, 1000, loader);
    expect(sets).toHaveLength(1);
    expect(sets[0].artwork).toEqual([]);
    await Promise.resolve();
    await Promise.resolve();
    expect(sets).toHaveLength(2);
    expect(sets[1].artwork).toEqual([{ src: 'data:image/png;base64,AAA', sizes: '512x512', type: 'image/png' }]);

    syncMediaSessionState(track('1'), true, 500, 1000, loader);
    expect(sets).toHaveLength(2);
    expect(loader).toHaveBeenCalledTimes(1);

    syncMediaSessionState(track('2'), true, 0, 1000, loader);
    expect(sets).toHaveLength(3);
    expect(sets[2].artwork).toHaveLength(1);
  });

  it('stays artwork-free when loader returns null', async () => {
    syncMediaSessionState(track('1'), true, 0, 1000, () => Promise.resolve(null));
    await Promise.resolve();
    await Promise.resolve();
    expect(sets).toHaveLength(1);
  });
});
