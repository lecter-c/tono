import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FileAudio, Folder, FolderPlus, GripHorizontal, ListPlus, Plus, Search, Trash2, X } from 'lucide-react';
import { isDirectoryPickerSupported } from '../../lib/localCatalogDb';
import { hasNativeFiles, useShellInfo } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type LocalSortBy } from '../../store/uiPreferencesStore';
import type { Track } from '../../types/spotify';
import '../../styles/comic-library.css';
import '../../styles/comic-local.css';
import { InkRule, Sticker } from '../comic';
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
    <main data-empty={localTracks.length === 0 ? 'true' : undefined} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.length) void addLocalFiles(e.dataTransfer.files); }} className={`deck-panel deck-library-panel spatial-stage-transition flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${animatedBorder ? 'deck-panel-animated' : ''}`}>
      <div className="cl-head">
        <div className="cl-head__top">
          {onStartDragList && <button type="button" aria-label="Listeyi sürükle ve yerleştir" title="Listeyi sürükle ve yerleştir" onPointerDown={(e) => { e.preventDefault(); onStartDragList(); }} className="cl-grip"><GripHorizontal className="h-4 w-4" /></button>}
          <FileAudio className="cl-head__icon h-5 w-5" strokeWidth={3} aria-hidden="true" />
          <h2 className="cl-title comic-title">
            <span className="cl-title__band">
              {activeLocalPlaylist ? activeLocalPlaylist.name : activeLocalFolder ? activeLocalFolder.name : localCatalogFilter === 'liked' ? 'Yerel Beğendiklerim' : 'Yerel Kütüphane'}
            </span>
          </h2>
          <Sticker color="white" rotate={-3} comic className="cl-count tabular-nums">{displayedTracks.length} parça</Sticker>
        </div>
        <InkRule seed="yerel" height={10} className="cl-head__rule" />
        <div className="cl-toolbar cl-toolbar--wrap" role="group" aria-label="Yerel liste araçları">
          <div className="cl-tgroup cl-tgroup--search">
          <div className="cl-tool cl-tool--filter">
            <Search className="cl-field-icon h-4 w-4" strokeWidth={3} aria-hidden="true" />
            <input type="text" value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder="Yerelde filtrele..." aria-label="Yerel listede filtrele" className="cl-filter-input" />
          </div>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as LocalSortBy)} aria-label="Yerel parçaları sırala" className="cl-tool cl-tool--select">
            <option value="default">Varsayılan</option>
            <option value="name">Parça Adı</option>
            <option value="duration">Süre</option>
          </select>
          </div>
          <div className="cl-tgroup cl-tgroup--actions">
          <button type="button" onClick={() => setNewItemMode(newItemMode === 'folder' ? null : 'folder')} className="cl-tool">
            <FolderPlus className="h-4 w-4" strokeWidth={3} /><span>Yeni Klasör</span>
          </button>
          <button type="button" onClick={() => setNewItemMode(newItemMode === 'playlist' ? null : 'playlist')} className="cl-tool">
            <Plus className="h-4 w-4" strokeWidth={3} /><span>Yeni Liste</span>
          </button>
          {(isDirectoryPickerSupported() || nativeFiles) && (
            <button type="button" disabled={scanning} onClick={() => void handleConnectFolder()} className="cl-tool disabled:cursor-not-allowed disabled:opacity-50">
              <Folder className="h-4 w-4" strokeWidth={3} /><span>Klasör Bağla</span>
            </button>
          )}
          <label className="cl-tool cl-tool--hot cursor-pointer">
            <span>Dosya Seç</span>
            <input type="file" accept="audio/*" multiple className="hidden" onChange={(e) => { if (e.target.files?.length) void addLocalFiles(e.target.files); }} />
          </label>
          {localTracks.length > 0 && !confirmingClear && (
            <button type="button" onClick={() => setConfirmingClear(true)} title="Yerel kütüphaneyi temizle" aria-label="Yerel listeyi temizle" className="cl-tool cl-tool--danger">
              <Trash2 className="h-4 w-4" strokeWidth={3} />
            </button>
          )}
          {localTracks.length > 0 && confirmingClear && (
            <div className="cl-confirm flex flex-wrap items-center gap-1.5" role="alertdialog" aria-label="Yerel kütüphane silme onayı">
              <span className="cl-pop-text text-xs">Tüm yerel kütüphane silinsin mi? Çalma listeleri ve beğeniler de gider.</span>
              <button type="button" onClick={() => setConfirmingClear(false)} className="cl-btn cl-btn--ghost">Vazgeç</button>
              <button type="button" onClick={() => { clearLocalTracks(); setConfirmingClear(false); setSelectedIds(new Set()); }} className="cl-btn cl-btn--danger">Sil</button>
            </div>
          )}
          </div>
        </div>
      </div>
      {scanning && (
        <div aria-live="polite" role="status" className="cl-strip cl-sub text-xs">
          Klasör taranıyor… {scanState.found} parça bulundu
        </div>
      )}
      {newItemMode && (
        <div className="cl-strip flex items-center gap-2 text-xs">
          <input type="text" value={newItemName} onChange={(e) => setNewItemName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleCreateItem(); }} placeholder={newItemMode === 'folder' ? 'Klasör adı...' : 'Yerel çalma listesi adı...'} autoFocus className="cl-field w-56 max-w-full px-2.5 py-1 text-xs" />
          <button type="button" onClick={handleCreateItem} className="cl-btn cl-btn--primary">Oluştur</button>
          <button type="button" onClick={() => setNewItemMode(null)} className="cl-clear"><X className="h-4 w-4" strokeWidth={3} /></button>
        </div>
      )}

      {selectedTrackObjects.length > 0 && (
        <div className="cl-selbar flex flex-wrap items-center gap-2 text-xs">
          <span className="cl-selbar__count">{selectedTrackObjects.length} parça seçili</span>
          {localPlaylists.length > 0 && (
            <select defaultValue="" onChange={(e) => { if (e.target.value) { addTracksToLocalPlaylist(e.target.value, selectedTrackObjects.map((t) => t.id)); e.target.value = ''; } }} className="cl-field px-2 py-1 text-xs">
              <option value="" disabled>Listeye ekle...</option>
              {localPlaylists.map((lp) => <option key={lp.id} value={lp.id}>{lp.name}</option>)}
            </select>
          )}
          {activeLocalPlaylist && (
            <button type="button" onClick={() => { removeTracksFromLocalPlaylist(activeLocalPlaylist.id, selectedTrackObjects.map((t) => t.id)); setSelectedIds(new Set()); }} className="cl-btn cl-btn--danger">Listeden çıkar</button>
          )}
          <button type="button" onClick={() => void addTracksToQueueBatch(selectedTrackObjects)} className="cl-btn flex items-center gap-1">
            <ListPlus className="h-3.5 w-3.5" /><span>Sıraya ekle</span>
          </button>
          <button type="button" onClick={() => setSelectedIds(new Set())} className="cl-btn cl-btn--ghost ml-auto">Seçimi temizle</button>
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
            emptyArt={localTracks.length === 0}
            emptyText="MP3, WAV, FLAC veya OGG dosyalarını buraya sürükleyip bırak ya da aşağıdan ekle."
            emptyActions={
              <>
                <label className="cl-empty-btn cl-empty-btn--hot">
                  <FileAudio className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
                  <span>Dosya ekle</span>
                  <input type="file" accept="audio/*" multiple className="hidden" aria-label="Ses dosyası ekle" onChange={(e) => { if (e.target.files?.length) void addLocalFiles(e.target.files); }} />
                </label>
                {(isDirectoryPickerSupported() || nativeFiles) && (
                  <button type="button" disabled={scanning} onClick={() => void handleConnectFolder()} className="cl-empty-btn">
                    <Folder className="h-5 w-5" strokeWidth={3} aria-hidden="true" /><span>Klasör ekle</span>
                  </button>
                )}
                <button type="button" onClick={() => setNewItemMode('playlist')} className="cl-empty-btn">
                  <Plus className="h-5 w-5" strokeWidth={3} aria-hidden="true" /><span>Yeni liste</span>
                </button>
              </>
            }
          />
        </div>
      </div>
    </main>
  );
}