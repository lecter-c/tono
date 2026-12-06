import type { LocalFolder, LocalPlaylist } from '../types/spotify';

export interface LocalTrackMeta {
  id: string;
  customTitle?: string;
  tags: string[];
  playCount: number;
  addedAt: number;
  durationMs: number;
  cues: Array<{ id: string; label: string; timeMs: number }>;
}

export interface StoredLocalTrackRecord {
  id: string;
  name: string;
  artist: string;
  durationMs: number;
  folderId: string | null;
  relativePath?: string;
  file?: Blob;
}

export interface PersistedLocalCatalogState {
  folders: LocalFolder[];
  playlists: LocalPlaylist[];
  likedIds: string[];
}

export interface ScannedAudioEntry {
  file: File;
  relativePath: string;
  folderSegments: string[];
}

const DB_NAME = 'muzik.local.catalog.v1';
const DB_VERSION = 2;
const STORE_HANDLES = 'dirHandles';
const STORE_META = 'trackMeta';
const STORE_CATALOG = 'localState';
const STORE_BLOBS = 'localBlobs';
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB desteklenmiyor.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) db.createObjectStore(STORE_HANDLES, { keyPath: 'name' });
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_CATALOG)) db.createObjectStore(STORE_CATALOG, { keyPath: 'key' });
      if (!db.objectStoreNames.contains(STORE_BLOBS)) db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandle,
  customKey?: string
): Promise<string> {
  const key = customKey ?? `${handle.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, 'readwrite');
    tx.objectStore(STORE_HANDLES).put({ name: key, folderName: handle.name, handle });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return key;
}

export async function removeDirectoryHandle(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function getSavedDirectoryHandleEntries(): Promise<
  Array<{ key: string; folderName: string; handle: FileSystemDirectoryHandle }>
> {
  try {
    const db = await openDb();
    const list = await new Promise<
      Array<{ name: string; folderName?: string; handle: FileSystemDirectoryHandle }>
    >((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).getAll();
      req.onsuccess = () =>
        resolve(
          (req.result as Array<{ name: string; folderName?: string; handle: FileSystemDirectoryHandle }>) ?? []
        );
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.map((x) => ({
      key: x.name,
      folderName: x.folderName || x.handle.name,
      handle: x.handle,
    }));
  } catch {
    return [];
  }
}

export async function getSavedDirectoryHandles(): Promise<FileSystemDirectoryHandle[]> {
  const entries = await getSavedDirectoryHandleEntries();
  return entries.map((e) => e.handle);
}

export async function scanDirectoryAudioFiles(
  dirHandle: FileSystemDirectoryHandle,
  opts: { requestPermission?: boolean } = { requestPermission: true }
): Promise<{ files: File[]; entries: ScannedAudioEntry[]; permissionGranted: boolean }> {
  const h = dirHandle as FileSystemDirectoryHandle & {
    queryPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
    requestPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
    values?: () => AsyncIterable<FileSystemHandle>;
  };
  let perm: PermissionState = 'granted';
  if (h.queryPermission) {
    perm = await h.queryPermission({ mode: 'read' });
    if (perm !== 'granted' && opts.requestPermission !== false && h.requestPermission) {
      perm = await h.requestPermission({ mode: 'read' });
    }
  }
  if (perm !== 'granted') return { files: [], entries: [], permissionGranted: false };

  const files: File[] = [];
  const entries: ScannedAudioEntry[] = [];
  const walk = async (
    current: FileSystemDirectoryHandle & { values?: () => AsyncIterable<FileSystemHandle> },
    segments: string[]
  ) => {
    if (!current.values) return;
    for await (const entry of current.values()) {
      if (entry.kind === 'file') {
        const file = await (entry as FileSystemFileHandle).getFile();
        if (file.type.startsWith('audio/') || AUDIO_EXT_RE.test(file.name)) {
          const rel = [...segments, file.name].join('/');
          files.push(file);
          entries.push({ file, relativePath: rel, folderSegments: [...segments] });
        }
      } else if (entry.kind === 'directory') {
        await walk(
          entry as FileSystemDirectoryHandle & { values?: () => AsyncIterable<FileSystemHandle> },
          [...segments, entry.name]
        );
      }
    }
  };
  await walk(h, [dirHandle.name]);
  return { files, entries, permissionGranted: true };
}

export async function saveTrackMeta(meta: LocalTrackMeta): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function getAllTrackMeta(): Promise<Record<string, LocalTrackMeta>> {
  try {
    const db = await openDb();
    const list = await new Promise<LocalTrackMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve((req.result as LocalTrackMeta[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const map: Record<string, LocalTrackMeta> = {};
    for (const item of list) map[item.id] = item;
    return map;
  } catch {
    return {};
  }
}



export async function saveLocalCatalogState(state: PersistedLocalCatalogState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, 'readwrite');
      tx.objectStore(STORE_CATALOG).put({ key: 'catalog', ...state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal in environments without IndexedDB
  }
}

export async function loadLocalCatalogState(): Promise<PersistedLocalCatalogState | null> {
  try {
    const db = await openDb();
    const record = await new Promise<(PersistedLocalCatalogState & { key: string }) | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_CATALOG, 'readonly');
        const req = tx.objectStore(STORE_CATALOG).get('catalog');
        req.onsuccess = () =>
          resolve(req.result as (PersistedLocalCatalogState & { key: string }) | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (!record) return null;
    return {
      folders: Array.isArray(record.folders) ? record.folders : [],
      playlists: Array.isArray(record.playlists) ? record.playlists : [],
      likedIds: Array.isArray(record.likedIds) ? record.likedIds : [],
    };
  } catch {
    return null;
  }
}

export async function saveLocalTrackRecords(
  records: StoredLocalTrackRecord[]
): Promise<{ saved: number; quotaExceeded: boolean }> {
  if (records.length === 0) return { saved: 0, quotaExceeded: false };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      const store = tx.objectStore(STORE_BLOBS);
      for (const rec of records) store.put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return { saved: records.length, quotaExceeded: false };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22);
    return { saved: 0, quotaExceeded: isQuota };
  }
}

export async function loadLocalTrackRecords(): Promise<StoredLocalTrackRecord[]> {
  try {
    const db = await openDb();
    const list = await new Promise<StoredLocalTrackRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalTrackRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list;
  } catch {
    return [];
  }
}

export async function clearLocalTrackRecords(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}
