import type { CSSProperties, DragEvent } from 'react';
import { Pin } from 'lucide-react';
import { Sticker } from '../comic/Sticker';
import { coverKeyFor } from '../../store/playlistCoverStore';
import { formatTotalDuration } from '../../lib/playlistCover';
import { PlaylistCover } from './PlaylistCover';
import type { PlaylistCardItem } from './usePlaylistSource';

export type PlaylistCardVariant = 'shelf' | 'small' | 'edge' | 'ring';

interface Props {
  item: PlaylistCardItem;
  index: number;
  variant: PlaylistCardVariant;
  focused: boolean;
  playing: boolean;
  pinned: boolean;
  style?: CSSProperties;
  draggable?: boolean;
  dragging?: boolean;
  dropSide?: 'before' | 'after' | null;
  onOpen: () => void;
  onContextMenu: (x: number, y: number) => void;
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (e: DragEvent<HTMLButtonElement>) => void;
  onDrop?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: () => void;
}

const KIND_LABEL = { local: 'Yerel', smart: 'Yerel', spotify: 'Spotify' } as const;

export function PlaylistStageCard({ item, index, variant, focused, playing, pinned, style, draggable, dragging, dropSide, onOpen, onContextMenu, onDragStart, onDragOver, onDrop, onDragEnd }: Props) {
  const duration = formatTotalDuration(item.durationMs);
  const small = variant === 'small';
  return (
    <button type="button" aria-label={`${item.name}, ${item.trackCount} parça${playing ? ', çalıyor' : ''}`} aria-pressed={item.opened}
      data-testid={focused ? 'carousel-card-center' : `carousel-card-${item.id}`}
      data-card-id={item.id} data-focused={focused} data-opened={item.opened} data-playing={playing} data-card-index={index}
      data-variant={variant} data-dragging={dragging || undefined} data-drop={dropSide ?? undefined}
      draggable={draggable || undefined}
      onClick={onOpen}
      onContextMenu={(e) => { e.preventDefault(); onContextMenu(e.clientX, e.clientY); }}
      onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={onDragEnd}
      title={`${item.name} · ${item.trackCount} parça`}
      style={variant === 'ring' ? { ...style, position: 'absolute' } : style}
      className={`tono-playlist-card tono-pcard tono-pcard-${variant} ${variant === 'ring' ? 'tono-spatial-card' : ''} ${focused && variant === 'ring' ? 'tono-card-hero' : ''} ${item.opened && variant !== 'ring' ? 'tono-pcard-opened' : ''}`}>
      <PlaylistCover coverKey={coverKeyFor(item)} name={item.name} imageUrl={item.imageUrl} playing={playing} />
      <span className="tono-pcard-body">
        <span className="tono-playlist-name tono-pcard-name" title={item.name}>{item.name}</span>
        <span className="tono-pcard-meta">
          <Sticker color={playing ? 'yellow' : 'white'} seed={item.id} className="tcv-count">{item.trackCount}{small ? '' : ' parça'}</Sticker>
          {!small && duration && <span>{duration}</span>}
          {!small && <span className="tono-pcard-kind">{KIND_LABEL[item.kind]}</span>}
          {pinned && <Pin className="tono-pcard-pin" aria-hidden="true" />}
        </span>
      </span>
    </button>
  );
}
