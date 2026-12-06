import type { CSSProperties } from 'react';
import { Pin } from 'lucide-react';
import type { PlaylistCardItem } from './usePlaylistSource';

interface Props {
  item: PlaylistCardItem;
  index: number;
  focused: boolean;
  playing: boolean;
  pinned: boolean;
  compact: boolean;
  style?: CSSProperties;
  onOpen: () => void;
  onPin: () => void;
}

export function PlaylistStageCard({ item, index, focused, playing, pinned, compact, style, onOpen, onPin }: Props) {
  return (
    <button type="button" aria-label={item.name} aria-pressed={item.opened}
      data-testid={focused ? 'carousel-card-center' : `carousel-card-${item.id}`}
      data-focused={focused} data-opened={item.opened} data-card-index={index}
      onClick={onOpen} onContextMenu={(e) => { e.preventDefault(); onPin(); }}
      title={`${item.name} (${item.trackCount} parça) · Sağ tıkla sabitle`}
      style={compact ? style : { ...style, position: 'absolute' }}
      className={`tono-playlist-card ${compact ? 'tono-playlist-chip' : 'tono-spatial-card'} ${focused && !compact ? 'tono-card-hero' : ''}`}>
      <span className="flex items-center justify-between gap-2">
        {!compact && <span className="font-mono text-[10px] text-[var(--color-accent)]">{String(index + 1).padStart(2, '0')}</span>}
        <span className="flex items-center gap-1.5">
          {pinned && <Pin className="h-3 w-3 text-[var(--color-accent)]" />}
          {playing && <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />}
          {!compact && <span className="font-mono text-[10px] text-[var(--color-muted)]">{item.trackCount}</span>}
        </span>
      </span>
      <span className="tono-playlist-name min-w-0 truncate font-medium">{item.name}</span>
      {compact && <span className="text-[10px] tabular-nums text-[var(--color-muted)]">{item.trackCount}</span>}
    </button>
  );
}
