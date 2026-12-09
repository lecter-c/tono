import { memo, useMemo } from 'react';
import { rngFrom } from './seed';
import './comic-kit.css';

export interface InkRuleProps {
  variant?: 'single' | 'double' | 'zigzag';
  seed?: string;
  height?: number;
  className?: string;
}

const W = 400;

function wobble(rnd: () => number, y: number, amp: number): string {
  let d = `M4 ${y + (rnd() - 0.5) * amp}`;
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const x = 4 + ((W - 8) * i) / steps;
    const cy = y + (rnd() - 0.5) * amp * 2;
    const ey = y + (rnd() - 0.5) * amp;
    d += `Q${(x - (W - 8) / steps / 2).toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${ey.toFixed(1)}`;
  }
  return d;
}

function zig(rnd: () => number, y: number): string {
  let d = `M4 ${y}`;
  const n = 28;
  for (let i = 1; i <= n; i++) {
    const x = 4 + ((W - 8) * i) / n;
    const up = i % 2 === 1;
    d += `L${x.toFixed(1)} ${(y + (up ? -5 : 5) + (rnd() - 0.5) * 3).toFixed(1)}`;
  }
  return d;
}

function InkRuleBase({ variant = 'single', seed = 'rule', height, className }: InkRuleProps) {
  const paths = useMemo(() => {
    const r = rngFrom(`rule:${seed}`);
    if (variant === 'zigzag') return [zig(r, 10)];
    if (variant === 'double') return [wobble(r, 6, 2.5), wobble(r, 16, 2.5)];
    return [wobble(r, 8, 3)];
  }, [variant, seed]);
  const h = variant === 'double' ? 22 : variant === 'zigzag' ? 20 : 16;
  return (
    <svg
      className={`comic-rule${className ? ` ${className}` : ''}`}
      viewBox={`0 0 ${W} ${h}`}
      preserveAspectRatio="none"
      width="100%"
      height={height ?? h}
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="var(--line, #15120F)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

export const InkRule = memo(InkRuleBase);
