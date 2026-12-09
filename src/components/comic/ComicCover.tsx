import { memo, type ReactElement } from 'react';
import { burstPath, hashString, mulberry32, pick } from './seed';
import './comic-kit.css';

export interface ComicCoverProps {
  title: string;
  seed: string;
  size?: number | string;
  className?: string;
}

interface Palette {
  bg: string;
  accent: string;
  dot: string;
}

const PALETTES: readonly Palette[] = [
  { bg: 'var(--c-red, #E2402C)', accent: 'var(--c-yellow, #FFCC1A)', dot: 'var(--ink, #15120F)' },
  { bg: 'var(--c-cyan, #1B98D5)', accent: 'var(--c-yellow, #FFCC1A)', dot: 'var(--paper-white, #FFFBF0)' },
  { bg: 'var(--c-magenta, #DE4479)', accent: 'var(--c-cyan, #1B98D5)', dot: 'var(--ink, #15120F)' },
  { bg: 'var(--c-yellow, #FFCC1A)', accent: 'var(--c-red, #E2402C)', dot: 'var(--ink, #15120F)' },
  { bg: 'var(--c-green, #2E9E5B)', accent: 'var(--c-yellow, #FFCC1A)', dot: 'var(--paper-white, #FFFBF0)' },
];

const INK = 'var(--ink, #15120F)';
const LINE = 'var(--line, #15120F)';
const MAX_CHARS = 14;

/** Başlığın ilk 1–2 kelimesini büyük harf (tr-TR) satırlara böler. */
export function coverLines(title: string): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['?'];
  let take = [words[0]];
  if (words.length > 1 && words[0].length <= 3) take = [words[0], words[1]];
  let truncated = false;
  while (take.join(' ').length > MAX_CHARS && take.length > 1) {
    take = take.slice(0, -1);
    truncated = true;
  }
  let lines = take.map((w) => w.toLocaleUpperCase('tr-TR'));
  if (lines.length === 1 && lines[0].length > MAX_CHARS) {
    lines = [lines[0].slice(0, MAX_CHARS - 1) + '…'];
  } else if (truncated) {
    lines[lines.length - 1] += '…';
  }
  return lines;
}

function fontSizeFor(lines: string[]): number {
  const n = Math.max(...lines.map((l) => l.length));
  return n <= 6 ? 46 : n <= 10 ? 36 : 28;
}

function ComicCoverBase({ title, seed, size, className }: ComicCoverProps) {
  const h = hashString(seed);
  const rnd = mulberry32(h);
  const pal = pick(PALETTES, rnd);
  const template = h % 3; // 0 panel, 1 patlama, 2 hız çizgisi
  const tilt = Math.round((rnd() * 6 - 3) * 10) / 10;
  const corner = Math.floor(rnd() * 4);
  const lines = coverLines(title);
  const fs = fontSizeFor(lines);
  const bandFill = rnd() > 0.5 ? 'var(--c-yellow, #FFCC1A)' : 'var(--paper-white, #FFFBF0)';
  // Aynı seed → aynı tanım içeriği; id seed'den türetilir (render'lar arası kararlı).
  const patId = `cc-ht-${h.toString(36)}`;

  const bandH = lines.length * (fs + 4) + 14;
  const bandY = 100 - bandH / 2;

  const cx = corner % 2 === 0 ? 38 : 162;
  const cy = corner < 2 ? 38 : 162;

  let decor: ReactElement;
  if (template === 0) {
    const split = 70 + Math.round(rnd() * 50);
    const skew = Math.round(rnd() * 24 - 12);
    decor = (
      <g>
        <polygon points={`0,0 ${split + skew},0 ${split - skew},200 0,200`} fill={pal.accent} stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
        <polygon points={`${split + skew},0 200,0 200,${90 + skew} ${split - skew + 20},${100 + skew}`} fill={pal.bg} stroke={LINE} strokeWidth={4} strokeLinejoin="round" />
        <rect width="200" height="200" fill={`url(#${patId})`} opacity="0.5" />
      </g>
    );
  } else if (template === 1) {
    const d = burstPath(`cover:${seed}`, cx, cy, 64, { min: 12, max: 16 });
    decor = (
      <g>
        <rect width="200" height="200" fill={`url(#${patId})`} opacity="0.55" />
        <path d={d} transform="translate(4 4)" fill={INK} />
        <path d={d} fill={pal.accent} stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
      </g>
    );
  } else {
    const rays: ReactElement[] = [];
    const n = 22;
    const off = rnd() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      const w = 0.05 + rnd() * 0.07;
      const r0 = 24 + rnd() * 18;
      const r1 = 150;
      const p = (r: number, ang: number) => `${(100 + Math.cos(ang) * r).toFixed(1)},${(100 + Math.sin(ang) * r).toFixed(1)}`;
      rays.push(<polygon key={i} points={`${p(r0, a - w * 0.3)} ${p(r1, a - w)} ${p(r1, a + w)} ${p(r0, a + w * 0.3)}`} fill={i % 2 === 0 ? INK : pal.accent} />);
    }
    decor = (
      <g>
        <rect width="200" height="200" fill={`url(#${patId})`} opacity="0.4" />
        {rays}
      </g>
    );
  }

  const style = size !== undefined ? { width: typeof size === 'number' ? `${size}px` : size, height: typeof size === 'number' ? `${size}px` : size } : undefined;

  return (
    <svg
      className={`comic-cover${className ? ` ${className}` : ''}`}
      style={style}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`${title} kapağı`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={patId} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx="4.5" cy="4.5" r="2" fill={pal.dot} />
        </pattern>
      </defs>
      <rect width="200" height="200" fill={pal.bg} />
      {decor}
      <g transform={`rotate(${tilt} 100 100)`}>
        <rect x="14" y={bandY + 4} width="176" height={bandH} fill={INK} />
        <rect x="10" y={bandY} width="176" height={bandH} fill={bandFill} stroke={LINE} strokeWidth={3} strokeLinejoin="round" />
        <text
          className="comic-font"
          x="98"
          y={bandY + bandH / 2}
          textAnchor="middle"
          fontSize={fs}
          fill={INK}
          style={{ fontFamily: "var(--font-comic, 'Bangers', 'Impact', sans-serif)" }}
        >
          {lines.map((l, i) => (
            <tspan key={i} x="98" dy={i === 0 ? 0.35 * fs - ((lines.length - 1) * (fs + 4)) / 2 : fs + 4}>
              {l}
            </tspan>
          ))}
        </text>
      </g>
      <rect x="2" y="2" width="196" height="196" fill="none" stroke={LINE} strokeWidth={4} />
    </svg>
  );
}

export const ComicCover = memo(ComicCoverBase);
