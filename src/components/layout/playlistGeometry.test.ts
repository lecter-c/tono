import { describe, expect, it } from 'vitest';
import { resolvePlaylistLayout } from './playlistGeometry';

describe('playlist stage geometry', () => {
  it('uses a compact fallback based on actual available space, keeping the preference separate', () => {
    expect(resolvePlaylistLayout('ring', 1100, 700)).toBe('ring');
    expect(resolvePlaylistLayout('ring', 800, 700)).toBe('compact');
    expect(resolvePlaylistLayout('leftFlow', 1100, 450)).toBe('compact');
    expect(resolvePlaylistLayout('rightFlow', 1000, 700)).toBe('rightFlow');
    expect(resolvePlaylistLayout('showcase', 800, 520)).toBe('compact');
  });
  it('keeps the redesigned ring at 720p but falls back for a narrow studio workspace', () => {
    expect(resolvePlaylistLayout('ring', 1256, 642)).toBe('ring');
    expect(resolvePlaylistLayout('ring', 870, 642)).toBe('compact');
    expect(resolvePlaylistLayout('leftFlow', 1000, 642)).toBe('leftFlow');
  });
});
