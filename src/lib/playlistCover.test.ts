import { describe, expect, it } from 'vitest';
import { coverColors, coverSpec, formatTotalDuration, monogramOf } from './playlistCover';
import { hexToOklch } from './designSystem';

const ACCENT = '#22c55e';

describe('coverSpec', () => {
  it('is deterministic for the same name', () => {
    expect(coverSpec('Gece Yolu', ACCENT)).toEqual(coverSpec('Gece Yolu', ACCENT));
  });
  it('builds Turkish monograms', () => {
    expect(coverSpec('ıslak şehir', ACCENT).monogram).toBe('IŞ');
    expect(coverSpec('çay', ACCENT).monogram).toBe('ÇA');
    expect(monogramOf('')).toBe('♪');
    expect(monogramOf('   ')).toBe('♪');
    expect(monogramOf('90lar Pop')).toBe('9');
    expect(monogramOf('🎧 Odak')).toBe('🎧');
  });
  it('keeps hue near the accent hue and lets badge.accent decide it', () => {
    const base = hexToOklch(ACCENT).h;
    const { hue } = coverSpec('Sabah', ACCENT);
    const diff = Math.abs(((hue - base + 540) % 360) - 180);
    expect(diff).toBeLessThanOrEqual(35.5);
    const badgeHue = hexToOklch('#ef4444').h;
    expect(coverSpec('Sabah', ACCENT, { glyph: 'none', accent: '#ef4444' }).hue).toBeCloseTo(badgeHue, 5);
  });
  it('maps glyphs to patterns', () => {
    expect(coverSpec('x', ACCENT, { glyph: 'disc' }).pattern).toBe('rings');
    expect(coverSpec('x', ACCENT, { glyph: 'wave' }).pattern).toBe('wave');
    expect(['stripes', 'rings', 'grid', 'wave', 'dots']).toContain(coverSpec('x', ACCENT, { glyph: 'none' }).pattern);
  });
});

describe('coverColors', () => {
  it('keeps monogram contrast at least 4.5 for dark and light tones across hues', () => {
    for (const tone of ['dark', 'light'] as const) {
      for (let hue = 0; hue < 360; hue += 15) {
        expect(coverColors(hue, tone).contrast).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('formatTotalDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatTotalDuration(undefined)).toBeNull();
    expect(formatTotalDuration(0)).toBeNull();
    expect(formatTotalDuration(20_000)).toBe('<1 dk');
    expect(formatTotalDuration(45 * 60_000)).toBe('45 dk');
    expect(formatTotalDuration(125 * 60_000)).toBe('2 sa 5 dk');
    expect(formatTotalDuration(120 * 60_000)).toBe('2 sa');
  });
});
