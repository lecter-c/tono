import { useEffect, useMemo, useState, type WheelEvent } from 'react';
import { ChevronLeft, ChevronRight, Layers, Pin, Rows3, Search, X } from 'lucide-react';
import { playWheelTick } from '../../lib/tactileSound';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import type { CarouselAnimation } from '../../types/theme';

function runSpatialTransition(action: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => void;
  };
  if (typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(action);
  } else {
    action();
  }
}

interface CardStyle {
  transform: string;
  width: number;
  height: number;
  opacity: number;
  zIndex: number;
  visible: boolean;
}

function getCircularOffset(index: number, focusedIndex: number, count: number): number {
  let diff = index - focusedIndex;
  const half = count / 2;
  if (diff > half) diff -= count;
  if (diff < -half) diff += count;
  return diff;
}

function getCardStyle(offset: number, mode: CarouselAnimation): CardStyle {
  const abs = Math.abs(offset);
  const sign = Math.sign(offset);

  if (abs > 4) {
    return {
      transform: `translate3d(${sign * 560}px, -28px, -160px) scale(0.4)`,
      width: 64,
      height: 52,
      opacity: 0,
      zIndex: 1,
      visible: false,
    };
  }

  if (mode === 'coverflow') {
    const x = abs === 0 ? 0 : sign * (126 + (abs - 1) * 92);
    const z = abs === 0 ? 52 : -24 - (abs - 1) * 34;
    const rotY = abs === 0 ? 0 : -sign * (46 + (abs - 1) * 5);
    const y = abs === 0 ? 4 : -4 - abs * 3;
    return {
      transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${rotY}deg)`,
      width: abs === 0 ? 156 : Math.max(76, 126 - abs * 13),
      height: abs === 0 ? 104 : Math.max(58, 92 - abs * 9),
      opacity: Math.max(0.28, 1 - abs * 0.18),
      zIndex: 50 - abs * 10,
      visible: true,
    };
  }

  if (mode === 'orbit') {
    const angle = offset * 0.36; // radians along a 3D cylindrical ring
    const radiusX = 430;
    const radiusZ = 150;
    const x = Math.sin(angle) * radiusX;
    const z = (Math.cos(angle) - 1) * radiusZ + (abs === 0 ? 46 : 0);
    const y = -Math.abs(Math.sin(angle)) * 22 + (abs === 0 ? 6 : 0);
    const rotY = -angle * (180 / Math.PI) * 1.15;
    return {
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg)`,
      width: abs === 0 ? 154 : Math.max(70, 126 - abs * 14),
      height: abs === 0 ? 104 : Math.max(54, 90 - abs * 9),
      opacity: Math.max(0.24, 1 - abs * 0.19),
      zIndex: 50 - abs * 10,
      visible: true,
    };
  }

  if (mode === 'flip') {
    const x =
      abs === 0 ? 0 : sign * (abs === 1 ? 162 : abs === 2 ? 292 : abs === 3 ? 396 : 478);
    const y = abs === 0 ? 4 : -abs * 6;
    const z = abs === 0 ? 48 : -abs * 36;
    const rotX = abs === 0 ? 0 : 18 + abs * 4;
    const rotY = -sign * abs * 16;
    return {
      transform: `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
      width: abs === 0 ? 156 : Math.max(66, 128 - abs * 16),
      height: abs === 0 ? 104 : Math.max(52, 92 - abs * 10),
      opacity: Math.max(0.26, 1 - abs * 0.19),
      zIndex: 50 - abs * 10,
      visible: true,
    };
  }

  if (mode === 'fan') {
    // Dramatic V-drop hanging curve from user's sketch combined with 3D fan tilt
    const x =
      abs === 0 ? 0 : sign * (abs === 1 ? 158 : abs === 2 ? 290 : abs === 3 ? 398 : 482);
    const y = abs === 0 ? 18 : abs === 1 ? -4 : abs === 2 ? -24 : abs === 3 ? -42 : -58;
    const z = abs === 0 ? 50 : -abs * 28;
    const rotZ = sign * abs * 5.5;
    const rotY = -sign * abs * 10;
    return {
      transform: `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rotZ}deg) rotateY(${rotY}deg)`,
      width: abs === 0 ? 154 : Math.max(66, 128 - abs * 15),
      height: abs === 0 ? 110 : Math.max(54, 94 - abs * 9),
      opacity: Math.max(0.28, 1 - abs * 0.17),
      zIndex: 50 - abs * 10,
      visible: true,
    };
  }

  // Default: 'cascade' — exact downward-arching 3D cascade from user's sketch
  const x =
    abs === 0 ? 0 : sign * (abs === 1 ? 162 : abs === 2 ? 294 : abs === 3 ? 398 : 480);
  const y = abs === 0 ? 8 : abs === 1 ? -2 : abs === 2 ? -11 : abs === 3 ? -19 : -25;
  const z = abs === 0 ? 44 : abs === 1 ? 6 : abs === 2 ? -34 : abs === 3 ? -72 : -108;
  const rotY = -sign * (abs === 1 ? 14 : abs === 2 ? 24 : abs === 3 ? 34 : 42);
  return {
    transform: `translate3d(${x}px, ${y}px, ${z}px) rotateY(${rotY}deg)`,
    width: abs === 0 ? 156 : abs === 1 ? 128 : abs === 2 ? 102 : abs === 3 ? 80 : 62,
    height: abs === 0 ? 104 : abs === 1 ? 90 : abs === 2 ? 74 : abs === 3 ? 60 : 48,
    opacity: abs === 0 ? 1 : abs === 1 ? 0.88 : abs === 2 ? 0.68 : abs === 3 ? 0.46 : 0.28,
    zIndex: 50 - abs * 10,
    visible: true,
  };
}

export function SpatialPlaylistBar() {
  const playlists = usePlayerStore((s) => s.playlists);
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playingContextUri = usePlayerStore((s) => s.playback.contextUri);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);
  const carouselAnimation = useThemeStore((s) => s.theme.layout.carouselAnimation);

  const playlistBarMode = useUiPreferencesStore((s) => s.playlistBarMode);
  const setPlaylistBarMode = useUiPreferencesStore((s) => s.setPlaylistBarMode);
  const pinnedPlaylistIds = useUiPreferencesStore((s) => s.pinnedPlaylistIds);
  const togglePinPlaylist = useUiPreferencesStore((s) => s.togglePinPlaylist);

  const [focusedIndex, setFocusedIndex] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [shortViewport, setShortViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight < 680 : false
  );

  useEffect(() => {
    const onResize = () => setShortViewport(window.innerHeight < 680);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const orderedPlaylists = useMemo(() => {
    const pinnedSet = new Set(pinnedPlaylistIds);
    const q = filterQuery.trim().toLocaleLowerCase('tr');
    const base = q
      ? playlists.filter((p) => p.name.toLocaleLowerCase('tr').includes(q))
      : playlists;
    const pinned = base.filter((p) => pinnedSet.has(p.id));
    const rest = base.filter((p) => !pinnedSet.has(p.id));
    return [...pinned, ...rest];
  }, [playlists, pinnedPlaylistIds, filterQuery]);

  const count = orderedPlaylists.length;
  const isCompactShelf = shortViewport || playlistBarMode === 'compact';

  useEffect(() => {
    if (count === 0) {
      setFocusedIndex(0);
      return;
    }
    setFocusedIndex((prev) => ((prev % count) + count) % count);
  }, [count]);

  const stepFocus = (delta: number) => {
    if (count === 0) return;
    const { tactileSound, tactileVolume } = useThemeStore.getState().theme.controls3D;
    if (tactileSound) playWheelTick(tactileVolume);
    setFocusedIndex((prev) => ((prev + delta) % count + count) % count);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (count <= 1 || isCompactShelf) return;
    const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(dominant) < 2) return;
    e.preventDefault();
    stepFocus(dominant > 0 ? 1 : -1);
  };

  const openPlaylist = (playlistId: string, targetIdx: number) => {
    setFocusedIndex(targetIdx);
    runSpatialTransition(() => {
      void selectPlaylist(playlistId);
    });
  };

  if (playlists.length === 0) return null;

  const focusedPlaylist = orderedPlaylists[focusedIndex] ?? orderedPlaylists[0] ?? playlists[0];
  const pinnedSet = new Set(pinnedPlaylistIds);

  return (
    <section
      data-testid="spatial-playlist-carousel"
      data-focused-id={focusedPlaylist.id}
      data-animation={carouselAnimation}
      data-bar-mode={isCompactShelf ? 'compact' : 'showcase'}
      aria-label="3D Çalma Listesi Çarkı"
      onWheel={handleWheel}
      className={`relative z-20 mx-auto flex w-full max-w-5xl shrink-0 flex-col items-center justify-center select-none ${
        isCompactShelf ? 'py-1' : 'h-[172px] overflow-hidden py-3'
      }`}
      style={isCompactShelf ? undefined : { perspective: '1150px' }}
    >
      <div className="mb-1 flex w-full items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-1">
          {playlists.length > 4 && (
            filterOpen ? (
              <div className="flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-2 py-0.5">
                <Search className="h-3 w-3 text-[var(--color-muted)]" />
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Liste bul..."
                  aria-label="Çalma listesi ara"
                  className="w-28 bg-transparent text-[11px] text-[var(--color-text)] outline-none"
                />
                <button
                  type="button"
                  aria-label="Liste aramasını kapat"
                  onClick={() => {
                    setFilterQuery('');
                    setFilterOpen(false);
                  }}
                  className="text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                aria-label="Çalma listesi bul"
                title="Çalma listesi bul"
                onClick={() => setFilterOpen(true)}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-border)]/70 bg-[var(--color-surface)]/70 text-[var(--color-muted)] hover:text-[var(--color-text)]"
              >
                <Search className="h-3 w-3" />
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-1">
          {!isCompactShelf && count > 1 && (
            <>
              <button
                type="button"
                aria-label="Önceki çalma listesi"
                title="Önceki liste"
                onClick={() => stepFocus(-1)}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-border)]/70 bg-[var(--color-surface)]/70 text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Sonraki çalma listesi"
                title="Sonraki liste"
                onClick={() => stepFocus(1)}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-border)]/70 bg-[var(--color-surface)]/70 text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={playlistBarMode === 'compact' ? 'Vitrin çarkına geç' : 'Kompakt rafa geç'}
            title={playlistBarMode === 'compact' ? '3D Vitrin Çarkı' : 'Kompakt Raf'}
            onClick={() =>
              setPlaylistBarMode(playlistBarMode === 'compact' ? 'showcase' : 'compact')
            }
            className="flex h-6 items-center gap-1 rounded-full border border-[var(--color-border)]/70 bg-[var(--color-surface)]/70 px-2 text-[10px] text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
          >
            {playlistBarMode === 'compact' ? <Layers className="h-3 w-3" /> : <Rows3 className="h-3 w-3" />}
            <span className="hidden sm:inline">{playlistBarMode === 'compact' ? 'Vitrin' : 'Raf'}</span>
          </button>
        </div>
      </div>

      {isCompactShelf ? (
        <div className="flex w-full items-center gap-1.5 overflow-x-auto px-2 pb-1">
          {orderedPlaylists.map((pl, itemIdx) => {
            const isOpened = activeView === 'playlist' && selectedPlaylistId === pl.id;
            const isPlayingThis = Boolean(playingContextUri && playingContextUri === pl.uri);
            const isPinned = pinnedSet.has(pl.id);
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => openPlaylist(pl.id, itemIdx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  togglePinPlaylist(pl.id);
                }}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors ${
                  isOpened
                    ? 'deck-glow-border bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]/75 text-[var(--color-text)] hover:border-[var(--color-accent)]/60'
                }`}
              >
                {isPlayingThis && <span className={`h-1.5 w-1.5 rounded-full bg-[var(--color-accent)] ${isPlaying ? 'animate-pulse' : ''}`} />}
                {isPinned && <Pin className="h-3 w-3 text-[var(--color-accent)]" />}
                <span className="max-w-[140px] truncate">{pl.name}</span>
                <span className="tabular-nums text-[10px] text-[var(--color-muted)]">{pl.trackCount}</span>
              </button>
            );
          })}
        </div>
      ) : (
      <div
        className="relative flex h-full w-full items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Floating floor light reflection beneath the 3D carousel */}
        <div
          aria-hidden="true"
          className="carousel-floor-reflection pointer-events-none absolute bottom-0 left-1/2 h-8 w-[340px] -translate-x-1/2 rounded-full"
        />
        {orderedPlaylists.map((pl, itemIdx) => {
          const offset = getCircularOffset(itemIdx, focusedIndex, count);
          const s = getCardStyle(offset, carouselAnimation);
          const isCenter = offset === 0;
          const isOpened = activeView === 'playlist' && selectedPlaylistId === pl.id;
          const isPlayingThis = Boolean(playingContextUri && playingContextUri === pl.uri);
          const isPinned = pinnedSet.has(pl.id);
          const isLast = itemIdx === count - 1;

          return (
            <button
              key={pl.id}
              type="button"
              data-testid={isCenter ? 'carousel-card-center' : `carousel-card-${pl.id}`}
              aria-label={pl.name}
              aria-hidden={!s.visible}
              tabIndex={s.visible ? 0 : -1}
              title={`${pl.name} (${pl.trackCount} parça) · Tekerlek veya oklarla çevir, sağ tıkla sabitle`}
              onClick={() => openPlaylist(pl.id, itemIdx)}
              onContextMenu={(e) => {
                e.preventDefault();
                togglePinPlaylist(pl.id);
              }}
              style={{
                position: 'absolute',
                width: `${s.width}px`,
                height: `${s.height}px`,
                opacity: s.opacity,
                zIndex: s.zIndex,
                pointerEvents: s.visible ? 'auto' : 'none',
                transform: s.transform,
                transition: s.visible
                  ? 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1), height 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease, border-color 220ms ease, box-shadow 260ms ease'
                  : 'opacity 180ms ease',
              }}
              className={`deck-panel group flex cursor-pointer flex-col justify-between overflow-hidden p-2.5 text-left will-change-transform ${
                animatedBorder && isCenter ? 'deck-panel-animated' : ''
              } ${
                isCenter
                  ? 'carousel-beam-card deck-glow-border text-[var(--color-text)]'
                  : isOpened
                    ? 'border-[var(--color-accent)] text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 text-[9px] font-semibold tracking-wider ${
                    isCenter
                      ? 'bg-[var(--color-accent)] text-black'
                      : 'bg-[var(--color-surface-elevated)] text-[var(--color-muted)]'
                  }`}
                >
                  {isLast && offset === -1 ? 'SON' : String(itemIdx + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1">
                  {isPinned && <Pin className="h-2.5 w-2.5 text-[var(--color-accent)]" />}
                  {isPlayingThis && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full bg-[var(--color-accent)] ${
                        isPlaying ? 'animate-pulse' : ''
                      }`}
                    />
                  )}
                  {Math.abs(offset) <= 1 && (
                    <span className="tabular-nums text-[10px] text-[var(--color-muted)]">
                      {pl.trackCount}
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div
                  className={`truncate leading-tight ${
                    isCenter
                      ? 'deck-glow-text text-xs font-semibold text-[var(--color-text)]'
                      : Math.abs(offset) === 1
                        ? 'text-[11px] font-medium'
                        : 'text-[10px]'
                  }`}
                >
                  {pl.name}
                </div>
                {isCenter && (
                  <div className="mt-1 text-[9px] uppercase tracking-[0.14em] text-[var(--color-accent)] opacity-85">
                    {isPlayingThis ? 'Çalıyor' : isOpened ? 'Aktif Liste' : 'Açmak için tıkla'}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      )}
    </section>
  );
}
