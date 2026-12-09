import { memo, type ReactNode } from 'react';
import { burstPath } from './seed';
import './comic-kit.css';

export type InkColor = 'red' | 'yellow' | 'cyan' | 'magenta';

const FILL: Record<InkColor, string> = {
  red: 'var(--c-red, #E2402C)',
  yellow: 'var(--c-yellow, #FFCC1A)',
  cyan: 'var(--c-cyan, #1B98D5)',
  magenta: 'var(--c-magenta, #DE4479)',
};

export interface InkBurstProps {
  children?: ReactNode;
  color?: InkColor;
  size?: number | string;
  rotate?: number;
  seed?: string;
  className?: string;
}

function InkBurstBase({ children, color = 'yellow', size = 120, rotate = -6, seed = 'pow', className }: InkBurstProps) {
  const d = burstPath(seed, 50, 50, 44);
  const dim = typeof size === 'number' ? `${size}px` : size;
  return (
    <span
      className={`comic-burst${className ? ` ${className}` : ''}`}
      style={{ width: dim, height: dim, transform: `rotate(${rotate}deg)` }}
    >
      <svg className="comic-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path data-role="shadow" d={d} transform="translate(4 4)" fill="var(--ink, #15120F)" />
        <path
          data-role="body"
          d={d}
          fill={FILL[color]}
          stroke="var(--line, #15120F)"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </svg>
      <span className="comic-burst__label">{children}</span>
    </span>
  );
}

export const InkBurst = memo(InkBurstBase);
