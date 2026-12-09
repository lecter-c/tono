import { describe, expect, it } from 'vitest';
import { mergeCatalogIntoState } from './player/runtime';
import type { LocalPlaylist } from '../types/spotify';

const pl = (id: string, trackIds: string[], updatedAt: number): LocalPlaylist => ({
  id,
  name: id,
  folderId: null,
  trackIds,
  createdAt: 1,
  updatedAt,
});

const likes = new Set<string>();

describe('mergeCatalogIntoState playlist çakışması', () => {
  it('bellekteki daha yeni liste korunur', () => {
    const mem = pl('a', ['t1', 't2'], 200);
    const disk = pl('a', ['t1'], 100);
    const m = mergeCatalogIntoState(
      { localPlaylists: [mem], localLikedIds: likes },
      { playlists: [disk], likedIds: [] }
    );
    expect(m.localPlaylists).toEqual([mem]);
  });

  it('diskteki daha yeni liste alınır', () => {
    const mem = pl('a', ['t1'], 100);
    const disk = pl('a', ['t1', 't9'], 300);
    const m = mergeCatalogIntoState(
      { localPlaylists: [mem], localLikedIds: likes },
      { playlists: [disk], likedIds: [] }
    );
    expect(m.localPlaylists).toEqual([disk]);
  });

  it('eşit zaman damgasında disk alınır', () => {
    const mem = pl('a', ['x'], 100);
    const disk = pl('a', ['y'], 100);
    const m = mergeCatalogIntoState(
      { localPlaylists: [mem], localLikedIds: likes },
      { playlists: [disk], likedIds: [] }
    );
    expect(m.localPlaylists[0]).toBe(disk);
  });

  it('ara eklenen liste korunur, katalog null ise state aynen döner', () => {
    const added = pl('new', [], 5);
    const disk = pl('a', [], 1);
    const m = mergeCatalogIntoState(
      { localPlaylists: [added], localLikedIds: likes },
      { playlists: [disk], likedIds: [] }
    );
    expect(m.localPlaylists.map((p) => p.id)).toEqual(['new', 'a']);
    const n = mergeCatalogIntoState({ localPlaylists: [added], localLikedIds: likes }, null);
    expect(n.localPlaylists).toEqual([added]);
  });
});
