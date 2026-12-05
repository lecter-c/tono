import { useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Heart, ListPlus, Play, Trash2 } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { AddToPlaylistPopover } from './AddToPlaylistPopover';
import type { Track } from '../../types/spotify';

interface TrackListProps {
  tracks: Track[];
  contextUri: string | null;
  emptyText: string;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function TrackList({ tracks, contextUri, emptyText }: TrackListProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const currentTrackId = usePlayerStore((s) => s.playback.currentTrack?.id ?? null);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playlists = usePlayerStore((s) => s.playlists);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const removeTrackFromPlaylist = usePlayerStore((s) => s.removeTrackFromPlaylist);

  const canRemoveFromActivePlaylist =
    activeView === 'playlist' &&
    Boolean(selectedPlaylistId) &&
    Boolean(playlists.find((p) => p.id === selectedPlaylistId)?.isWritable);

  const tabular = useThemeStore((s) => s.theme.typography.tabularNumbers);
  const rowHeight = useThemeStore((s) => s.theme.layout.rowHeight);
  const showRowIndex = useThemeStore((s) => s.theme.layout.showRowIndex);
  const showArtist = useThemeStore((s) => s.theme.layout.showArtist);
  const showDuration = useThemeStore((s) => s.theme.layout.showDuration);

  const gridTemplateColumns = useMemo(() => {
    const cols: string[] = [];
    if (showRowIndex) cols.push('44px');
    cols.push('minmax(0, 1.4fr)');
    if (showArtist) cols.push('minmax(0, 1fr)');
    cols.push(canRemoveFromActivePlaylist ? '114px' : '92px');
    if (showDuration) cols.push('64px');
    return cols.join(' ');
  }, [showRowIndex, showArtist, showDuration, canRemoveFromActivePlaylist]);

  const rowVirtualizer = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    initialRect: { width: 800, height: 520 },
  });

  if (tracks.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-sm text-[var(--color-muted)]">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="grid items-center gap-3 border-b border-[var(--color-border)] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-[var(--color-muted)]"
        style={{ gridTemplateColumns }}
      >
        {showRowIndex && <span className="text-center">#</span>}
        <span>Parça</span>
        {showArtist && <span>Sanatçı</span>}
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
            const saved = savedTrackIds.has(track.id);

            return (
              <div
                key={`${track.id}-${vRow.index}`}
                role="row"
                onClick={() => void playTrack(track, tracks, contextUri)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${rowHeight}px`,
                  transform: `translateY(${vRow.start}px)`,
                  gridTemplateColumns,
                }}
                className={`deck-track-row group grid cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors ${
                  active
                    ? 'deck-track-row-active deck-row-shimmer deck-glow-border border bg-[var(--color-surface-elevated)]'
                    : 'border border-transparent hover:bg-[var(--color-surface-elevated)]'
                }`}
              >
                {showRowIndex && (
                  <span
                    className={`flex items-center justify-center text-xs ${
                      tabular ? 'tabular-nums' : ''
                    } ${active ? 'deck-glow-text text-[var(--color-accent)]' : 'text-[var(--color-muted)]'}`}
                  >
                    {active && isPlaying ? (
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

                <span
                  className={`truncate ${
                    active
                      ? 'deck-glow-text font-medium text-[var(--color-accent)]'
                      : 'text-[var(--color-text)]'
                  }`}
                >
                  {track.name}
                </span>

                {showArtist && (
                  <span className="truncate text-xs text-[var(--color-muted)]">{track.artist}</span>
                )}

                <div className="flex items-center justify-end gap-1 opacity-75 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    aria-label={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    title={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleLike(track);
                    }}
                    className={`rounded p-1 transition-colors hover:bg-[var(--color-bg)] ${
                      saved ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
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
                    className="rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-bg)] hover:text-[var(--color-accent)]"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                  </button>
                  <AddToPlaylistPopover track={track} />
                  {canRemoveFromActivePlaylist && selectedPlaylistId && (
                    <button
                      type="button"
                      aria-label="Listeden çıkar"
                      title="Listeden çıkar"
                      onClick={(e) => {
                        e.stopPropagation();
                        void removeTrackFromPlaylist(selectedPlaylistId, track);
                      }}
                      className="rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-bg)] hover:text-rose-400"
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
    </div>
  );
}
