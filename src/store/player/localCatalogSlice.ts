import { localAudioEngine } from '../../lib/localAudioEngine';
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
import { clearLocalTrackRecords, getSavedDirectoryHandleEntries, loadLocalCatalogState, loadLocalTrackRecords, removeDirectoryHandle, saveDirectoryHandle, saveLocalTrackRecords, scanDirectoryAudioFiles, type StoredLocalTrackRecord } from '../../lib/localCatalogDb';
import type { LocalFolder, LocalPlaylist, Track } from '../../types/spotify';
import { ensureDiskFolderTree } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, LocalCatalogSlice } from './types';

export function createLocalCatalogSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): LocalCatalogSlice {
  const { pushToast, persistLocalCatalog, enrichLocalTracksInBackground } = helpers;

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
        const uniqueNew = tracks.filter((t) => !existingIds.has(t.id));
        if (uniqueNew.length > 0) {
          set((s) => ({
            localTracks: [...s.localTracks, ...uniqueNew],
            activeView: 'local',
          }));
          const recordsToSave = uniqueNew
            .map((t) => {
              const matchedFile = fileList.find(
                (f) => `local-${f.webkitRelativePath || f.name}-${f.size}-${f.lastModified}` === t.id
              );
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
      const { localTracks, playbackSource, mode } = get();
      for (const f of get().localFolders) {
        if (isNativeFolderKey(f.id) && f.parentId === null) void removeNativeFolder(f.id.slice(7));
      }
      if (playbackSource === 'local' || mode === 'local') localAudioEngine.pause();
      localAudioEngine.revokeTracks(localTracks);
      void clearLocalTrackRecords();
      set({
        localTracks: [],
        localPlaybackTracks: [],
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
      const [catalog, storedRecords, dirEntries] = await Promise.all([
        loadLocalCatalogState(),
        loadLocalTrackRecords(),
        getSavedDirectoryHandleEntries(),
      ]);

      const restoredTracks: Track[] = [];
      const nativeRecords = new Map<string, StoredLocalTrackRecord>();
      for (const rec of storedRecords) {
        if (!rec.file) {
          if (isNativeFolderKey(rec.folderId)) nativeRecords.set(rec.id, rec);
          continue;
        }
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
          tagsResolved: rec.artist !== 'Yerel Ses Dosyası' && rec.durationMs > 0,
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
            }
          }
        }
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
                t.tagsResolved = rec.artist !== 'Yerel Ses Dosyası' && rec.durationMs > 0;
              }
              nativeTracks.push(t);
            }
          }
        } catch {
          // Library list unavailable: native folders stay as persisted, without tracks.
        }
      }

      const mergedTracks = [...restoredTracks, ...scannedTracks, ...nativeTracks];
      set((s) => ({
        localTracks: mergedTracks.length > 0 ? mergedTracks : s.localTracks,
        localFolders: updatedFolders,
        localPlaylists: catalog?.playlists ?? s.localPlaylists,
        localLikedIds: catalog?.likedIds ? new Set(catalog.likedIds) : s.localLikedIds,
      }));
      void enrichLocalTracksInBackground(restoredTracks, { persistRecords: true });
      void enrichLocalTracksInBackground(scannedTracks);
      void enrichLocalTracksInBackground(nativeTracks, { persistRecords: true });
    },

    connectNativeFolder: async () => {
      let picked: { id: string; name: string } | null;
      try {
        picked = await pickNativeFolder();
      } catch {
        pushToast('Klasör seçilemedi.', 'error');
        return;
      }
      if (!picked) return;
      let entries: NativeScanEntry[];
      try {
        entries = await scanNativeFolder(picked.id);
      } catch {
        pushToast('Klasör taranamadı.', 'error');
        return;
      }
      const { added } = applyNativeScan(picked.id, picked.name, entries);
      set({ activeView: 'local' });
      pushToast(
        added.length > 0
          ? `"${picked.name}" klasöründen ${added.length} parça eklendi.`
          : `"${picked.name}" tarandı; yeni parça bulunamadı.`,
        'success'
      );
    },

    syncNativeFolder: async (libId, opts) => {
      const folder = get().localFolders.find((f) => f.id === nativeFolderKey(libId));
      if (!folder) return;
      let entries: NativeScanEntry[];
      try {
        entries = await scanNativeFolder(libId);
      } catch {
        return;
      }
      const { added, removed } = applyNativeScan(libId, folder.name, entries);
      if (opts?.announce && (added.length > 0 || removed.length > 0)) {
        pushToast(`Kütüphane güncellendi: +${added.length} / −${removed.length}`, 'info');
      }
    },

    connectLocalDirectory: async (dirHandle, existingKey) => {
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
    },

    reconnectLocalFolder: async (folderId) => {
      if (isNativeFolderKey(folderId)) {
        await get().syncNativeFolder(folderId.slice(7));
        return;
      }
      const folder = get().localFolders.find((f) => f.id === folderId);
      if (!folder?.dirHandleKey) return;
      const entries = await getSavedDirectoryHandleEntries();
      const matched = entries.find((e) => e.key === folder.dirHandleKey);
      if (!matched) {
        pushToast('Kayıtlı klasör referansı bulunamadı, lütfen klasörü yeniden bağlayın.', 'error');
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

    reorderLocalPlaylistTrack: (playlistId, fromIndex, toIndex) => {
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) => {
          if (p.id !== playlistId) return p;
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= p.trackIds.length ||
            toIndex >= p.trackIds.length ||
            fromIndex === toIndex
          ) {
            return p;
          }
          const next = [...p.trackIds];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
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
