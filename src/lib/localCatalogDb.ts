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
  album?: string;
  durationMs: number;
  folderId: string | null;
  relativePath?: string;
  tagsResolved?: boolean;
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
/** Desteklenen yerel ses uzantıları (tek kaynak). */
export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm', 'opus'] as const;
export const AUDIO_EXT_RE = new RegExp(`\\.(${AUDIO_EXTENSIONS.join('|')})$`, 'i');
const OPEN_TIMEOUT_MS = 8000;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB kullanılamıyor'));
      return;
    }
    let settled = false;
    let rejected = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      rejected = true;
      clearTimeout(timer);
      reject(err);
    };
    const timer = setTimeout(() => fail(new Error('IndexedDB açılışı zaman aşımına uğradı.')), OPEN_TIMEOUT_MS);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) db.createObjectStore(STORE_HANDLES, { keyPath: 'name' });
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_CATALOG)) db.createObjectStore(STORE_CATALOG, { keyPath: 'key' });
      if (!db.objectStoreNames.contains(STORE_BLOBS)) db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      if (rejected) {
        // Reddedildikten sonra gelen bağlantı sızmasın.
        try {
          req.result.close();
        } catch {
          /* yoksay */
        }
        return;
      }
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(req.result);
    };
    req.onerror = () => fail(req.error ?? new Error('IndexedDB açılamadı.'));
    req.onblocked = () => fail(new Error('IndexedDB başka bir pencere tarafından engellendi.'));
  });
}

/** Opens the DB, runs fn, and always closes the connection (also on error paths). */
async function withDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openDb();
  try {
    return await fn(db);
  } finally {
    db.close();
  }
}

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandle,
  customKey?: string
): Promise<string> {
  const key = customKey ?? `${handle.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await withDb(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HANDLES, 'readwrite');
        tx.objectStore(STORE_HANDLES).put({ name: key, folderName: handle.name, handle });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
  return key;
}

export async function removeDirectoryHandle(key: string): Promise<void> {
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    })
    );
  } catch {
    // Non-fatal
  }
}

export async function getSavedDirectoryHandleEntries(): Promise<
  Array<{ key: string; folderName: string; handle: FileSystemDirectoryHandle }>
> {
  try {
    const list = await withDb((db) => new Promise<
      Array<{ name: string; folderName?: string; handle: FileSystemDirectoryHandle }>
    >((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).getAll();
      req.onsuccess = () =>
        resolve(
          (req.result as Array<{ name: string; folderName?: string; handle: FileSystemDirectoryHandle }>) ?? []
        );
      req.onerror = () => reject(req.error);
    }));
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

export async function saveTrackMeta(meta: LocalTrackMeta): Promise<boolean> {
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(meta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    })
    );
    return true;
  } catch (err) {
    console.warn('saveTrackMeta başarısız', err);
    return false;
  }
}

/** Tüm meta kayıtlarını tek transaction'da yazar (geri yükleme için). */
export async function saveTrackMetaBatch(metas: LocalTrackMeta[]): Promise<boolean> {
  if (metas.length === 0) return true;
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_META, 'readwrite');
          const store = tx.objectStore(STORE_META);
          for (const m of metas) store.put(m);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
          tx.onabort = () => reject(tx.error);
        })
    );
    return true;
  } catch (err) {
    console.warn('saveTrackMetaBatch başarısız', err);
    return false;
  }
}

/** Hata fırlatır; yedekleme gibi sessiz veri kaybının önemli olduğu yerlerde kullanılır. */
export async function getAllTrackMetaStrict(): Promise<Record<string, LocalTrackMeta>> {
  const list = await withDb((db) => new Promise<LocalTrackMeta[]>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).getAll();
    req.onsuccess = () => resolve((req.result as LocalTrackMeta[]) ?? []);
    req.onerror = () => reject(req.error);
  }));
  const map: Record<string, LocalTrackMeta> = {};
  for (const item of list) map[item.id] = item;
  return map;
}

export async function getAllTrackMeta(): Promise<Record<string, LocalTrackMeta>> {
  try {
    return await getAllTrackMetaStrict();
  } catch {
    return {};
  }
}

const FOLDER_KINDS = ['virtual', 'disk'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Bozuk/eksik öğeleri tek tek süzer; tüm kataloğu atmaz. */
export function sanitizeLocalCatalog(input: {
  folders?: unknown;
  playlists?: unknown;
  likedIds?: unknown;
}): PersistedLocalCatalogState {
  const folders: LocalFolder[] = [];
  if (Array.isArray(input.folders)) {
    for (const f of input.folders) {
      if (!isObj(f) || typeof f.id !== 'string' || typeof f.name !== 'string') continue;
      if (typeof f.kind !== 'string' || !FOLDER_KINDS.includes(f.kind)) continue;
      folders.push({ ...(f as unknown as LocalFolder), parentId: typeof f.parentId === 'string' ? f.parentId : null });
    }
  }
  const playlists: LocalPlaylist[] = [];
  if (Array.isArray(input.playlists)) {
    for (const p of input.playlists) {
      if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string') continue;
      const seen = new Set<string>();
      const trackIds: string[] = [];
      if (Array.isArray(p.trackIds)) {
        for (const t of p.trackIds) {
          if (typeof t === 'string' && !seen.has(t)) {
            seen.add(t);
            trackIds.push(t);
          }
        }
      }
      playlists.push({ ...(p as unknown as LocalPlaylist), folderId: typeof p.folderId === 'string' ? p.folderId : null, trackIds });
    }
  }
  const likedIds = Array.isArray(input.likedIds) ? input.likedIds.filter((x): x is string => typeof x === 'string') : [];
  return { folders, playlists, likedIds };
}

export async function saveLocalCatalogState(state: PersistedLocalCatalogState): Promise<boolean> {
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, 'readwrite');
      tx.objectStore(STORE_CATALOG).put({ key: 'catalog', ...state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    })
    );
    return true;
  } catch (err) {
    console.warn('saveLocalCatalogState başarısız', err);
    return false;
  }
}

/** Hata fırlatır; kayıt yoksa null döner. */
export async function loadLocalCatalogStateStrict(): Promise<PersistedLocalCatalogState | null> {
  const record = await withDb((db) => new Promise<(PersistedLocalCatalogState & { key: string }) | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, 'readonly');
      const req = tx.objectStore(STORE_CATALOG).get('catalog');
      req.onsuccess = () =>
        resolve(req.result as (PersistedLocalCatalogState & { key: string }) | undefined);
      req.onerror = () => reject(req.error);
    }
  ));
  if (!record) return null;
  return sanitizeLocalCatalog(record);
}

export async function loadLocalCatalogState(): Promise<PersistedLocalCatalogState | null> {
  try {
    return await loadLocalCatalogStateStrict();
  } catch {
    return null;
  }
}

export async function saveLocalTrackRecords(
  records: StoredLocalTrackRecord[]
): Promise<{ saved: number; quotaExceeded: boolean }> {
  if (records.length === 0) return { saved: 0, quotaExceeded: false };
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      const store = tx.objectStore(STORE_BLOBS);
      for (const rec of records) store.put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    })
    );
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
    const list = await withDb((db) => new Promise<StoredLocalTrackRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalTrackRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    }));
    return list;
  } catch {
    return [];
  }
}

export async function clearLocalTrackRecords(): Promise<void> {
  try {
    await withDb(
      (db) =>
        new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    })
    );
  } catch {
    // Non-fatal
  }
}
