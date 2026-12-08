import { contrastRatio, hexToOklch, oklchToHex } from './designSystem';

export type CoverPattern = 'stripes' | 'rings' | 'grid' | 'wave' | 'dots';
export type CoverTone = 'dark' | 'light';
export type CoverGlyph = 'none' | 'disc' | 'wave' | 'diamond' | 'spark';

export interface CoverBadge {
  glyph?: CoverGlyph;
  accent?: string;
}

export interface CoverSpec {
  monogram: string;
  hue: number;
  pattern: CoverPattern;
  angle: number;
}

export interface CoverColors {
  from: string;
  to: string;
  ink: string;
  contrast: number;
}

const PATTERNS: readonly CoverPattern[] = ['stripes', 'rings', 'grid', 'wave', 'dots'];
const GLYPH_PATTERN: Record<Exclude<CoverGlyph, 'none'>, CoverPattern> = {
  disc: 'rings',
  wave: 'wave',
  diamond: 'grid',
  spark: 'dots',
};

/** FNV-1a 32 bit; deterministik, platformdan bağımsız. */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
  return Array.from(text);
}

const isLetter = (ch: string) => /^\p{L}/u.test(ch);

export function monogramOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '♪';
  const first = graphemes(words[0]);
  if (!isLetter(first[0])) return first[0];
  const up = (s: string) => s.toLocaleUpperCase('tr');
  const second = words[1] ? graphemes(words[1])[0] : undefined;
  if (second && isLetter(second)) return up(first[0]) + up(second);
  return up(first.slice(0, 2).join(''));
}

export function coverSpec(name: string, accent: string, badge?: CoverBadge): CoverSpec {
  const hash = fnv1a(name.trim().toLocaleLowerCase('tr'));
  let hue: number;
  if (badge?.accent) hue = hexToOklch(badge.accent).h;
  else hue = (((hexToOklch(accent).h + ((hash % 70) - 35)) % 360) + 360) % 360;
  const pattern = badge?.glyph && badge.glyph !== 'none' ? GLYPH_PATTERN[badge.glyph] : PATTERNS[(hash >>> 4) % PATTERNS.length];
  return { monogram: monogramOf(name), hue, pattern, angle: (hash >>> 9) % 180 };
}

/** İki duraklı zemin ve ≥ 4.5:1 kontrastlı monogram rengi. */
export function coverColors(hue: number, tone: CoverTone): CoverColors {
  const stops = tone === 'dark' ? [0.4, 0.27] : [0.9, 0.82];
  const from = oklchToHex(stops[0], 0.1, hue);
  const to = oklchToHex(stops[1], 0.09, hue);
  let inkL = tone === 'dark' ? 0.97 : 0.22;
  let ink = oklchToHex(inkL, 0.02, hue);
  const worst = (c: string) => Math.min(contrastRatio(c, from), contrastRatio(c, to));
  for (let i = 0; i < 12 && worst(ink) < 4.5; i++) {
    inkL = tone === 'dark' ? Math.min(1, inkL + 0.02) : Math.max(0, inkL - 0.03);
    ink = oklchToHex(inkL, 0.01, hue);
  }
  if (worst(ink) < 4.5) ink = tone === 'dark' ? '#ffffff' : '#000000';
  return { from, to, ink, contrast: worst(ink) };
}

/** 'sa dk' biçimi; süre bilinmiyorsa null. */
export function formatTotalDuration(ms: number | undefined): string | null {
  if (!ms || ms <= 0 || !Number.isFinite(ms)) return null;
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return '<1 dk';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} dk`;
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`;
}
