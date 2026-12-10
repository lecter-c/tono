import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, Check, Heart, ListPlus, Play, Trash2 } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { InkRule } from '../comic';
import { AddToPlaylistPopover } from './AddToPlaylistPopover';
import type { Track } from '../../types/spotify';

interface TrackListProps {
  tracks: Track[];
  playbackTracks?: Track[];
  contextUri: string | null;
  emptyText: string;
  emptyArt?: boolean;
  /** Boş durum sanat alanının altında gösterilen eylem düğmeleri. */
  emptyActions?: ReactNode;
  scrollSignal?: number;
  selectedIds?: Set<string>;
  onToggleSelect?: (trackId: string) => void;
  onSelectRange?: (trackIds: string[]) => void;
  onRemoveTrack?: (track: Track) => void;
  onMoveTrack?: (trackId: string, targetTrackId: string) => void;
}

const MOBILE_QUERY = '(max-width: 600px)';

/** <= 600px: dokunma hedefi 44px olsun diye satır ve eylem sütunu büyür. */
function useMobileViewport(): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(MOBILE_QUERY).matches)
  );
  useEffect(() => {
    const mq = window.matchMedia?.(MOBILE_QUERY);
    if (!mq) return;
    const onChange = () => setMobile(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return mobile;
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
  emptyArt = false,
  emptyActions,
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
  const [activeIndex, setActiveIndex] = useState<number>(() => {
    const idx = currentTrackId ? tracks.findIndex((t) => t.id === currentTrackId) : -1;
    return idx >= 0 ? idx : 0;
  });
  const safeActiveIndex = Math.max(0, Math.min(activeIndex, tracks.length - 1));

  useEffect(() => {
    anchorRef.current = null;
  }, [tracks]);

  const canRemoveFromActivePlaylist =
    Boolean(onRemoveTrack) ||
    (activeView === 'playlist' &&
      Boolean(selectedPlaylistId) &&
      Boolean(playlists.find((p) => p.id === selectedPlaylistId)?.isWritable));

  const tabular = useThemeStore((s) => s.theme.typography.tabularNumbers);
  const themeRowHeight = useThemeStore((s) => s.theme.layout.rowHeight);
  const mobile = useMobileViewport();
  const rowHeight = mobile ? Math.max(themeRowHeight, 44) : themeRowHeight;
  const showRowIndex = useThemeStore((s) => s.theme.layout.showRowIndex);
  const showArtist = useThemeStore((s) => s.theme.layout.showArtist);
  const showDuration = useThemeStore((s) => s.theme.layout.showDuration);

  const gridCols = useMemo(() => {
    const actionCol = canRemoveFromActivePlaylist ? '136px' : '102px';
    const touchCol = mobile
      ? canRemoveFromActivePlaylist ? '176px' : '132px'
      : canRemoveFromActivePlaylist ? '164px' : '124px';
    const wide: string[] = [];
    const compact: string[] = [];
    const tiny: string[] = [];
    if (showRowIndex) {
      wide.push('44px');
      compact.push('40px');
    }
    wide.push('minmax(0, 1.6fr)');
    compact.push('minmax(0, 1fr)');
    tiny.push('minmax(0, 1fr)');
    if (showArtist) wide.push('minmax(0, 1fr)');
    wide.push(actionCol);
    compact.push(touchCol);
    tiny.push(touchCol);
    if (showDuration) {
      wide.push('56px');
      compact.push('52px');
      tiny.push('48px');
    }
    return { wide: wide.join(' '), compact: compact.join(' '), tiny: tiny.join(' ') };
  }, [showRowIndex, showArtist, showDuration, canRemoveFromActivePlaylist, mobile]);

  const rowVirtualizer = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
    initialRect: { width: 800, height: 520 },
  });

  // Satır yüksekliği değişince (mobil <-> masaüstü) ölçüm önbelleği yenilenir.
  const lastRowHeightRef = useRef(rowHeight);
  useEffect(() => {
    if (lastRowHeightRef.current === rowHeight) return;
    lastRowHeightRef.current = rowHeight;
    rowVirtualizer.measure?.();
  }, [rowHeight, rowVirtualizer]);

  const virtualItems = rowVirtualizer.getVirtualItems();
  const tabbableIndex = virtualItems.some((v) => v.index === safeActiveIndex)
    ? safeActiveIndex
    : (virtualItems[0]?.index ?? safeActiveIndex);

  const pendingFocusRef = useRef<number | null>(null);
  const focusRafRef = useRef<number | null>(null);

  const tryFocusPending = () => {
    const target = pendingFocusRef.current;
    if (target === null) return true;
    const el = parentRef.current?.querySelector<HTMLElement>(`[data-row-index="${target}"]`);
    if (!el) return false;
    el.focus();
    pendingFocusRef.current = null;
    return true;
  };

  // Render sonrası: hedef satır DOM'daysa odakla.
  useEffect(() => {
    tryFocusPending();
  });

  useEffect(
    () => () => {
      if (focusRafRef.current !== null) cancelAnimationFrame(focusRafRef.current);
    },
    [],
  );

  const requestRowFocus = (index: number) => {
    pendingFocusRef.current = index;
    if (focusRafRef.current !== null) cancelAnimationFrame(focusRafRef.current);
    let attempts = 0;
    const step = () => {
      focusRafRef.current = null;
      if (pendingFocusRef.current !== index) return;
      if (tryFocusPending()) return;
      attempts += 1;
      if (attempts >= 10) {
        pendingFocusRef.current = null;
        return;
      }
      focusRafRef.current = requestAnimationFrame(step);
    };
    focusRafRef.current = requestAnimationFrame(step);
  };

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

  const menuRef = useRef<HTMLDivElement>(null);

  const closeCtxMenu = (restoreFocus: boolean) => {
    const idx = ctxMenu?.index ?? null;
    setCtxMenu(null);
    if (restoreFocus && idx !== null) {
      window.setTimeout(() => {
        parentRef.current?.querySelector<HTMLElement>(`[data-row-index="${idx}"]`)?.focus();
      }, 0);
    }
  };

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      window.removeEventListener('click', close);
    };
  }, [ctxMenu]);

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeCtxMenu(true);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    const cur = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (cur + 1) % items.length : (cur <= 0 ? items.length - 1 : cur - 1);
    items[next].focus();
  };

  const openCtxMenuAtRow = (track: Track, index: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setCtxMenu({ track, index, x: r.left + 24, y: r.bottom });
  };

  if (tracks.length === 0) {
    if (emptyArt) {
      return (
        <div className="cl-empty cl-empty--art flex flex-1 flex-col items-center justify-center gap-4 px-6 text-sm">
          <svg className="cl-empty__box" viewBox="0 0 120 96" width="120" height="96" aria-hidden="true" focusable="false">
            <path d="M14 36 L60 20 L106 36 L60 52 Z" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M14 36 L16 72 L60 90 L60 52" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M106 36 L104 72 L60 90" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M34 28 L18 12 M60 20 L60 4 M86 28 L102 12" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          </svg>
          <p className="cl-empty__says comic-title">HENÜZ KAYIT YOK!</p>
          <p className="cl-empty__text">{emptyText}</p>
          {emptyActions && <div className="cl-empty__actions">{emptyActions}</div>}
        </div>
      );
    }
    return (
      <div className="cl-empty flex flex-1 items-center justify-center px-6 text-sm">
        {emptyText}
      </div>
    );
  }

  return (
    <div
      className={`tono-library-container cl-list flex min-h-0 flex-1 flex-col ${activeView === 'liked' ? 'cl-list--liked' : ''}`}
      style={
        {
          '--track-cols-wide': gridCols.wide,
          '--track-cols-compact': gridCols.compact,
          '--track-cols-tiny': gridCols.tiny,
        } as CSSProperties
      }
    >
      <div className="cl-head-row tono-track-grid grid items-center gap-3 px-4">
        {showRowIndex && <span className="cl-idx text-center">#</span>}
        <span>Parça</span>
        {showArtist && <span className="tono-col-artist">Sanatçı</span>}
        <span aria-hidden="true" />
        {showDuration && <span className="text-right">Süre</span>}
      </div>

      <div ref={parentRef} role="grid" aria-rowcount={tracks.length} className="cl-scroll min-h-0 flex-1 overflow-y-auto px-2 py-1">
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualItems.map((vRow) => {
            const track = tracks[vRow.index];
            const active = track.id === currentTrackId;
            const isLocalTrack = Boolean(track.localUrl || track.isLocal);
            const saved = isLocalTrack ? localLikedIds.has(track.id) : savedTrackIds.has(track.id);
            const isSelected = Boolean(selectedIds?.has(track.id));

            return (
              <div
                key={`${track.id}-${vRow.index}`}
                role="row"
                aria-rowindex={vRow.index + 1}
                data-row-index={vRow.index}
                tabIndex={vRow.index === tabbableIndex ? 0 : -1}
                onFocus={(e) => {
                  if (e.target === e.currentTarget) setActiveIndex(vRow.index);
                }}
                onKeyDown={(e) => {
                  const rowEl = e.currentTarget;
                  const targetEl = e.target as HTMLElement;
                  const actions = Array.from(rowEl.querySelectorAll<HTMLElement>('.cl-actions button'));
                  const actionIdx = targetEl === rowEl ? -1 : actions.indexOf(targetEl);
                  if (targetEl !== rowEl && actionIdx < 0) return;
                  if (actionIdx >= 0) {
                    // Satır eylemleri: roving tabindex — ←/→/Home/End eylemler arasında gezer.
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.key === 'ArrowLeft' && actionIdx === 0) rowEl.focus();
                      else if (e.key === 'ArrowLeft') actions[actionIdx - 1].focus();
                      else if (e.key === 'ArrowRight') actions[Math.min(actions.length - 1, actionIdx + 1)].focus();
                      else if (e.key === 'Home') actions[0].focus();
                      else actions[actions.length - 1].focus();
                      return;
                    }
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  } else if (e.key === 'ArrowRight' && actions.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    actions[0].focus();
                    return;
                  }
                  const hasMod = e.ctrlKey || e.metaKey || e.altKey || e.shiftKey;
                  if (actionIdx >= 0) {
                    // yalnız ↑/↓ buraya düşer
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    void playTrack(track, playbackTracks ?? tracks, contextUri);
                  } else if (
                    onToggleSelect &&
                    ((e.key === 'x' && !hasMod) || (e.key === ' ' && e.ctrlKey))
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleSelect(track.id);
                    anchorRef.current = track.id;
                  } else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
                    e.preventDefault();
                    openCtxMenuAtRow(track, vRow.index, e.currentTarget);
                  } else if (
                    e.key === 'ArrowUp' ||
                    e.key === 'ArrowDown' ||
                    e.key === 'PageUp' ||
                    e.key === 'PageDown' ||
                    e.key === 'Home' ||
                    e.key === 'End'
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    const last = tracks.length - 1;
                    const pageSize = Math.max(
                      1,
                      Math.floor((parentRef.current?.clientHeight || rowHeight * 10) / rowHeight) - 1,
                    );
                    let next = vRow.index;
                    if (e.key === 'ArrowUp') next -= 1;
                    else if (e.key === 'ArrowDown') next += 1;
                    else if (e.key === 'PageUp') next -= pageSize;
                    else if (e.key === 'PageDown') next += pageSize;
                    else if (e.key === 'Home') next = 0;
                    else next = last;
                    next = Math.max(0, Math.min(last, next));
                    setActiveIndex(next);
                    rowVirtualizer.scrollToIndex(next);
                    requestRowFocus(next);
                  }
                }}
                onClick={(e) => {
                  setActiveIndex(vRow.index);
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
                data-saved={saved ? 'true' : undefined}
                data-alt={vRow.index % 2 === 1 ? 'true' : undefined}
                className={`cl-row deck-track-row tono-track-grid group grid cursor-pointer items-center gap-3 px-2 text-sm ${
                  active ? 'cl-row--active deck-track-row-active' : ''
                } ${isSelected ? 'cl-row--selected' : ''} ${highlightedId === track.id ? 'cl-row--flash' : ''}`}
              >
                {showRowIndex && (
                  <span
                    role="gridcell"
                    onClick={(e) => {
                      if (!onToggleSelect) return;
                      e.stopPropagation();
                      onToggleSelect(track.id);
                      anchorRef.current = track.id;
                    }}
                    title={onToggleSelect ? 'Seç / Seçimi kaldır' : undefined}
                    className={`cl-idx cl-num flex items-center justify-center ${
                      tabular ? 'tabular-nums' : ''
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-4 w-4" strokeWidth={3.5} />
                    ) : active && isPlaying ? (
                      <span className="deck-eq" aria-label="Çalıyor">
                        <span className="deck-eq-bar" />
                        <span className="deck-eq-bar" />
                        <span className="deck-eq-bar" />
                      </span>
                    ) : active ? (
                      <Play className="h-4 w-4 fill-current" strokeWidth={3.5} />
                    ) : (
                      String(vRow.index + 1).padStart(2, '0')
                    )}
                  </span>
                )}

                <div className="min-w-0" role="gridcell">
                  <div className="cl-name-line">
                    <span className="cl-name truncate">{track.name}</span>
                    {active && (
                      <span className="cl-nowplaying" aria-hidden="true">
                        {isPlaying ? 'ÇALIYOR!' : 'DURDU'}
                      </span>
                    )}
                  </div>
                  {showArtist && (
                    <div className="tono-row-artist-inline cl-sub truncate text-[12px]">
                      {track.artist}
                    </div>
                  )}
                </div>

                {showArtist && (
                  <span role="gridcell" className="tono-col-artist cl-sub truncate text-sm">{track.artist}</span>
                )}

                <div role="gridcell" className="cl-actions flex items-center justify-end gap-1">
                  <button
                    type="button"
                    aria-label={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    tabIndex={-1}
                    title={saved ? 'Beğenmekten vazgeç' : 'Beğen'}
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleLike(track);
                    }}
                    className="cl-act cl-act--like"
                  >
                    <Heart className="cl-heart" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sıraya ekle"
                    tabIndex={-1}
                    title="Sıraya ekle"
                    onClick={(e) => {
                      e.stopPropagation();
                      void addToQueue(track);
                    }}
                    className="cl-act"
                  >
                    <ListPlus className="h-4 w-4" />
                  </button>
                  <AddToPlaylistPopover track={track} revealOnRowHover triggerTabIndex={-1} />
                  {canRemoveFromActivePlaylist && (onRemoveTrack || selectedPlaylistId) && (
                    <button
                      type="button"
                      aria-label="Listeden çıkar"
                      tabIndex={-1}
                      title="Listeden çıkar"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onRemoveTrack) {
                          onRemoveTrack(track);
                        } else if (selectedPlaylistId) {
                          void removeTrackFromPlaylist(selectedPlaylistId, track);
                        }
                      }}
                      className="cl-act cl-act--danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {(vRow.index + 1) % 5 === 0 && (
                  <InkRule variant="zigzag" seed={`${track.id}-${vRow.index}`} height={8} className="cl-wave" />
                )}

                {showDuration && (
                  <span
                    role="gridcell"
                    className={`cl-sub cl-dur text-right text-xs ${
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
          ref={menuRef}
          role="menu"
          onKeyDown={onMenuKeyDown}
          onBlur={(e) => {
            const next = e.relatedTarget as Node | null;
            if (next && e.currentTarget.contains(next)) return;
            closeCtxMenu(false);
          }}
          style={{ left: Math.min(ctxMenu.x, window.innerWidth - 190), top: Math.min(ctxMenu.y, window.innerHeight - 130) }}
          onClick={(e) => e.stopPropagation()}
          className="deck-panel cl-pop cl-menu tono-panel-pop fixed z-50 w-44 space-y-0.5 p-1.5 text-xs"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void playTrack(ctxMenu.track, playbackTracks ?? tracks, contextUri);
              closeCtxMenu(true);
            }}
            className="cl-menu-item flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Oynat</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void addToQueue(ctxMenu.track);
              closeCtxMenu(true);
            }}
            className="cl-menu-item flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
          >
            <ListPlus className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Sıraya ekle</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void toggleLike(ctxMenu.track);
              closeCtxMenu(true);
            }}
            className="cl-menu-item flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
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
                onMoveTrack(ctxMenu.track.id, tracks[ctxMenu.index - 1].id);
                closeCtxMenu(true);
              }}
              className="cl-menu-item flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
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
                onMoveTrack(ctxMenu.track.id, tracks[ctxMenu.index + 1].id);
                closeCtxMenu(true);
              }}
              className="cl-menu-item flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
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
