import { describe, expect, it } from 'vitest';
import { formatRelativeTime } from './relativeTime';

describe('formatRelativeTime', () => {
  const now = new Date('2026-06-15T12:00:00Z').getTime();
  it('covers each threshold', () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe('az önce');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 dk önce');
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('3 sa önce');
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe('2 gün önce');
  });
  it('falls back to a date after 7 days', () => {
    const ts = now - 10 * 86_400_000;
    expect(formatRelativeTime(ts, now)).toBe(new Date(ts).toLocaleDateString('tr-TR'));
  });
});

describe('formatRelativeTime invalid input', () => {
  it('returns empty string for non-finite timestamps', () => {
    expect(formatRelativeTime(NaN)).toBe('');
    expect(formatRelativeTime(Infinity)).toBe('');
  });
  it('keeps future timestamps as "az önce"', () => {
    expect(formatRelativeTime(Date.now() + 60_000)).toBe('az önce');
  });
});
