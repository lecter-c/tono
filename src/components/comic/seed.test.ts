import { describe, expect, it } from 'vitest';
import { hashString, mulberry32, pick } from './seed';

describe('seed', () => {
  it('hashString deterministik uint32', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
    const h = hashString('playlist-1');
    expect(Number.isInteger(h) && h >= 0 && h <= 0xffffffff).toBe(true);
  });
  it('mulberry32 aynı seed aynı dizi, [0,1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const sa = Array.from({ length: 20 }, () => a());
    const sb = Array.from({ length: 20 }, () => b());
    expect(sa).toEqual(sb);
    expect(sa.every((n) => n >= 0 && n < 1)).toBe(true);
    const c = mulberry32(43);
    expect(Array.from({ length: 20 }, () => c())).not.toEqual(sa);
  });
  it('pick dizi elemanı döner', () => {
    const arr = ['a', 'b', 'c'] as const;
    const r = mulberry32(7);
    for (let i = 0; i < 30; i++) expect(arr).toContain(pick(arr, r));
  });
});
