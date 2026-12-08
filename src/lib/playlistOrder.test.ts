import { describe, expect, it } from 'vitest';
import { moveId, orderPlaylists } from './playlistOrder';

const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const ids = (list: Array<{ id: string }>) => list.map((i) => i.id);

describe('orderPlaylists', () => {
  it('keeps the original order without saved order or pins', () => {
    expect(ids(orderPlaylists(items, [], []))).toEqual(['a', 'b', 'c', 'd']);
  });
  it('applies the saved order and puts new items last in original order', () => {
    expect(ids(orderPlaylists(items, ['c', 'a'], []))).toEqual(['c', 'a', 'b', 'd']);
  });
  it('puts pinned first, ordered by the saved order', () => {
    expect(ids(orderPlaylists(items, ['d', 'c', 'b', 'a'], ['a', 'c']))).toEqual(['c', 'a', 'd', 'b']);
  });
  it('ignores deleted ids', () => {
    expect(ids(orderPlaylists(items, ['gone', 'b', 'also-gone'], ['ghost']))).toEqual(['b', 'a', 'c', 'd']);
  });
});

describe('moveId', () => {
  it('moves and clamps', () => {
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', 99)).toEqual(['b', 'c', 'a']);
    expect(moveId(['a', 'b'], 'zzz', 0)).toEqual(['a', 'b']);
  });
});
