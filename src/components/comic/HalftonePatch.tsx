import { memo, useId } from 'react';
import './comic-kit.css';

export interface HalftonePatchProps {
  position?: 'tl' | 'tr' | 'bl' | 'br' | 'fill';
  color?: string;
  dot?: number;
  size?: number | string;
  fade?: boolean;
  opacity?: number;
  className?: string;
}

function HalftonePatchBase({
  position = 'fill',
  color = 'var(--ink, #15120F)',
  dot = 1.6,
  size = 120,
  fade = true,
  opacity = 0.35,
  className,
}: HalftonePatchProps) {
  const uid = useId().replace(/:/g, '');
  const pat = `ht-p-${uid}`;
  const grad = `ht-g-${uid}`;
  const mask = `ht-m-${uid}`;
  const step = Math.max(dot * 3.2, 4);
  const dim = position === 'fill' ? undefined : typeof size === 'number' ? `${size}px` : size;
  const origin = { tl: '0% 0%', tr: '100% 0%', bl: '0% 100%', br: '100% 100%', fill: '50% 50%' }[position];
  const [fx, fy] = origin.split(' ').map((s) => s.replace('%', ''));
  return (
    <svg
      className={`comic-halftone comic-halftone--${position}${className ? ` ${className}` : ''}`}
      style={{ width: dim, height: dim, opacity }}
      width={dim ? undefined : '100%'}
      height={dim ? undefined : '100%'}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={pat} width={step} height={step} patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <circle cx={step / 2} cy={step / 2} r={dot} fill={color} />
        </pattern>
        <radialGradient id={grad} cx={`${fx}%`} cy={`${fy}%`} r={position === 'fill' ? '70%' : '100%'}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id={mask}>
          <rect width="100%" height="100%" fill={fade ? `url(#${grad})` : '#fff'} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pat})`} mask={`url(#${mask})`} />
    </svg>
  );
}

export const HalftonePatch = memo(HalftonePatchBase);
