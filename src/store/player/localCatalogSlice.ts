import { localAudioEngine, localTrackIdFor } from '../../lib/localAudioEngine';
import {
  buildNativeTrack,
  diffNativeTracks,
  isNativeFolderKey,
  listNativeFolders,
  nativeFolderKey,
  pickNativeFolder,
  removeNativeFolder,
  scanNativeFolder,
  type NativeScanEntry,
} from '../../lib/nativeLibrary';
import { getShellInfo, hasNativeFiles } from '../../lib/nativeShell';
import { clearLocalTrackRecords, getSavedDirectoryHandleEntries, loadLocalCatalogStateStrict, loadLocalTrackRecords, removeDirectoryHandle, saveDirectoryHandle, saveLocalTrackRecords, scanDirectoryAudioFiles, type StoredLocalTrackRecord } from '../../lib/localCatalogDb';
import type { LocalFolder, LocalPlaylist, Track } from '../../types/spotify';
import { consumeRestoreMarker, listenForRestore } from '../../lib/backup';
import { usePlayerStore } from '../playerStore';
import { ensureDiskFolderTree, mergeCatalogIntoState, runtime } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, LocalCatalogSlice } from './types';

// Legacy records have no tagsResolved field: assume resolved when artist/duration already exist,
// so thousands of old records are not all re-read on first launch (their album stays empty).
function legacyTagsResolved(rec: StoredLocalTrackRecord): boolean {
  if (rec.tagsResolved !== undefined) return rec.tagsResolved === true;
  return rec.durationMs > 0 && rec.artist !== 'Yerel Ses Dosyası';
}

export function createLocalCatalogSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): LocalCatalogSlice {
  const { pushToast, persistLocalCatalog, markCatalogLoadFailed, enrichLocalTracksInBackground } = helpers;

  const errorReason = (err: unknown): string =>
    err instanceof Error && err.message ? err.message : typeof err === 'string' && err ? err : 'bilinmeyen hata';

  /** Marks a scan as running; returns false (with a toast) when one is already in progress. */
  const beginScan = (label: string | null): boolean => {
    if (get().scanState.active) {
      pushToast('Tarama sürüyor…', 'info');
      return false;
    }
    set({ scanState: { active: true, found: 0, label } });
    return true;
  };
  const endScan = () => set({ scanState: { active: false, found: 0, label: null } });

  /** Applies a native scan to the catalog; existing tracks keep their (stable) ids and enriched tags. */
  const applyNativeScan = (libId: string, name: string, entries: NativeScanEntry[]) => {
    const key = nativeFolderKey(libId);
    const scanned = entries.map((e) => buildNativeTrack(libId, e));
    const existing = get().localTracks.filter((t) => t.folderId === key);
    const { added, removed } = diffNativeTracks(existing, scanned);
    const removedIds = new Set(removed.map((t) => t.id));
    const folders = get().localFolders.some((f) => f.id === key)
      ? get().localFolders.map((f) => (f.id === key ? { ...f, needsReconnect: false } : f))
      : [
          ...get().localFolders,
          { id: key, name, parentId: null, kind: 'disk' as const, needsReconnect: false, createdAt: Date.now() },
        ];
    set((s) => ({
      localFolders: folders,
      localTracks: [...s.localTracks.filter((t) => !removedIds.has(t.id)), ...added],
    }));
    persistLocalCatalog();
    if (added.length > 0) {
      void saveLocalTrackRecords(
        added.map((t) => ({
          id: t.id,
          name: t.name,
          artist: t.artist,
          durationMs: t.durationMs,
          folderId: t.folderId ?? null,
          relativePath: t.relativePath,
        }))
      ).then(() => enrichLocalTracksInBackground(added, { persistRecords: true }));
    }
    return { added, removed };
  };

  return {
    addLocalFiles: async (files) => {
      const fileList = Array.from(files);
      const { tracks, skipped } = await localAudioEngine.createTracksFromFiles(fileList);
      if (tracks.length > 0) {
        const existingIds = new Set(get().localTracks.map((t) => t.id));
        const uniqueNew: Track[] = [];
        const duplicates: Track[] = [];
        for (const t of tracks) {
          if (existingIds.has(t.id)) {
            duplicates.push(t);
          } else {
            existingIds.add(t.id);
            uniqueNew.push(t);
          }
        }
        // Duplicates never enter the catalog, so their object URLs would leak otherwise.
        if (duplicates.length > 0) localAudioEngine.revokeTracks(duplicates);
        if (uniqueNew.length > 0) {
          set((s) => ({
            localTracks: [...s.localTracks, ...uniqueNew],
            activeView: 'local',
          }));
          const filesById = new Map<string, File>();
          for (const f of fileList) filesById.set(localTrackIdFor(f), f);
          const recordsToSave = uniqueNew
            .map((t) => {
              const matchedFile = filesById.get(t.id);
              return matchedFile
                ? {
                    id: t.id,
                    name: t.name,
                    artist: t.artist,
                    durationMs: t.durationMs,
                    folderId: t.folderId ?? null,
                    relativePath: t.relativePath,
                    file: matchedFile,
                  }
                : null;
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
          const res = await saveLocalTrackRecords(recordsToSave);
          // Enrich only after the initial records are written so enriched data is never overwritten.
          void enrichLocalTracksInBackground(uniqueNew, { persistRecords: true });
          if (res.quotaExceeded) {
            pushToast('Tarayıcı depolama alanı doldu; bazı dosyalar kalıcı kaydedilemedi.', 'error');
          } else {
            pushToast(`${uniqueNew.length} yerel ses dosyası eklendi.`, 'success');
          }
        } else {
          set({ activeView: 'local' });
          pushToast('Seçilen dosyalar zaten kütüphanede mevcut.', 'info');
        }
      }
      if (skipped > 0) {
        pushToast(`${skipped} dosya desteklenen ses formatında değil, atlandı.`, 'info');
      }
    },

    clearLocalTracks: () => {
      if (runtime.catalogLoadFailed) {
        pushToast('Yerel katalog şu an okunamıyor; temizleme güvenli değil. Uygulamayı yeniden başlatıp tekrar dene.', 'error');
        return;
      }
      const { localTracks, playbackSource, mode, queueTracks } = get();
      for (const f of get().localFolders) {
        if (isNativeFolderKey(f.id) && f.parentId === null) void removeNativeFolder(f.id.slice(7));
      }
      if (playbackSource === 'local' || mode === 'local') localAudioEngine.pause();
      localAudioEngine.revokeTracks(localTracks);
      void clearLocalTrackRecords();
      set({
        localTracks: [],
        localPlaybackTracks: [],
        queueTracks: queueTracks.filter((t) => !t.localUrl),
        localFolders: [],
        localPlaylists: [],
        localLikedIds: new Set<string>(),
        selectedLocalPlaylistId: null,
        selectedLocalFolderId: null,
        localCatalogFilter: 'all',
      });
      persistLocalCatalog();
    },

    hydrateLocalCatalog: async () => {
      listenForRestore(() => {
        if (get().playback.isPlaying) {
          pushToast('Ayarlar başka pencerede yedekten geri yüklendi. Çalma durunca pencere yenilenecek.', 'info');
          if (runtime.restorePending) return;
          runtime.restorePending = true;
          let settleTimer: ReturnType<typeof setTimeout> | null = null;
          const unsub = usePlayerStore.subscribe((state) => {
            if (state.playback.isPlaying) {
              // Playback resumed (e.g. track change gap): cancel the pending reload.
              if (settleTimer !== null) {
                clearTimeout(settleTimer);
                settleTimer = null;
              }
              return;
            }
            if (settleTimer !== null) return;
            settleTimer = setTimeout(() => {
              settleTimer = null;
              if (usePlayerStore.getState().playback.isPlaying) return;
              unsub();
              runtime.restorePending = false;
              if (typeof location !== 'undefined') location.reload();
            }, 2000);
          });
        } else if (typeof location !== 'undefined') {
          location.reload();
        }
      });
      const [catalog, storedRecords, dirEntries] = await Promise.all([
        loadLocalCatalogStateStrict().then(
          (c) => {
            runtime.catalogLoadFailed = false;
            return c;
          },
          (err) => {
            markCatalogLoadFailed(err);
            return null;
          }
        ),
        loadLocalTrackRecords(),
        getSavedDirectoryHandleEntries(),
      ]);

      const restoredTracks: Track[] = [];
      const restoredIds = new Set<string>();
      const nativeRecords = new Map<string, StoredLocalTrackRecord>();
      for (const rec of storedRecords) {
        if (!rec.file) {
          if (isNativeFolderKey(rec.folderId)) nativeRecords.set(rec.id, rec);
          continue;
        }
        if (restoredIds.has(rec.id)) continue;
        restoredIds.add(rec.id);
        const url = URL.createObjectURL(rec.file);
        restoredTracks.push({
          id: rec.id,
          uri: `local:track:${rec.relativePath ?? rec.name}`,
          name: rec.name,
          artist: rec.artist,
          durationMs: rec.durationMs,
          localUrl: url,
          isLocal: true,
          folderId: rec.folderId ?? null,
          relativePath: rec.relativePath,
          album: rec.album,
          tagsResolved: legacyTagsResolved(rec),
        });
      }

      const baseFolders: LocalFolder[] = catalog?.folders ?? [];
      let updatedFolders: LocalFolder[] = [...baseFolders];
      const existingTrackIds = new Set(restoredTracks.map((t) => t.id));
      const scannedTracks: Track[] = [];

      for (const entry of dirEntries) {
        const res = await scanDirectoryAudioFiles(entry.handle, { requestPermission: false });
        const rootFolder = updatedFolders.find((f) => f.dirHandleKey === entry.key && f.parentId === null);
        if (!res.permissionGranted) {
          if (rootFolder) {
            rootFolder.needsReconnect = true;
          } else {
            updatedFolders.push({
              id: `local-dir-${entry.key}`,
              name: entry.folderName,
              parentId: null,
              kind: 'disk',
              dirHandleKey: entry.key,
              needsReconnect: true,
              createdAt: Date.now(),
            });
          }
          continue;
        }
        if (rootFolder) rootFolder.needsReconnect = false;
        const folderIdMap = new Map<string, string>();
        if (rootFolder) folderIdMap.set(entry.folderName, rootFolder.id);

        for (const item of res.entries) {
          const targetFolderId = await ensureDiskFolderTree(
            updatedFolders,
            folderIdMap,
            item.folderSegments,
            entry.key
          );
          const { tracks } = await localAudioEngine.createTracksFromFiles([item.file], {
            folderId: targetFolderId,
            relativePaths: [item.relativePath],
          });
          for (const t of tracks) {
            if (!existingTrackIds.has(t.id)) {
              existingTrackIds.add(t.id);
              scannedTracks.push(t);
            } else {
              localAudioEngine.revokeTracks([t]);
            }
          }
        }
      }

      // Folders that reference a directory handle which is not stored on this device (e.g. restored backup).
      const handleKeys = new Set(dirEntries.map((e) => e.key));
      for (const f of updatedFolders) {
        if (f.kind === 'disk' && f.dirHandleKey && !handleKeys.has(f.dirHandleKey)) f.needsReconnect = true;
      }

      // Tauri shell: rebuild native folders from the app's own library list (no permission prompts).
      const nativeTracks: Track[] = [];
      if (hasNativeFiles(await getShellInfo())) {
        try {
          const registered = await listNativeFolders();
          const keys = new Set(registered.map((f) => nativeFolderKey(f.id)));
          updatedFolders = updatedFolders.filter((f) => !isNativeFolderKey(f.id) || keys.has(f.id));
          for (const nf of registered) {
            const key = nativeFolderKey(nf.id);
            let root = updatedFolders.find((f) => f.id === key);
            if (!root) {
              root = { id: key, name: nf.name, parentId: null, kind: 'disk', needsReconnect: false, createdAt: Date.now() };
              updatedFolders.push(root);
            }
            if (nf.exists === false) {
              root.needsReconnect = true;
              continue;
            }
            let entries: NativeScanEntry[];
            try {
              entries = await scanNativeFolder(nf.id);
            } catch {
              root.needsReconnect = true;
              continue;
            }
            root.needsReconnect = false;
            for (const entry of entries) {
              const t = buildNativeTrack(nf.id, entry);
              const rec = nativeRecords.get(t.id);
              if (rec) {
                t.name = rec.name;
                t.artist = rec.artist;
                t.durationMs = rec.durationMs;
                t.album = rec.album;
                t.tagsResolved = legacyTagsResolved(rec);
              }
              nativeTracks.push(t);
            }
          }
        } catch {
          // Library list unavailable: native folders stay as persisted, without tracks.
        }
      }

      const mergedTracks = [...restoredTracks, ...scannedTracks, ...nativeTracks];
      // Merge by id so tracks/playlists added while hydration was running are not overwritten.
      set((s) => {
        const hydratedTrackIds = new Set(mergedTracks.map((t) => t.id));
        const addedMeanwhile = s.localTracks.filter((t) => !hydratedTrackIds.has(t.id));
        const m = mergeCatalogIntoState(s, catalog);
        const hydratedFolderIds = new Set(updatedFolders.map((f) => f.id));
        const foldersAddedMeanwhile = s.localFolders.filter((f) => !hydratedFolderIds.has(f.id));
        return {
          localTracks: mergedTracks.length > 0 ? [...mergedTracks, ...addedMeanwhile] : s.localTracks,
          localFolders: [...updatedFolders, ...foldersAddedMeanwhile],
          localPlaylists: m.localPlaylists,
          localLikedIds: m.localLikedIds,
        };
      });
      if (consumeRestoreMarker() && catalog) {
        const present = new Set(get().localTracks.map((t) => t.id));
        const referenced = new Set<string>();
        for (const pl of get().localPlaylists) for (const id of pl.trackIds) referenced.add(id);
        for (const id of get().localLikedIds) referenced.add(id);
        let missing = 0;
        for (const id of referenced) if (!present.has(id)) missing++;
        if (missing > 0) {
          pushToast(`Yedekteki ${missing} parça bu cihazda bulunamadı; klasörlerini yeniden bağladığında eşleşecek.`, 'info');
        }
      }
      void enrichLocalTracksInBackground(restoredTracks, { persistRecords: true });
      void enrichLocalTracksInBackground(scannedTracks);
      void enrichLocalTracksInBackground(nativeTracks, { persistRecords: true });
    },

    connectNativeFolder: async () => {
      if (!beginScan(null)) return;
      try {
        let picked: { id: string; name: string } | null;
        try {
          picked = await pickNativeFolder();
        } catch (err) {
          pushToast(`Klasör seçilemedi: ${errorReason(err)}`, 'error');
          return;
        }
        if (!picked) return;
        set({ scanState: { active: true, found: 0, label: picked.name } });
        let entries: NativeScanEntry[];
        try {
          entries = await scanNativeFolder(picked.id);
        } catch (err) {
          pushToast(`Klasör taranamadı: ${errorReason(err)}`, 'error');
          return;
        }
        set((s) => ({ scanState: { ...s.scanState, found: entries.length } }));
        const { added } = applyNativeScan(picked.id, picked.name, entries);
        set({ activeView: 'local' });
        pushToast(
          added.length > 0
            ? `"${picked.name}" klasöründen ${added.length} parça eklendi.`
            : `"${picked.name}" tarandı; yeni parça bulunamadı.`,
          'success'
        );
      } finally {
        endScan();
      }
    },

    syncNativeFolder: async (libId, opts) => {
      const folder = get().localFolders.find((f) => f.id === nativeFolderKey(libId));
      if (!folder) return;
      if (!beginScan(folder.name)) return;
      try {
        let entries: NativeScanEntry[];
        try {
          entries = await scanNativeFolder(libId);
        } catch (err) {
          pushToast(`Klasör eşitlenemedi: ${errorReason(err)}`, 'error');
          return;
        }
        set((s) => ({ scanState: { ...s.scanState, found: entries.length } }));
        const { added, removed } = applyNativeScan(libId, folder.name, entries);
        if (opts?.announce && (added.length > 0 || removed.length > 0)) {
          pushToast(`Kütüphane güncellendi: +${added.length} / −${removed.length}`, 'info');
        }
      } finally {
        endScan();
      }
    },

    connectLocalDirectory: async (dirHandle, existingKey) => {
      if (!beginScan(dirHandle.name)) return;
      try {
        const key = existingKey ?? (await saveDirectoryHandle(dirHandle));
        const res = await scanDirectoryAudioFiles(dirHandle, { requestPermission: true });
        if (!res.permissionGranted) {
          pushToast('Klasör okuma izni verilmedi.', 'error');
          return;
        }

        const nextFolders = [...get().localFolders];
        const folderIdMap = new Map<string, string>();
        const existingRoot = nextFolders.find((f) => f.dirHandleKey === key && f.parentId === null);
        if (existingRoot) {
          existingRoot.needsReconnect = false;
          folderIdMap.set(dirHandle.name, existingRoot.id);
        }

        const existingIds = new Set(get().localTracks.map((t) => t.id));
        const newTracks: Track[] = [];
        let processed = 0;
        for (const item of res.entries) {
          const targetFolderId = await ensureDiskFolderTree(
            nextFolders,
            folderIdMap,
            item.folderSegments,
            key
          );
          const { tracks } = await localAudioEngine.createTracksFromFiles([item.file], {
            folderId: targetFolderId,
            relativePaths: [item.relativePath],
          });
          for (const t of tracks) {
            if (!existingIds.has(t.id)) {
              existingIds.add(t.id);
              newTracks.push(t);
            }
          }
          processed++;
          if (processed % 50 === 0) {
            set((s) => ({ scanState: { ...s.scanState, found: processed } }));
          }
        }

        set((s) => ({
          localFolders: nextFolders,
          localTracks: [...s.localTracks, ...newTracks],
          activeView: 'local',
        }));
        persistLocalCatalog();
        void enrichLocalTracksInBackground(newTracks);
        pushToast(
          newTracks.length > 0
            ? `"${dirHandle.name}" klasöründen ${newTracks.length} parça eklendi.`
            : `"${dirHandle.name}" tarandı; yeni parça bulunamadı.`,
          'success'
        );
      } finally {
        endScan();
      }
    },

    reconnectLocalFolder: async (folderId) => {
      if (isNativeFolderKey(folderId)) {
        const nf = (await listNativeFolders().catch(() => [])).find((f) => nativeFolderKey(f.id) === folderId);
        if (nf && nf.exists === false) {
          pushToast('Klasör bu yolda bulunamadı. Klasörü kaldırıp yeniden ekleyebilirsin.', 'error');
          return;
        }
        await get().syncNativeFolder(folderId.slice(7));
        return;
      }
      const folder = get().localFolders.find((f) => f.id === folderId);
      if (!folder?.dirHandleKey) return;
      const entries = await getSavedDirectoryHandleEntries();
      const matched = entries.find((e) => e.key === folder.dirHandleKey);
      if (!matched) {
        // No stored handle (e.g. backup restored on another machine): re-pick and bind to the same folder record.
        const picker =
          typeof window !== 'undefined'
            ? (window as unknown as { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker
            : undefined;
        if (!picker) {
          pushToast('Bu tarayıcı klasör seçmeyi desteklemiyor.', 'error');
          return;
        }
        let picked: FileSystemDirectoryHandle;
        try {
          picked = await picker.call(window);
        } catch {
          return; // user cancelled
        }
        await saveDirectoryHandle(picked, folder.dirHandleKey);
        await get().connectLocalDirectory(picked, folder.dirHandleKey);
        return;
      }
      await get().connectLocalDirectory(matched.handle, matched.key);
    },

    setLocalCatalogFilter: (filter, targetId = null) => {
      set({
        localCatalogFilter: filter,
        selectedLocalPlaylistId: filter === 'playlist' ? targetId : null,
        selectedLocalFolderId: filter === 'folder' ? targetId : null,
      });
    },

    createLocalFolder: (name, parentId = null) => {
      const clean = name.trim();
      if (!clean) return null;
      const folder: LocalFolder = {
        id: `local-fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        parentId,
        kind: 'virtual',
        createdAt: Date.now(),
      };
      set((s) => ({ localFolders: [...s.localFolders, folder] }));
      persistLocalCatalog();
      pushToast(`"${clean}" klasörü oluşturuldu.`, 'success');
      return folder;
    },

    renameLocalFolder: (folderId, name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        localFolders: s.localFolders.map((f) => (f.id === folderId ? { ...f, name: clean } : f)),
      }));
      persistLocalCatalog();
      pushToast(`Klasör adı "${clean}" olarak güncellendi.`, 'success');
    },

    deleteLocalFolder: (folderId) => {
      const target = get().localFolders.find((f) => f.id === folderId);
      if (!target) return;
      if (target.dirHandleKey && target.parentId === null) {
        void removeDirectoryHandle(target.dirHandleKey);
      }
      const nativeRoot = isNativeFolderKey(target.id) && target.parentId === null;
      if (nativeRoot) void removeNativeFolder(target.id.slice(7));
      set((s) => {
        const remainingFolders = s.localFolders
          .filter((f) => f.id !== folderId)
          .map((f) => (f.parentId === folderId ? { ...f, parentId: target.parentId } : f));
        const movedPlaylists = s.localPlaylists.map((p) =>
          p.folderId === folderId ? { ...p, folderId: null, updatedAt: Date.now() } : p
        );
        const wasSelected = s.localCatalogFilter === 'folder' && s.selectedLocalFolderId === folderId;
        return {
          localFolders: remainingFolders,
          localTracks: nativeRoot ? s.localTracks.filter((t) => t.folderId !== folderId) : s.localTracks,
          localPlaylists: movedPlaylists,
          selectedLocalFolderId: wasSelected ? null : s.selectedLocalFolderId,
          localCatalogFilter: wasSelected ? 'all' : s.localCatalogFilter,
        };
      });
      persistLocalCatalog();
      pushToast(`"${target.name}" klasörü kaldırıldı (diskteki dosyalar silinmedi).`, 'info');
    },

    createLocalPlaylist: (name, folderId = null, initialTrackIds = []) => {
      const clean = name.trim();
      if (!clean) return null;
      const now = Date.now();
      const pl: LocalPlaylist = {
        id: `local-pl-${now}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        folderId,
        trackIds: Array.from(new Set(initialTrackIds)),
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({
        localPlaylists: [pl, ...s.localPlaylists],
      }));
      persistLocalCatalog();
      pushToast(`"${clean}" yerel çalma listesi oluşturuldu.`, 'success');
      return pl;
    },

    renameLocalPlaylist: (playlistId, name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId ? { ...p, name: clean, updatedAt: Date.now() } : p
        ),
      }));
      persistLocalCatalog();
      pushToast(`Yerel liste adı "${clean}" olarak güncellendi.`, 'success');
    },

    duplicateLocalPlaylist: (playlistId) => {
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return null;
      return get().createLocalPlaylist(`${target.name} (Kopya)`, target.folderId, [...target.trackIds]);
    },

    deleteLocalPlaylist: (playlistId) => {
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => {
        const wasOpen = s.localCatalogFilter === 'playlist' && s.selectedLocalPlaylistId === playlistId;
        return {
          localPlaylists: s.localPlaylists.filter((p) => p.id !== playlistId),
          selectedLocalPlaylistId: wasOpen ? null : s.selectedLocalPlaylistId,
          localCatalogFilter: wasOpen ? 'all' : s.localCatalogFilter,
        };
      });
      persistLocalCatalog();
      pushToast(`"${target.name}" yerel çalma listesi silindi.`, 'info');
    },

    moveLocalPlaylistToFolder: (playlistId, folderId) => {
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId ? { ...p, folderId, updatedAt: Date.now() } : p
        ),
      }));
      persistLocalCatalog();
    },

    addTracksToLocalPlaylist: (playlistId, trackIds) => {
      if (trackIds.length === 0) return;
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) => {
          if (p.id !== playlistId) return p;
          const existing = new Set(p.trackIds);
          const merged = [...p.trackIds];
          for (const id of trackIds) {
            if (!existing.has(id)) {
              existing.add(id);
              merged.push(id);
            }
          }
          return { ...p, trackIds: merged, updatedAt: Date.now() };
        }),
      }));
      persistLocalCatalog();
      pushToast(`"${target.name}" listesine eklendi.`, 'success');
    },

    removeTracksFromLocalPlaylist: (playlistId, trackIds) => {
      if (trackIds.length === 0) return;
      const removeSet = new Set(trackIds);
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId
            ? {
                ...p,
                trackIds: p.trackIds.filter((id) => !removeSet.has(id)),
                updatedAt: Date.now(),
              }
            : p
        ),
      }));
      persistLocalCatalog();
      pushToast(`"${target.name}" listesinden çıkarıldı.`, 'info');
    },

    reorderLocalPlaylistTrack: (playlistId, trackId, targetTrackId) => {
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) => {
          if (p.id !== playlistId) return p;
          const fromIndex = p.trackIds.indexOf(trackId);
          const toIndex = p.trackIds.indexOf(targetTrackId);
          if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return p;
          const next = [...p.trackIds];
          const [moved] = next.splice(fromIndex, 1);
          const targetIdx = next.indexOf(targetTrackId);
          // Yukarı taşıma: hedefin önüne; aşağı taşıma: hedefin arkasına.
          next.splice(fromIndex > toIndex ? targetIdx : targetIdx + 1, 0, moved);
          return { ...p, trackIds: next, updatedAt: Date.now() };
        }),
      }));
      persistLocalCatalog();
    },

    createPlaylistFromFolder: (folderId) => {
      const { localFolders, localTracks } = get();
      const folder = localFolders.find((f) => f.id === folderId);
      if (!folder) return null;
      const collectIds = (rootId: string): Set<string> => {
        const ids = new Set<string>([rootId]);
        let added = true;
        while (added) {
          added = false;
          for (const f of localFolders) {
            if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
              ids.add(f.id);
              added = true;
            }
          }
        }
        return ids;
      };
      const folderIds = collectIds(folderId);
      const matchingTracks = localTracks.filter((t) => t.folderId && folderIds.has(t.folderId));
      return get().createLocalPlaylist(
        folder.name,
        folder.parentId,
        matchingTracks.map((t) => t.id)
      );
    },
  };
}
