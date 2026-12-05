import { useEffect, useMemo, useRef, useState } from 'react';
import { FileAudio, FolderPlus, GripHorizontal, Search, Trash2, X } from 'lucide-react';
import {
  isDirectoryPickerSupported,
  saveDirectoryHandle,
  scanDirectoryAudioFiles,
} from '../../lib/localCatalogDb';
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
  const localTracks = usePlayerStore((s) => s.localTracks);
  const addLocalFiles = usePlayerStore((s) => s.addLocalFiles);
  const clearLocalTracks = usePlayerStore((s) => s.clearLocalTracks);
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const searchResults = usePlayerStore((s) => s.searchResults);
  const isSearching = usePlayerStore((s) => s.isSearching);
  const isLoadingLibrary = usePlayerStore((s) => s.isLoadingLibrary);
  const setSearchQuery = usePlayerStore((s) => s.setSearchQuery);

  const [localFilter, setLocalFilter] = useState('');
  const [smartCollection, setSmartCollection] = useState<'all' | 'long'>('all');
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
    const base =
      activeView === 'liked'
        ? likedTracks
        : activeView === 'local'
          ? localTracks
          : activePlaylistTracks;
    const f = localFilter.trim().toLocaleLowerCase('tr');
    if (!f) return base;
    return base.filter(
      (t) =>
        t.name.toLocaleLowerCase('tr').includes(f) ||
        t.artist.toLocaleLowerCase('tr').includes(f)
    );
  }, [activeView, searchResults, likedTracks, localTracks, activePlaylistTracks, localFilter]);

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

  if (activeView === 'local') {
    const localFiltered =
      smartCollection === 'long'
        ? displayedTracks.filter((t) => t.durationMs >= 300_000)
        : displayedTracks;

    const handleConnectFolder = async () => {
      if (!isDirectoryPickerSupported()) return;
      try {
        const picker = (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> })
          .showDirectoryPicker;
        const dirHandle = await picker();
        await saveDirectoryHandle(dirHandle);
        const { files } = await scanDirectoryAudioFiles(dirHandle);
        if (files.length > 0) await addLocalFiles(files);
      } catch {
        // User cancelled directory picker
      }
    };

    return (
      <main
        key={viewTransitionKey}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) void addLocalFiles(e.dataTransfer.files);
        }}
        className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
          animatedBorder ? 'deck-panel-animated' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FileAudio className="h-4 w-4 text-[var(--color-accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">Yerel Ses Dosyaları</h2>
              <p className="text-[11px] text-[var(--color-muted)]">
                Dosyalar yalnızca bu cihazda çalınır · Gerçek Web Audio FFT & 10 Bant EQ aktif
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setSmartCollection('all')}
                className={`rounded-md px-2 py-0.5 ${smartCollection === 'all' ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]' : 'text-[var(--color-muted)]'}`}
              >
                Tümü ({displayedTracks.length})
              </button>
              <button
                type="button"
                onClick={() => setSmartCollection('long')}
                className={`rounded-md px-2 py-0.5 ${smartCollection === 'long' ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]' : 'text-[var(--color-muted)]'}`}
              >
                5+ Dakika
              </button>
            </div>
            {isDirectoryPickerSupported() && (
              <button
                type="button"
                onClick={() => void handleConnectFolder()}
                className="uiverse-btn flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]"
              >
                <FolderPlus className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                <span>Klasör Bağla</span>
              </button>
            )}
            <label className="uiverse-btn cursor-pointer rounded-lg border border-[var(--color-accent)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent)]">
              <span>Dosya Seç</span>
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void addLocalFiles(e.target.files);
                }}
              />
            </label>
            {localTracks.length > 0 && (
              <button
                type="button"
                onClick={clearLocalTracks}
                className="rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:text-rose-400"
                title="Yerel listeyi temizle"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <TrackList
          tracks={localFiltered}
          contextUri={null}
          emptyText="MP3, WAV, FLAC veya OGG dosyalarını buraya sürükleyip bırak, 'Klasör Bağla' ya da 'Dosya Seç' butonuna tıkla."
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
