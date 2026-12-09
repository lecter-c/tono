import { memo, type ReactNode } from 'react';
import { hashString } from './seed';
import './comic-kit.css';

export interface StickerProps {
  children?: ReactNode;
  color?: 'red' | 'yellow' | 'cyan' | 'magenta' | 'green' | 'white';
  rotate?: number;
  seed?: string;
  comic?: boolean;
  className?: string;
}

function StickerBase({ children, color = 'yellow', rotate, seed = 'sticker', comic = false, className }: StickerProps) {
  const deg = rotate ?? ((hashString(seed) % 81) - 40) / 10; // -4..4
  const cls = ['comic-sticker', `comic-sticker--${color}`, comic ? 'comic-sticker--comic' : '', className].filter(Boolean).join(' ');
  return (
    <span className={cls} style={{ transform: `rotate(${deg}deg)` }}>
      {children}
      <svg className="comic-sticker__peel" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
        <path d="M0 0L14 0L0 14Z" transform="translate(0 0)" fill="var(--paper, #F3E9D2)" stroke="var(--line, #15120F)" strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export const Sticker = memo(StickerBase);
