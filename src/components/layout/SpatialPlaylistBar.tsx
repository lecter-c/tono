import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ListMusic } from 'lucide-react';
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

export function SpatialPlaylistBar() {
  const playlists = usePlayerStore((s) => s.playlists);
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const [expanded, setExpanded] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activePlaylist =
    activeView === 'playlist'
      ? playlists.find((p) => p.id === selectedPlaylistId) ?? null
      : null;

  const hoveredPlaylist = hoveredId ? playlists.find((p) => p.id === hoveredId) ?? null : null;

  const openShelf = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setExpanded(true);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setExpanded(false);
      setHoveredId(null);
    }, 150);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
        setHoveredId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleSelect = (playlistId: string) => {
    setExpanded(false);
    setHoveredId(null);
    runSpatialTransition(() => {
      void selectPlaylist(playlistId);
    });
  };

  return (
    <div
      data-testid="spatial-playlist-dock"
      data-expanded={expanded ? 'true' : 'false'}
      onMouseEnter={openShelf}
      onMouseLeave={scheduleClose}
      className="relative z-30 mx-auto w-full max-w-5xl shrink-0"
    >
      {/* Compact Spatial Top Capsule Rail — touch with mouse to slide down */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label="Çalma Listelerini Aç"
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className={`deck-panel flex h-10 cursor-pointer items-center justify-between gap-4 px-4 transition-all duration-300 ${
          animatedBorder ? 'deck-panel-animated' : ''
        } ${expanded ? 'deck-glow-border translate-y-0.5' : ''}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <ListMusic className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-muted)]">
            Çalma Listeleri
          </span>
          <span className="tabular-nums rounded-full bg-[var(--color-surface-elevated)] px-2 py-0.5 text-[10px] text-[var(--color-accent)]">
            {playlists.length}
          </span>
          {(hoveredPlaylist || activePlaylist) && (
            <>
              <span className="h-3 w-px bg-[var(--color-border)]" />
              <span className="deck-glow-text truncate text-xs font-medium text-[var(--color-text)]">
                {(hoveredPlaylist ?? activePlaylist)?.name}
              </span>
            </>
          )}
        </div>

        {/* Spatial node indicators representing playlists at top edge */}
        <div className="flex items-center gap-1.5 overflow-hidden">
          {playlists.slice(0, 14).map((pl) => {
            const isActive = activeView === 'playlist' && selectedPlaylistId === pl.id;
            const isHovered = hoveredId === pl.id;
            return (
              <span
                key={pl.id}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isActive || isHovered
                    ? 'deck-glow-box w-5 bg-[var(--color-accent)]'
                    : 'w-2 bg-[var(--color-border)]'
                }`}
              />
            );
          })}
          <ChevronDown
            className={`ml-1.5 h-3.5 w-3.5 text-[var(--color-muted)] transition-transform duration-300 ${
              expanded ? 'rotate-180 text-[var(--color-accent)]' : ''
            }`}
          />
        </div>
      </div>

      {/* Hover-Activated Spatial Slide-Down Glass Tray */}
      <div
        data-open={expanded ? 'true' : 'false'}
        className="spatial-shelf-tray absolute top-full right-0 left-0 pt-2"
      >
        <div
          className={`deck-panel deck-glow-border max-h-[42vh] overflow-y-auto p-3 ${
            animatedBorder ? 'deck-panel-animated' : ''
          }`}
        >
          {playlists.length === 0 ? (
            <p className="py-3 text-center text-xs text-[var(--color-muted)]">
              Çalma listesi bulunamadı.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {playlists.map((pl, idx) => {
                const isSelected = activeView === 'playlist' && selectedPlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(pl.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(pl.id);
                    }}
                    style={{
                      transitionDelay: expanded ? `${Math.min(idx * 18, 180)}ms` : '0ms',
                    }}
                    className={`spatial-playlist-chip uiverse-btn group flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs ${
                      isSelected
                        ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                        : 'border-[var(--color-border)] bg-[var(--color-bg)]/70 text-[var(--color-text)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'
                    }`}
                  >
                    <span className="tabular-nums text-[10px] text-[var(--color-muted)] group-hover:text-[var(--color-accent)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="max-w-[200px] truncate font-medium">{pl.name}</span>
                    <span className="tabular-nums rounded-full bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
                      {pl.trackCount}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
