import { useEffect, useMemo, useRef, useState } from 'react';
import { GripHorizontal, Search, X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { TrackList } from './TrackList';

interface LibraryViewProps {
  onStartDragList?: () => void;
}

export function LibraryView({ onStartDragList }: LibraryViewProps = {}) {
  const activeView = usePlayerStore((s) => s.activeView);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const playlists = usePlayerStore((s) => s.playlists);
  const likedTracks = usePlayerStore((s) => s.likedTracks);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const activePlaylistTracks = usePlayerStore((s) => s.activePlaylistTracks);
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const searchResults = usePlayerStore((s) => s.searchResults);
  const isSearching = usePlayerStore((s) => s.isSearching);
  const isLoadingLibrary = usePlayerStore((s) => s.isLoadingLibrary);
  const setSearchQuery = usePlayerStore((s) => s.setSearchQuery);

  const [localFilter, setLocalFilter] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const showFilterBar = useThemeStore((s) => s.theme.layout.showFilterBar);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  useEffect(() => {
    setLocalFilter('');
    if (activeView === 'search') {
      searchInputRef.current?.focus();
    }
  }, [activeView, selectedPlaylistId]);

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const displayedTracks = useMemo(() => {
    if (activeView === 'search') return searchResults;
    const base = activeView === 'liked' ? likedTracks : activePlaylistTracks;
    const f = localFilter.trim().toLocaleLowerCase('tr');
    if (!f) return base;
    return base.filter(
      (t) =>
        t.name.toLocaleLowerCase('tr').includes(f) ||
        t.artist.toLocaleLowerCase('tr').includes(f)
    );
  }, [activeView, searchResults, likedTracks, activePlaylistTracks, localFilter]);

  const viewTransitionKey = `${activeView}-${activeView === 'playlist' ? (selectedPlaylistId ?? 'none') : 'view'}`;

  if (activeView === 'search') {
    return (
      <main
        key={viewTransitionKey}
        className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
          animatedBorder ? 'deck-panel-animated' : ''
        }`}
      >
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-5 py-3.5">
          {onStartDragList && (
            <button
              type="button"
              aria-label="Listeyi sürükle ve yerleştir"
              title="Listeyi sürükleyip Sol / Sağ / Üst / Alt konuma yerleştir"
              onPointerDown={(e) => {
                e.preventDefault();
                onStartDragList();
              }}
              className="cursor-grab rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-accent)] active:cursor-grabbing"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>
          )}
          <div className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-muted)]" />
            <input
              ref={searchInputRef}
              id="deck-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Parça veya sanatçı ara..."
              className="uiverse-input w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-9 pl-9 text-sm text-[var(--color-text)] placeholder-[var(--color-muted)] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {isSearching && (
            <span className="text-xs text-[var(--color-muted)]">Aranıyor...</span>
          )}
        </div>

        <TrackList
          tracks={displayedTracks}
          contextUri={null}
          emptyText={
            searchQuery.trim()
              ? isSearching
                ? 'Aranıyor...'
                : 'Eşleşen parça bulunamadı.'
              : 'Aramak istediğin parça veya sanatçının adını yaz.'
          }
        />
      </main>
    );
  }

  const title = activeView === 'liked' ? 'Beğendiklerim' : (selectedPlaylist?.name ?? 'Çalma Listesi');
  const count = activeView === 'liked' ? likedTotal : (selectedPlaylist?.trackCount ?? displayedTracks.length);
  const contextUri = activeView === 'liked' ? null : (selectedPlaylist?.uri ?? null);

  return (
    <main
      key={viewTransitionKey}
      className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3.5">
        <div className="flex items-center gap-3">
          {onStartDragList && (
            <button
              type="button"
              aria-label="Listeyi sürükle ve yerleştir"
              title="Listeyi sürükleyip Sol / Sağ / Üst / Alt konuma yerleştir"
              onPointerDown={(e) => {
                e.preventDefault();
                onStartDragList();
              }}
              className="cursor-grab rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-accent)] active:cursor-grabbing"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>
          )}
          <div className="flex items-baseline gap-3">
            <h1
              className="deck-glow-text text-xl tracking-tight text-[var(--color-text)]"
              style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
            >
              {title}
            </h1>
            <span className="tabular-nums text-xs text-[var(--color-muted)]">{count} parça</span>
          </div>
        </div>

        {showFilterBar && (
          <input
            type="text"
            value={localFilter}
            onChange={(e) => setLocalFilter(e.target.value)}
            placeholder="Liste içinde filtrele..."
            className="uiverse-input w-56 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs text-[var(--color-text)] placeholder-[var(--color-muted)] outline-none"
          />
        )}
      </div>

      {isLoadingLibrary ? (
        <div className="flex flex-1 items-center justify-center text-sm text-[var(--color-muted)]">
          Yükleniyor...
        </div>
      ) : (
        <TrackList
          tracks={displayedTracks}
          contextUri={contextUri}
          emptyText="Bu listede parça bulunmuyor."
        />
      )}
    </main>
  );
}
