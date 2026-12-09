import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import * as Select from '@radix-ui/react-select';
import { ArrowDownUp, Check, ChevronDown, Crosshair, GripHorizontal, ListPlus, Search, X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type LibrarySortBy } from '../../store/uiPreferencesStore';
import '../../styles/comic-library.css';
import { CoverImage, InkRule, Sticker } from '../comic';
import { useResolvedCover } from '../covers/useResolvedCover';
import { coverKeyFor } from '../../store/playlistCoverStore';
import { LocalCatalogView } from './LocalCatalogView';
import { PlaylistActionsMenu } from './PlaylistActionsMenu';
import { TrackList } from './TrackList';

const trCollator = new Intl.Collator('tr', { sensitivity: 'base' });

/** Liste başlığındaki kapak: kayıtlı tercih > liste görseli > çizgi roman kapak. */
function HeadCover({ coverKey, name, imageUrl }: { coverKey: string; name: string; imageUrl?: string | null }) {
  const src = useResolvedCover(coverKey, { imageUrl });
  return (
    <span className="cl-head__cover" data-testid="library-head-cover" aria-hidden="true">
      <CoverImage src={src} title={name} seed={coverKey} alt="" />
    </span>
  );
}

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
  const localTracks = usePlayerStore((s) => s.localTracks);
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const searchResults = usePlayerStore((s) => s.searchResults);
  const isSearching = usePlayerStore((s) => s.isSearching);
  const isLoadingLibrary = usePlayerStore((s) => s.isLoadingLibrary);
  const setSearchQuery = usePlayerStore((s) => s.setSearchQuery);
  const addTracksToQueueBatch = usePlayerStore((s) => s.addTracksToQueueBatch);
  const addTracksToPlaylist = usePlayerStore((s) => s.addTracksToPlaylist);

  const [localFilter, setLocalFilter] = useState('');
  const sortBy = useUiPreferencesStore((s) => s.librarySortBy);
  const sortDir = useUiPreferencesStore((s) => s.librarySortDir);
  const setLibrarySort = useUiPreferencesStore((s) => s.setLibrarySort);
  const deferredFilter = useDeferredValue(localFilter);
  const [scrollSignal, setScrollSignal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const searchInputRef = useRef<HTMLInputElement>(null);
  const showFilterBar = useThemeStore((s) => s.theme.layout.showFilterBar);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);
  const currentTrackId = usePlayerStore((s) => s.playback.currentTrack?.id ?? null);

  useEffect(() => {
    setLocalFilter('');
    setSelectedIds(new Set());
    if (activeView === 'search') {
      searchInputRef.current?.focus();
    }
  }, [activeView, selectedPlaylistId]);

  const hasSelection = selectedIds.size > 0;
  useEffect(() => {
    if (!hasSelection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) {
        return;
      }
      setSelectedIds(new Set());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSelection]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) ?? null;

  const baseTracks = useMemo(() => {
    if (activeView === 'search') return searchResults;
    return activeView === 'liked'
      ? likedTracks
      : activeView === 'local'
        ? localTracks
        : activePlaylistTracks;
  }, [activeView, searchResults, likedTracks, localTracks, activePlaylistTracks]);

  const effectiveSortBy = activeView === 'liked' || activeView === 'playlist' ? sortBy : 'default';

  const displayedTracks = useMemo(() => {
    const f = deferredFilter.trim().toLocaleLowerCase('tr');
    const filtered = f
      ? baseTracks.filter(
          (t) =>
            t.name.toLocaleLowerCase('tr').includes(f) ||
            t.artist.toLocaleLowerCase('tr').includes(f)
        )
      : baseTracks;
    if (effectiveSortBy === 'default') return filtered;
    const sorted = [...filtered].sort((a, b) => {
      if (effectiveSortBy === 'duration') return a.durationMs - b.durationMs;
      if (effectiveSortBy === 'artist') return trCollator.compare(a.artist, b.artist);
      return trCollator.compare(a.name, b.name);
    });
    return sortDir === 'desc' ? sorted.reverse() : sorted;
  }, [baseTracks, deferredFilter, effectiveSortBy, sortDir]);

  const currentTrackInBase = useMemo(
    () => Boolean(currentTrackId && baseTracks.some((t) => t.id === currentTrackId)),
    [currentTrackId, baseTracks]
  );
  const currentTrackVisible = useMemo(
    () => Boolean(currentTrackId && displayedTracks.some((t) => t.id === currentTrackId)),
    [currentTrackId, displayedTracks]
  );
  const selectedTrackObjects = useMemo(
    () => (selectedIds.size === 0 ? [] : displayedTracks.filter((t) => selectedIds.has(t.id))),
    [displayedTracks, selectedIds]
  );

  const handleJumpToPlaying = () => {
    if (!currentTrackVisible && localFilter.trim()) {
      setLocalFilter('');
    }
    setScrollSignal((n) => n + 1);
  };

  const viewTransitionKey = `${activeView}-${activeView === 'playlist' ? (selectedPlaylistId ?? 'none') : 'view'}`;

  if (activeView === 'search') {
    return (
      <main
        key={viewTransitionKey}
        className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
          animatedBorder ? 'deck-panel-animated' : ''
        }`}
      >
        <div className="cl-head cl-head--search flex items-center gap-3">
          {onStartDragList && (
            <button
              type="button"
              aria-label="Listeyi sürükle ve yerleştir"
              title="Listeyi sürükleyip Sol / Sağ / Üst / Alt konuma yerleştir"
              onPointerDown={(e) => {
                e.preventDefault();
                onStartDragList();
              }}
              className="cl-grip"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>
          )}
          <div className="relative flex flex-1 items-center">
            <Search className="cl-field-icon pointer-events-none absolute left-3 h-4 w-4" />
            <input
              ref={searchInputRef}
              id="deck-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Parça veya sanatçı ara..."
              className="uiverse-input cl-field cl-field--lg w-full py-2 pr-10 pl-9 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setSearchQuery('')}
                className="cl-clear absolute right-1.5"
              >
                <X className="h-4 w-4" strokeWidth={3} />
              </button>
            )}
          </div>
          {isSearching && (
            <span className="cl-sub text-xs">Aranıyor...</span>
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

  if (activeView === 'local') {
    return <LocalCatalogView onStartDragList={onStartDragList} />;
  }

  const title = activeView === 'liked' ? 'Beğendiklerim' : (selectedPlaylist?.name ?? 'Çalma Listesi');
  const count = activeView === 'liked' ? likedTotal : (selectedPlaylist?.trackCount ?? displayedTracks.length);
  const writablePlaylists = playlists.filter(
    (p) => p.isWritable && !p.id.startsWith('local-pl-') && p.id !== selectedPlaylistId
  );
  const reordered = effectiveSortBy !== 'default' || deferredFilter.trim() !== '';
  const contextUri =
    activeView === 'liked' || reordered ? null : (selectedPlaylist?.uri ?? null);

  return (
    <main
      key={viewTransitionKey}
      className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      <div className="cl-head">
        <div className="cl-head__top">
          {onStartDragList && (
            <button
              type="button"
              aria-label="Listeyi sürükle ve yerleştir"
              title="Listeyi sürükleyip Sol / Sağ / Üst / Alt konuma yerleştir"
              onPointerDown={(e) => {
                e.preventDefault();
                onStartDragList();
              }}
              className="cl-grip"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>
          )}
          <HeadCover
            coverKey={activeView === 'liked' ? 'liked' : coverKeyFor({ id: selectedPlaylist?.id ?? selectedPlaylistId ?? 'none', kind: 'spotify' })}
            name={title}
            imageUrl={activeView === 'liked' ? null : selectedPlaylist?.imageUrl}
          />
          <h1 className="cl-title comic-title">
            <span className="cl-title__band">{title}</span>
          </h1>
          <Sticker color="white" rotate={-3} comic className="cl-count tabular-nums">
            {localFilter.trim()
              ? `${displayedTracks.length} eşleşme / ${baseTracks.length} parça`
              : `${count} parça`}
          </Sticker>
          {activeView === 'playlist' && selectedPlaylist && (
            <PlaylistActionsMenu playlist={selectedPlaylist} />
          )}
        </div>
        <InkRule seed={title} height={10} className="cl-head__rule" />

        <div className="cl-toolbar" role="group" aria-label="Liste araçları">
          {currentTrackInBase && (
            <button
              type="button"
              onClick={handleJumpToPlaying}
              title={currentTrackVisible ? 'Çalan parçaya git' : 'Filtreyi temizle ve çalan parçaya git'}
              aria-label="Çalan parçaya git"
              className="cl-tool"
            >
              <Crosshair className="h-4 w-4" strokeWidth={3} />
              <span>Çalan Parça</span>
            </button>
          )}

          <Select.Root
            value={sortBy}
            onValueChange={(v) => setLibrarySort(v as LibrarySortBy)}
          >
            <Select.Trigger aria-label="Parçaları sırala" className="cl-tool">
              <ArrowDownUp className="h-4 w-4" strokeWidth={3} />
              <Select.Value />
              <Select.Icon>
                <ChevronDown className="h-4 w-4" strokeWidth={3} />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Content
                position="popper"
                sideOffset={8}
                align="end"
                className="deck-panel cl-pop cl-pop--tail tono-panel-pop z-50 min-w-[160px] overflow-hidden p-1.5 outline-none"
              >
                <Select.Viewport>
                  {[
                    { value: 'default', label: 'Varsayılan' },
                    { value: 'name', label: 'Parça Adı' },
                    { value: 'artist', label: 'Sanatçı' },
                    { value: 'duration', label: 'Süre' },
                  ].map((opt) => (
                    <Select.Item
                      key={opt.value}
                      value={opt.value}
                      className="cl-menu-item flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm outline-none select-none"
                    >
                      <Select.ItemText>{opt.label}</Select.ItemText>
                      <Select.ItemIndicator>
                        <Check className="h-4 w-4" strokeWidth={3.5} />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>

          {sortBy !== 'default' && (
            <button
              type="button"
              aria-label="Sıralama yönünü değiştir"
              title={sortDir === 'asc' ? 'Artan sıralama' : 'Azalan sıralama'}
              onClick={() => setLibrarySort(sortBy, sortDir === 'asc' ? 'desc' : 'asc')}
              className="cl-tool cl-tool--dir"
            >
              {sortBy === 'duration'
                ? sortDir === 'asc'
                  ? 'Kısa → Uzun'
                  : 'Uzun → Kısa'
                : sortDir === 'asc'
                  ? 'A → Z'
                  : 'Z → A'}
            </button>
          )}

          {showFilterBar && (
            <div className="cl-tool cl-tool--filter">
              <Search className="cl-field-icon h-4 w-4" strokeWidth={3} aria-hidden="true" />
              <input
                type="text"
                value={localFilter}
                onChange={(e) => setLocalFilter(e.target.value)}
                placeholder="Liste içinde filtrele..."
                aria-label="Liste içinde filtrele"
                className="cl-filter-input"
              />
              {localFilter && (
                <button
                  type="button"
                  aria-label="Filtreyi temizle"
                  onClick={() => setLocalFilter('')}
                  className="cl-clear"
                >
                  <X className="h-4 w-4" strokeWidth={3} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isLoadingLibrary ? (
        <div className="flex-1 space-y-2 p-4" aria-label="Parçalar yükleniyor">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="cl-skeleton h-10"
            />
          ))}
        </div>
      ) : (
        <>
        {hasSelection && (
          <div className="cl-selbar flex flex-wrap items-center gap-2 text-xs">
            <span className="cl-selbar__count">{selectedIds.size} parça seçili</span>
            {writablePlaylists.length > 0 && (
              <select
                defaultValue=""
                aria-label="Seçilenleri listeye ekle"
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  void addTracksToPlaylist(id, selectedTrackObjects);
                  setSelectedIds(new Set());
                  e.target.value = '';
                }}
                className="cl-field px-2 py-1 text-xs"
              >
                <option value="" disabled>Listeye ekle...</option>
                {writablePlaylists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
            <button type="button" onClick={() => void addTracksToQueueBatch(selectedTrackObjects)} className="cl-btn flex items-center gap-1">
              <ListPlus className="h-3.5 w-3.5" /><span>Sıraya ekle</span>
            </button>
            <button type="button" onClick={() => setSelectedIds(new Set())} className="cl-btn cl-btn--ghost ml-auto">Seçimi temizle</button>
          </div>
        )}
        <TrackList
          tracks={displayedTracks}
          playbackTracks={displayedTracks}
          contextUri={contextUri}
          scrollSignal={scrollSignal}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onSelectRange={(ids) => setSelectedIds((prev) => new Set([...prev, ...ids]))}
          emptyText={
            localFilter.trim()
              ? 'Filtreyle eşleşen parça bulunamadı.'
              : 'Bu listede parça bulunmuyor.'
          }
        />
        </>
      )}
    </main>
  );
}
