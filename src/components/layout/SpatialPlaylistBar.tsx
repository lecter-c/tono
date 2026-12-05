import { useEffect, useState, type WheelEvent } from 'react';
import { playWheelTick } from '../../lib/tactileSound';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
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
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);
  const carouselAnimation = useThemeStore((s) => s.theme.layout.carouselAnimation);

  const [focusedIndex, setFocusedIndex] = useState(0);

  const count = playlists.length;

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
    if (count <= 1) return;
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

  if (count === 0) return null;

  const focusedPlaylist = playlists[focusedIndex] ?? playlists[0];

  return (
    <section
      data-testid="spatial-playlist-carousel"
      data-focused-id={focusedPlaylist.id}
      data-animation={carouselAnimation}
      aria-label="3D Çalma Listesi Çarkı"
      onWheel={handleWheel}
      className="relative z-20 mx-auto flex h-[172px] w-full max-w-5xl shrink-0 items-center justify-center overflow-hidden py-3 select-none"
      style={{ perspective: '1150px' }}
    >
      <div
        className="relative flex h-full w-full items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Floating floor light reflection beneath the 3D carousel */}
        <div
          aria-hidden="true"
          className="carousel-floor-reflection pointer-events-none absolute bottom-0 left-1/2 h-8 w-[340px] -translate-x-1/2 rounded-full"
        />
        {playlists.map((pl, itemIdx) => {
          const offset = getCircularOffset(itemIdx, focusedIndex, count);
          const s = getCardStyle(offset, carouselAnimation);
          const isCenter = offset === 0;
          const isOpened = activeView === 'playlist' && selectedPlaylistId === pl.id;
          const isLast = itemIdx === count - 1;

          return (
            <button
              key={pl.id}
              type="button"
              data-testid={isCenter ? 'carousel-card-center' : `carousel-card-${pl.id}`}
              aria-label={pl.name}
              aria-hidden={!s.visible}
              tabIndex={s.visible ? 0 : -1}
              title={`${pl.name} (${pl.trackCount} parça) · Tekerlek ile çevir, tıkla aç`}
              onClick={() => openPlaylist(pl.id, itemIdx)}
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
                {Math.abs(offset) <= 1 && (
                  <span className="tabular-nums text-[10px] text-[var(--color-muted)]">
                    {pl.trackCount}
                  </span>
                )}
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
                    {isOpened ? 'Aktif Liste' : 'Açmak için tıkla'}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
