import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, Check, Heart, ListPlus, Play, Trash2 } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { AddToPlaylistPopover } from './AddToPlaylistPopover';
import type { Track } from '../../types/spotify';

interface TrackListProps {
  tracks: Track[];
  playbackTracks?: Track[];
  contextUri: string | null;
  emptyText: string;
  scrollSignal?: number;
  selectedIds?: Set<string>;
  onToggleSelect?: (trackId: string) => void;
  onSelectRange?: (trackIds: string[]) => void;
  onRemoveTrack?: (track: Track) => void;
  onMoveTrack?: (fromIndex: number, toIndex: number) => void;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function TrackList({
  tracks,
  playbackTracks,
  contextUri,
  emptyText,
  scrollSignal = 0,
  selectedIds,
  onToggleSelect,
  onSelectRange,
  onRemoveTrack,
  onMoveTrack,
}: TrackListProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const currentTrackId = usePlayerStore((s) => s.playback.currentTrack?.id ?? null);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const localLikedIds = usePlayerStore((s) => s.localLikedIds);
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playlists = usePlayerStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const removeTrackFromPlaylist = usePlayerStore((s) => s.removeTrackFromPlaylist);
  const [ctxMenu, setCtxMenu] = useState<{ track: Track; index: number; x: number; y: number } | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const lastHandledScrollSignalRef = useRef(0);
  const anchorRef = useRef<string | null>(null);

  useEffect(() => {
    anchorRef.current = null;
  }, [tracks]);

  const canRemoveFromActivePlaylist =
    Boolean(onRemoveTrack) ||
    (activeView === 'playlist' &&
      Boolean(selectedPlaylistId) &&
      Boolean(playlists.find((p) => p.id === selectedPlaylistId)?.isWritable));

  const tabular = useThemeStore((s) => s.theme.typography.tabularNumbers);
  const rowHeight = useThemeStore((s) => s.theme.layout.rowHeight);
  const showRowIndex = useThemeStore((s) => s.theme.layout.showRowIndex);
  const showArtist = useThemeStore((s) => s.theme.layout.showArtist);
  const showDuration = useThemeStore((s) => s.theme.layout.showDuration);

  const gridCols = useMemo(() => {
    const actionCol = canRemoveFromActivePlaylist ? '114px' : '92px';
    const wide: string[] = [];
    const compact: string[] = [];
    if (showRowIndex) {
      wide.push('44px');
      compact.push('36px');
    }
    wide.push('minmax(0, 1.4fr)');
    compact.push('minmax(0, 1fr)');
    if (showArtist) wide.push('minmax(0, 1fr)');
    wide.push(actionCol);
    compact.push(actionCol);
    if (showDuration) {
      wide.push('64px');
      compact.push('56px');
    }
    return { wide: wide.join(' '), compact: compact.join(' ') };
  }, [showRowIndex, showArtist, showDuration, canRemoveFromActivePlaylist]);

  const rowVirtualizer = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    initialRect: { width: 800, height: 520 },
  });

  useEffect(() => {
    if (!scrollSignal || scrollSignal === lastHandledScrollSignalRef.current) return;
    lastHandledScrollSignalRef.current = scrollSignal;
    if (!currentTrackId) return;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    if (idx >= 0) {
      rowVirtualizer.scrollToIndex(idx, { align: 'center' });
      setHighlightedId(currentTrackId);
      const timer = window.setTimeout(() => setHighlightedId(null), 1200);
      return () => window.clearTimeout(timer);
    }
  }, [scrollSignal, currentTrackId, tracks, rowVirtualizer]);

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', close);
    };
  }, [ctxMenu]);

  if (tracks.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-sm text-[var(--color-muted)]">
        {emptyText}
      </div>
    );
  }

  return (
    <div
      className="tono-library-container flex min-h-0 flex-1 flex-col"
      style={
        {
          '--track-cols-wide': gridCols.wide,
          '--track-cols-compact': gridCols.compact,
        } as CSSProperties
      }
    >
      <div className="tono-track-grid grid items-center gap-3 border-b border-[var(--color-border)] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-[var(--color-muted)]">
        {showRowIndex && <span className="text-center">#</span>}
        <span>Parça</span>
        {showArtist && <span className="tono-col-artist">Sanatçı</span>}
        <span className="text-right">İşlem</span>
        {showDuration && <span className="text-right">Süre</span>}
      </div>

      <div ref={parentRef} className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {rowVirtualizer.getVirtualItems().map((vRow) => {
            const track = tracks[vRow.index];
            const active = track.id === currentTrackId;
            const isLocalTrack = Boolean(track.localUrl || track.isLocal);
            const saved = isLocalTrack ? localLikedIds.has(track.id) : savedTrackIds.has(track.id);
            const isSelected = Boolean(selectedIds?.has(track.id));

            return (
              <div
                key={`${track.id}-${vRow.index}`}
                role="row"
                onClick={(e) => {
                  if (onToggleSelect && onSelectRange && e.shiftKey) {
                    e.preventDefault();
                    const anchorIdx = anchorRef.current
                      ? tracks.findIndex((t) => t.id === anchorRef.current)
                      : -1;
                    if (anchorIdx < 0) {
                      onToggleSelect(track.id);
                      anchorRef.current = track.id;
                    } else {
                      const from = Math.min(anchorIdx, vRow.index);
                      const to = Math.max(anchorIdx, vRow.index);
                      onSelectRange(tracks.slice(from, to + 1).map((t) => t.id));
                    }
                    return;
                  }
                  if (onToggleSelect && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    onToggleSelect(track.id);
                    anchorRef.current = track.id;
                    return;
                  }
                  void playTrack(track, playbackTracks ?? tracks, contextUri);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setCtxMenu({ track, index: vRow.index, x: e.clientX, y: e.clientY });
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${rowHeight}px`,
                  transform: `translateY(${vRow.start}px)`,
                }}
                className={`deck-track-row tono-track-grid group grid cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors ${
                  active
                    ? 'deck-track-row-active deck-row-shimmer deck-glow-border border bg-[var(--color-surface-elevated)]'
                    : isSelected
                      ? 'border border-[var(--color-accent)]/60 bg-[var(--color-surface-elevated)]/80'
                      : 'border border-transparent hover:bg-[var(--color-surface-elevated)]'
                } ${highlightedId === track.id ? 'ring-1 ring-[var(--color-accent)]' : ''}`}
              >
                {showRowIndex && (
                  <span
                    onClick={(e) => {
                      if (!onToggleSelect) return;
                      e.stopPropagation();
                      onToggleSelect(track.id);
                      anchorRef.current = track.id;
                    }}
                    title={onToggleSelect ? 'Seç / Seçimi kaldır' : undefined}
                    className={`flex items-center justify-center text-xs ${
                      tabular ? 'tabular-nums' : ''
                    } ${active ? 'deck-glow-text text-[var(--color-accent)]' : 'text-[var(--color-muted)]'}`}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    ) : active && isPlaying ? (
                      <span className="deck-eq" aria-label="Çalıyor">
                        <span className="deck-eq-bar" />
                        <span className="deck-eq-bar" />
                        <span className="deck-eq-bar" />
                      </span>
                    ) : active ? (
                      <Play className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      String(vRow.index + 1).padStart(2, '0')
                    )}
                  </span>
                )}

                <div className="min-w-0">
                  <div
                    className={`truncate ${
                      active
                        ? 'deck-glow-text font-medium text-[var(--color-accent)]'
                        : 'text-[var(--color-text)]'
                    }`}
                  >
                    {track.name}
                  </div>
                  {showArtist && (
                    <div className="tono-row-artist-inline truncate text-[11px] text-[var(--color-muted)]">
                      {track.artist}
                    </div>
                  )}
                </div>

                {showArtist && (
                  <span className="tono-col-artist truncate text-xs text-[var(--color-muted)]">{track.artist}</span>
                )}

                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    aria-label={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    title={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleLike(track);
                    }}
                    className={`tono-row-actions rounded p-1 transition-colors hover:bg-[var(--color-bg)] focus-visible:opacity-100 ${
                      saved
                        ? 'opacity-100 text-[var(--color-accent)]'
                        : 'opacity-0 text-[var(--color-muted)] group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    aria-label="Sıraya ekle"
                    title="Sıraya ekle"
                    onClick={(e) => {
                      e.stopPropagation();
                      void addToQueue(track);
                    }}
                    className="tono-row-actions rounded p-1 text-[var(--color-muted)] opacity-0 transition-colors hover:bg-[var(--color-bg)] hover:text-[var(--color-accent)] focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                  </button>
                  <AddToPlaylistPopover track={track} revealOnRowHover />
                  {canRemoveFromActivePlaylist && (onRemoveTrack || selectedPlaylistId) && (
                    <button
                      type="button"
                      aria-label="Listeden çıkar"
                      title="Listeden çıkar"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onRemoveTrack) {
                          onRemoveTrack(track);
                        } else if (selectedPlaylistId) {
                          void removeTrackFromPlaylist(selectedPlaylistId, track);
                        }
                      }}
                      className="tono-row-actions rounded p-1 text-[var(--color-muted)] opacity-0 transition-colors hover:bg-[var(--color-bg)] hover:text-rose-400 focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {showDuration && (
                  <span
                    className={`text-right text-xs text-[var(--color-muted)] ${
                      tabular ? 'tabular-nums' : ''
                    }`}
                  >
                    {formatDuration(track.durationMs)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {ctxMenu && (
        <div
          role="menu"
          style={{ left: Math.min(ctxMenu.x, window.innerWidth - 190), top: Math.min(ctxMenu.y, window.innerHeight - 130) }}
          onClick={(e) => e.stopPropagation()}
          className="deck-panel tono-panel-pop fixed z-50 w-44 space-y-0.5 p-1.5 text-xs shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void playTrack(ctxMenu.track, playbackTracks ?? tracks, contextUri);
              setCtxMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
          >
            <Play className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Oynat</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void addToQueue(ctxMenu.track);
              setCtxMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
          >
            <ListPlus className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Sıraya ekle</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void toggleLike(ctxMenu.track);
              setCtxMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
          >
            <Heart className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>
              {(ctxMenu.track.localUrl || ctxMenu.track.isLocal
                ? localLikedIds.has(ctxMenu.track.id)
                : savedTrackIds.has(ctxMenu.track.id))
                ? 'Beğenmekten vazgeç'
                : 'Beğen'}
            </span>
          </button>
          {onMoveTrack && ctxMenu.index > 0 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onMoveTrack(ctxMenu.index, ctxMenu.index - 1);
                setCtxMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
            >
              <ArrowUp className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Yukarı taşı</span>
            </button>
          )}
          {onMoveTrack && ctxMenu.index < tracks.length - 1 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onMoveTrack(ctxMenu.index, ctxMenu.index + 1);
                setCtxMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
            >
              <ArrowDown className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Aşağı taşı</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
