import { memo, useMemo, type CSSProperties, type ReactNode } from 'react';
import { burstPath, rngFrom } from './seed';
import './comic-kit.css';

export interface SpeechBubbleProps {
  children?: ReactNode;
  variant?: 'speech' | 'shout' | 'thought';
  tail?: 'left' | 'right' | 'bottom';
  seed?: string;
  className?: string;
}

const INK = 'var(--ink, #15120F)';
const LINE = 'var(--line, #15120F)';
const PAPER = 'var(--paper-white, #FFFBF0)';

// Tüm arka plan 0..100 viewBox'ında, preserveAspectRatio none ile esner.
function speechShapes(seed: string, tail: 'left' | 'right' | 'bottom') {
  const r = rngFrom(`bubble:${seed}`);
  const j = () => Math.round((r() - 0.5) * 40) / 10;
  const body =
    `M${8 + j()} ${18 + j()}Q50 ${2 + j()} ${92 + j()} ${14 + j()}Q${99 + j()} 45 ${93 + j()} ${78 + j()}` +
    `Q50 ${92 + j()} ${7 + j()} ${80 + j()}Q${0 + j()} 48 ${8 + j()} ${18 + j()}Z`;
  return { body, tailPath: TAIL_PATH[tail] };
}

// Kuyruk gövdeden bağımsız, sabit oranlı (40x26) ayrı SVG'dir; genişliği CSS'te
// min(64px, %12) ile sınırlanır, böylece gövde ne kadar esnerse esnesin sivrilmez.
export const TAIL_WIDTH = 'min(64px, 12%)';
export const TAIL_VIEWBOX = '0 0 40 26';
const TAIL_PATH = {
  left: 'M26 0L0 26L40 10Z',
  right: 'M26 0L0 26L40 10Z', // CSS scaleX(-1) ile aynalanır
  bottom: 'M6 0L0 26L30 0Z',
} as const;

function thoughtShapes(seed: string) {
  const r = rngFrom(`thought:${seed}`);
  const bumps = 9;
  let d = '';
  for (let i = 0; i < bumps; i++) {
    const a0 = (i / bumps) * Math.PI * 2;
    const a1 = ((i + 1) / bumps) * Math.PI * 2;
    const rad = 44 + (r() - 0.5) * 3;
    const x0 = 50 + Math.cos(a0) * rad;
    const y0 = 46 + Math.sin(a0) * rad * 0.8;
    const x1 = 50 + Math.cos(a1) * rad;
    const y1 = 46 + Math.sin(a1) * rad * 0.8;
    if (i === 0) d += `M${x0.toFixed(1)} ${y0.toFixed(1)}`;
    const mx = 50 + Math.cos((a0 + a1) / 2) * (rad + 9);
    const my = 46 + Math.sin((a0 + a1) / 2) * (rad + 9) * 0.8;
    d += `Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d + 'Z';
}

function tailPathStyle(tailPath: string | null): CSSProperties | undefined {
  return tailPath ? ({ '--bt-w': TAIL_WIDTH } as CSSProperties) : undefined;
}

function SpeechBubbleBase({ children, variant = 'speech', tail = 'bottom', seed = 'bubble', className }: SpeechBubbleProps) {
  const shapes = useMemo(() => {
    if (variant === 'shout') return { body: burstPath(seed, 50, 50, 50, { min: 12, max: 16 }), tailPath: null };
    if (variant === 'thought') return { body: thoughtShapes(seed), tailPath: null };
    return speechShapes(seed, tail);
  }, [variant, tail, seed]);

  const cls = ['comic-bubble', `comic-bubble--${variant}`, `comic-bubble--tail-${tail}`, className].filter(Boolean).join(' ');
  const dots =
    variant === 'thought'
      ? tail === 'left'
        ? [[10, 96, 5], [3, 108, 3]]
        : tail === 'right'
          ? [[90, 96, 5], [97, 108, 3]]
          : [[34, 98, 5], [26, 110, 3]]
      : [];

  return (
    <div className={cls} style={tailPathStyle(shapes.tailPath)}>
      <svg className="comic-bubble__bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g transform="translate(4 4)" fill={INK}>
          <path d={shapes.body} vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      {shapes.tailPath && (
        <svg className={`comic-bubble__tail comic-bubble__tail--${tail}`} viewBox={TAIL_VIEWBOX} aria-hidden="true" focusable="false" data-testid="bubble-tail">
          <path d={shapes.tailPath} fill={INK} transform="translate(3 3)" />
          <path d={shapes.tailPath} fill={PAPER} stroke={LINE} strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <svg className="comic-bubble__bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d={shapes.body} fill={PAPER} stroke={LINE} strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {dots.map(([cx, cy, rr], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={rr} ry={rr * 0.8} fill={PAPER} stroke={LINE} strokeWidth={3} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="comic-bubble__content">{children}</div>
    </div>
  );
}

export const SpeechBubble = memo(SpeechBubbleBase);
