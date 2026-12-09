import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FileAudio, Folder, FolderPlus, GripHorizontal, ListPlus, Plus, Trash2, X } from 'lucide-react';
import { isDirectoryPickerSupported } from '../../lib/localCatalogDb';
import { hasNativeFiles, useShellInfo } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type LocalSortBy } from '../../store/uiPreferencesStore';
import type { Track } from '../../types/spotify';
import { LocalCatalogSidebar } from './LocalCatalogSidebar';
import { TrackList } from './TrackList';

const trCollator = new Intl.Collator('tr', { sensitivity: 'base' });

export function LocalCatalogView({ onStartDragList }: { onStartDragList?: () => void } = {}) {
  const localTracks = usePlayerStore((s) => s.localTracks);
  const localFolders = usePlayerStore((s) => s.localFolders);
  const localPlaylists = usePlayerStore((s) => s.localPlaylists);
  const localLikedIds = usePlayerStore((s) => s.localLikedIds);
  const localCatalogFilter = usePlayerStore((s) => s.localCatalogFilter);
  const selectedLocalPlaylistId = usePlayerStore((s) => s.selectedLocalPlaylistId);
  const selectedLocalFolderId = usePlayerStore((s) => s.selectedLocalFolderId);

  const addLocalFiles = usePlayerStore((s) => s.addLocalFiles);
  const clearLocalTracks = usePlayerStore((s) => s.clearLocalTracks);
  const connectLocalDirectory = usePlayerStore((s) => s.connectLocalDirectory);
  const connectNativeFolder = usePlayerStore((s) => s.connectNativeFolder);
  const scanState = usePlayerStore((s) => s.scanState);
  const scanning = scanState.active;
  const nativeFiles = hasNativeFiles(useShellInfo());
  const setLocalCatalogFilter = usePlayerStore((s) => s.setLocalCatalogFilter);
  const createLocalFolder = usePlayerStore((s) => s.createLocalFolder);
  const createLocalPlaylist = usePlayerStore((s) => s.createLocalPlaylist);
  const addTracksToLocalPlaylist = usePlayerStore((s) => s.addTracksToLocalPlaylist);
  const removeTracksFromLocalPlaylist = usePlayerStore((s) => s.removeTracksFromLocalPlaylist);
  const reorderLocalPlaylistTrack = usePlayerStore((s) => s.reorderLocalPlaylistTrack);
  const addTracksToQueueBatch = usePlayerStore((s) => s.addTracksToQueueBatch);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const [filterText, setFilterText] = useState('');
  const sortBy = useUiPreferencesStore((s) => s.localSortBy);
  const setSortBy = useUiPreferencesStore((s) => s.setLocalSortBy);
  const deferredFilter = useDeferredValue(filterText);
  const [smartLongOnly, setSmartLongOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [newItemMode, setNewItemMode] = useState<'folder' | 'playlist' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [confirmingClear, setConfirmingClear] = useState(false);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [localCatalogFilter, selectedLocalPlaylistId, selectedLocalFolderId]);

  const activeLocalPlaylist = localCatalogFilter === 'playlist' ? localPlaylists.find((p) => p.id === selectedLocalPlaylistId) ?? null : null;
  const activeLocalFolder = localCatalogFilter === 'folder' ? localFolders.find((f) => f.id === selectedLocalFolderId) ?? null : null;

  const baseTracks = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of localTracks) map.set(t.id, t);
    let list: Track[] = localTracks;
    if (localCatalogFilter === 'liked') {
      list = localTracks.filter((t) => localLikedIds.has(t.id));
    } else if (localCatalogFilter === 'playlist' && activeLocalPlaylist) {
      list = activeLocalPlaylist.trackIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
    } else if (localCatalogFilter === 'folder' && activeLocalFolder) {
      const folderIds = new Set<string>([activeLocalFolder.id]);
      let added = true;
      while (added) {
        added = false;
        for (const f of localFolders) {
          if (f.parentId && folderIds.has(f.parentId) && !folderIds.has(f.id)) {
            folderIds.add(f.id);
            added = true;
          }
        }
      }
      list = localTracks.filter((t) => t.folderId && folderIds.has(t.folderId));
    }
    return list;
  }, [localTracks, localLikedIds, localCatalogFilter, activeLocalPlaylist, activeLocalFolder, localFolders]);

  const displayedTracks = useMemo(() => {
    const q = deferredFilter.trim().toLocaleLowerCase('tr');
    let list = q ? baseTracks.filter((t) => t.name.toLocaleLowerCase('tr').includes(q) || t.artist.toLocaleLowerCase('tr').includes(q)) : baseTracks;
    if (smartLongOnly) list = list.filter((t) => t.durationMs >= 300_000);
    if (sortBy === 'name') return [...list].sort((a, b) => trCollator.compare(a.name, b.name));
    if (sortBy === 'duration') return [...list].sort((a, b) => a.durationMs - b.durationMs);
    return list;
  }, [baseTracks, deferredFilter, smartLongOnly, sortBy]);

  const handleConnectFolder = async () => {
    if (scanning) return;
    if (nativeFiles) {
      await connectNativeFolder();
      return;
    }
    if (!isDirectoryPickerSupported()) return;
    try {
      const picker = (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
      await connectLocalDirectory(await picker());
    } catch { /* cancelled */ }
  };

  const handleCreateItem = () => {
    const clean = newItemName.trim();
    if (!clean) return;
    if (newItemMode === 'folder') {
      const c = createLocalFolder(clean, activeLocalFolder?.id ?? null);
      if (c) setLocalCatalogFilter('folder', c.id);
    } else if (newItemMode === 'playlist') {
      const c = createLocalPlaylist(clean, activeLocalFolder?.id ?? null);
      if (c) setLocalCatalogFilter('playlist', c.id);
    }
    setNewItemName('');
    setNewItemMode(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  const selectedTrackObjects = useMemo(
    () => (selectedIds.size === 0 ? [] : displayedTracks.filter((t) => selectedIds.has(t.id))),
    [displayedTracks, selectedIds]
  );
  const contextUri = activeLocalPlaylist ? `local:playlist:${activeLocalPlaylist.id}` : activeLocalFolder ? `local:folder:${activeLocalFolder.id}` : 'local:files';

  return (
    <main onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.length) void addLocalFiles(e.dataTransfer.files); }} className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${animatedBorder ? 'deck-panel-animated' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          {onStartDragList && <button type="button" aria-label="Listeyi sürükle ve yerleştir" title="Listeyi sürükle ve yerleştir" onPointerDown={(e) => { e.preventDefault(); onStartDragList(); }} className="cursor-grab rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-accent)]"><GripHorizontal className="h-4 w-4" /></button>}
          <FileAudio className="h-4 w-4 text-[var(--color-accent)]" />
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {activeLocalPlaylist ? activeLocalPlaylist.name : activeLocalFolder ? activeLocalFolder.name : localCatalogFilter === 'liked' ? 'Yerel Beğendiklerim' : 'Yerel Kütüphane'}
            </h2>
            <p className="text-[11px] text-[var(--color-muted)]">{displayedTracks.length} parça · Web Audio FFT & 10 Bant EQ aktif</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <input type="text" value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder="Yerelde filtrele..." aria-label="Yerel listede filtrele" className="uiverse-input w-36 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs outline-none sm:w-44" />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as LocalSortBy)} aria-label="Yerel parçaları sırala" className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-[11px] outline-none">
            <option value="default">Varsayılan</option>
            <option value="name">Parça Adı</option>
            <option value="duration">Süre</option>
          </select>
          <button type="button" onClick={() => setNewItemMode(newItemMode === 'folder' ? null : 'folder')} className="uiverse-btn flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 text-[11px]">
            <FolderPlus className="h-3.5 w-3.5 text-[var(--color-accent)]" /><span>Yeni Klasör</span>
          </button>
          <button type="button" onClick={() => setNewItemMode(newItemMode === 'playlist' ? null : 'playlist')} className="uiverse-btn flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 text-[11px]">
            <Plus className="h-3.5 w-3.5 text-[var(--color-accent)]" /><span>Yeni Liste</span>
          </button>
          {(isDirectoryPickerSupported() || nativeFiles) && (
            <button type="button" disabled={scanning} onClick={() => void handleConnectFolder()} className="uiverse-btn flex items-center disabled:cursor-not-allowed disabled:opacity-50 gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 text-[11px]">
              <Folder className="h-3.5 w-3.5 text-[var(--color-accent)]" /><span>Klasör Bağla</span>
            </button>
          )}
          <label className="uiverse-btn cursor-pointer rounded-md border border-[var(--color-accent)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-accent)]">
            <span>Dosya Seç</span>
            <input type="file" accept="audio/*" multiple className="hidden" onChange={(e) => { if (e.target.files?.length) void addLocalFiles(e.target.files); }} />
          </label>
          {localTracks.length > 0 && !confirmingClear && (
            <button type="button" onClick={() => setConfirmingClear(true)} title="Yerel kütüphaneyi temizle" aria-label="Yerel listeyi temizle" className="rounded-md border border-[var(--color-border)] p-1 text-[var(--color-muted)] hover:text-rose-400">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          {localTracks.length > 0 && confirmingClear && (
            <div className="flex items-center gap-1.5 rounded-md border border-rose-500/40 px-2 py-0.5" role="alertdialog" aria-label="Yerel kütüphane silme onayı">
              <span className="text-[11px] text-[var(--color-text)]">Tüm yerel kütüphane silinsin mi? Çalma listeleri ve beğeniler de gider.</span>
              <button type="button" onClick={() => setConfirmingClear(false)} className="rounded px-2 py-0.5 text-[11px] text-[var(--color-muted)]">Vazgeç</button>
              <button type="button" onClick={() => { clearLocalTracks(); setConfirmingClear(false); setSelectedIds(new Set()); }} className="rounded bg-rose-500 px-2.5 py-0.5 text-[11px] font-medium text-white">Sil</button>
            </div>
          )}
        </div>
      </div>
      {scanning && (
        <div aria-live="polite" role="status" className="border-b border-[var(--color-border)] bg-[var(--color-bg)]/50 px-4 py-1.5 text-[11px] text-[var(--color-muted)]">
          Klasör taranıyor… {scanState.found} parça bulundu
        </div>
      )}
      {newItemMode && (
        <div className="flex items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-bg)]/50 px-4 py-2 text-xs">
          <input type="text" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleCreateItem(); }} placeholder={newItemMode === 'folder' ? 'Klasör adı...' : 'Yerel çalma listesi adı...'} autoFocus className="w-56 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs outline-none focus:border-[var(--color-accent)]" />
          <button type="button" onClick={handleCreateItem} className="rounded bg-[var(--color-accent)] px-3 py-1 text-[11px] font-semibold text-black">Oluştur</button>
          <button type="button" onClick={() => setNewItemMode(null)} className="rounded p-1 text-[var(--color-muted)]"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {selectedTrackObjects.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/70 px-4 py-1.5 text-xs">
          <span className="font-medium text-[var(--color-accent)]">{selectedTrackObjects.length} parça seçili</span>
          {localPlaylists.length > 0 && (
            <select defaultValue="" onChange={(e) => { if (e.target.value) { addTracksToLocalPlaylist(e.target.value, selectedTrackObjects.map((t) => t.id)); e.target.value = ''; } }} className="rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-0.5 text-[11px]">
              <option value="" disabled>Listeye ekle...</option>
              {localPlaylists.map((lp) => <option key={lp.id} value={lp.id}>{lp.name}</option>)}
            </select>
          )}
          {activeLocalPlaylist && (
            <button type="button" onClick={() => { removeTracksFromLocalPlaylist(activeLocalPlaylist.id, selectedTrackObjects.map((t) => t.id)); setSelectedIds(new Set()); }} className="rounded border border-rose-500/40 px-2 py-0.5 text-[11px] text-rose-400">Listeden çıkar</button>
          )}
          <button type="button" onClick={() => void addTracksToQueueBatch(selectedTrackObjects)} className="flex items-center gap-1 rounded border border-[var(--color-border)] px-2 py-0.5 text-[11px]">
            <ListPlus className="h-3 w-3 text-[var(--color-accent)]" /><span>Sıraya ekle</span>
          </button>
          <button type="button" onClick={() => setSelectedIds(new Set())} className="ml-auto text-[11px] text-[var(--color-muted)] hover:text-[var(--color-text)]">Seçimi temizle</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <LocalCatalogSidebar smartLongOnly={smartLongOnly} onToggleSmartLong={() => setSmartLongOnly((v) => !v)} />
        <div className="flex min-h-0 flex-1 flex-col">
          <TrackList
            tracks={displayedTracks}
            playbackTracks={displayedTracks}
            contextUri={contextUri}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onSelectRange={(ids) => setSelectedIds((prev) => new Set([...prev, ...ids]))}
            onRemoveTrack={activeLocalPlaylist ? (t) => removeTracksFromLocalPlaylist(activeLocalPlaylist.id, [t.id]) : undefined}
            onMoveTrack={activeLocalPlaylist && sortBy === 'default' && !filterText.trim() ? (id, targetId) => reorderLocalPlaylistTrack(activeLocalPlaylist.id, id, targetId) : undefined}
            emptyText="MP3, WAV, FLAC veya OGG dosyalarını buraya sürükleyip bırak, 'Klasör Bağla' ya da 'Dosya Seç' butonuna tıkla."
          />
        </div>
      </div>
    </main>
  );
}