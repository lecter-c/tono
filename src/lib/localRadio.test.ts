import { describe, it, expect } from 'vitest';
import { pickRadioTracks } from './localRadio';
import type { Track } from '../types/spotify';

function t(id: string, over: Partial<Track> = {}): Track {
  return {
    id,
    uri: `local:${id}`,
    name: id,
    artist: 'Yerel Ses Dosyası',
    durationMs: 1000,
    localUrl: `blob:${id}`,
    isLocal: true,
    folderId: null,
    ...over,
  };
}

const noRandom = () => 0;
const ids = (list: Track[]) => list.map((x) => x.id);

describe('pickRadioTracks', () => {
  const seed = t('seed', { artist: 'Sezen Aksu', album: 'Gülümse', folderId: 'f1' });

  it('puts same-artist tracks first', () => {
    const library = [t('other', { artist: 'Tarkan' }), t('same', { artist: 'sezen aksu' })];
    const res = pickRadioTracks({ seed, library, recentIds: [], exclude: [], random: noRandom });
    expect(ids(res)[0]).toBe('same');
  });

  it('scores album and folder matches', () => {
    const library = [
      t('plain', { artist: 'X' }),
      t('folder', { artist: 'Y', folderId: 'f1' }),
      t('album', { artist: 'Z', album: 'gülümse' }),
    ];
    const res = pickRadioTracks({ seed, library, recentIds: [], exclude: [], random: noRandom });
    expect(ids(res)).toEqual(['album', 'folder', 'plain']);
  });

  it('penalises recently played tracks', () => {
    const library = [t('a', { artist: 'Sezen Aksu' }), t('b', { artist: 'Tarkan' })];
    const res = pickRadioTracks({ seed, library, recentIds: ['a'], exclude: [], random: noRandom });
    expect(ids(res)).toEqual(['b', 'a']);
  });

  it('excludes seed, excluded ids and tracks without localUrl', () => {
    const library = [
      t('seed'),
      t('ex'),
      t('remote', { localUrl: undefined }),
      t('ok'),
    ];
    const res = pickRadioTracks({ seed, library, recentIds: [], exclude: ['ex'], random: noRandom });
    expect(ids(res)).toEqual(['ok']);
  });

  it('allows at most two consecutive tracks of the same artist', () => {
    const library = [
      t('a1', { artist: 'Sezen Aksu' }),
      t('a2', { artist: 'Sezen Aksu' }),
      t('a3', { artist: 'Sezen Aksu' }),
      t('b1', { artist: 'Tarkan' }),
    ];
    const res = pickRadioTracks({ seed, library, recentIds: [], exclude: [], random: noRandom });
    expect(res).toHaveLength(4);
    expect(ids(res).slice(0, 3).filter((i) => i.startsWith('a'))).toHaveLength(2);
    expect(ids(res)[2]).toBe('b1');
  });

  it('respects count and defaults to 10', () => {
    const library = Array.from({ length: 15 }, (_, i) => t(`t${i}`, { artist: `A${i}` }));
    expect(pickRadioTracks({ seed, library, recentIds: [], exclude: [], random: noRandom })).toHaveLength(10);
    expect(pickRadioTracks({ seed, library, recentIds: [], exclude: [], count: 3, random: noRandom })).toHaveLength(3);
  });

  it('returns [] for an empty pool', () => {
    expect(pickRadioTracks({ seed, library: [], recentIds: [], exclude: [] })).toEqual([]);
    expect(pickRadioTracks({ seed, library: [t('seed')], recentIds: [], exclude: [] })).toEqual([]);
  });

  it('does not treat the unknown artist as a match', () => {
    const unknownSeed = t('s');
    const library = [t('u1'), t('known', { artist: 'Tarkan', folderId: 'f9' }), t('u2')];
    // all score 0; with random=0 order stays deterministic and no artist bonus applies
    const res = pickRadioTracks({ seed: unknownSeed, library, recentIds: [], exclude: [], random: noRandom });
    expect(res).toHaveLength(3);
    // recent penalty on one proves ordering is score-driven, not artist-driven
    const res2 = pickRadioTracks({
      seed: unknownSeed,
      library,
      recentIds: ['u1', 'u2'],
      exclude: [],
      random: noRandom,
    });
    expect(ids(res2)[0]).toBe('known');
  });
});
