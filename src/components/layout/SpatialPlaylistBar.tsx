import { useEffect, useState, type WheelEvent } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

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

const SLOTS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

interface SlotTransform {
  x: number;
  y: number;
  z: number;
  rotateY: number;
  width: number;
  height: number;
  opacity: number;
  zIndex: number;
}

function getSlotTransform(offset: number): SlotTransform {
  const abs = Math.abs(offset);
  const sign = Math.sign(offset);

  switch (abs) {
    case 0:
      return { x: 0, y: 12, z: 64, rotateY: 0, width: 152, height: 108, opacity: 1, zIndex: 50 };
    case 1:
      return {
        x: sign * 144,
        y: 2,
        z: 16,
        rotateY: -sign * 16,
        width: 122,
        height: 92,
        opacity: 0.9,
        zIndex: 40,
      };
    case 2:
      return {
        x: sign * 260,
        y: -7,
        z: -32,
        rotateY: -sign * 28,
        width: 98,
        height: 76,
        opacity: 0.72,
        zIndex: 30,
      };
    case 3:
      return {
        x: sign * 354,
        y: -15,
        z: -76,
        rotateY: -sign * 38,
        width: 78,
        height: 62,
        opacity: 0.5,
        zIndex: 20,
      };
    default:
      return {
        x: sign * 428,
        y: -22,
        z: -116,
        rotateY: -sign * 46,
        width: 60,
        height: 48,
        opacity: 0.3,
        zIndex: 10,
      };
  }
}

export function SpatialPlaylistBar() {
  const playlists = usePlayerStore((s) => s.playlists);
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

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
      aria-label="3D Çalma Listesi Çarkı"
      onWheel={handleWheel}
      className="relative z-20 mx-auto flex h-[136px] w-full max-w-5xl shrink-0 items-center justify-center overflow-hidden select-none"
      style={{ perspective: '1100px' }}
    >
      <div
        className="relative flex h-full w-full items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {SLOTS.map((offset) => {
          const itemIdx = ((focusedIndex + offset) % count + count) % count;
          const pl = playlists[itemIdx];
          const t = getSlotTransform(offset);
          const isCenter = offset === 0;
          const isOpened = activeView === 'playlist' && selectedPlaylistId === pl.id;
          const isLast = itemIdx === count - 1;

          return (
            <button
              key={`slot-${offset}`}
              type="button"
              data-testid={isCenter ? 'carousel-card-center' : `carousel-card-${offset}`}
              aria-label={pl.name}
              title={`${pl.name} (${pl.trackCount} parça) · Tekerlek ile çevir, tıkla aç`}
              onClick={() => openPlaylist(pl.id, itemIdx)}
              style={{
                position: 'absolute',
                width: `${t.width}px`,
                height: `${t.height}px`,
                opacity: t.opacity,
                zIndex: t.zIndex,
                transform: `translate3d(${t.x}px, ${t.y}px, ${t.z}px) rotateY(${t.rotateY}deg)`,
                transition:
                  'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, border-color 220ms ease, box-shadow 240ms ease',
              }}
              className={`deck-panel group flex cursor-pointer flex-col justify-between overflow-hidden p-2.5 text-left will-change-transform ${
                animatedBorder && isCenter ? 'deck-panel-animated' : ''
              } ${
                isCenter
                  ? 'deck-glow-border text-[var(--color-text)]'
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
