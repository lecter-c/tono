import { describe, expect, it } from 'vitest';
import { sanitizeLocalCatalog } from './localCatalogDb';

describe('sanitizeLocalCatalog', () => {
  it('bozuk playlistleri süzer, likedIds korunur', () => {
    const r = sanitizeLocalCatalog({
      folders: [{ id: 'f', name: 'n', kind: 'virtual' }, { id: 1, name: 'n', kind: 'virtual' }],
      playlists: [{ id: 'a', name: 'A' }, { id: 2, name: 'B', trackIds: [] }, { id: 'c', name: 'C', trackIds: ['x', 'x', 4, 'y'] }],
      likedIds: ['a', 5, 'b'],
    });
    expect(r.folders).toHaveLength(1);
    expect(r.playlists.map((p) => p.trackIds)).toEqual([[], ['x', 'y']]);
    expect(r.likedIds).toEqual(['a', 'b']);
  });
});
