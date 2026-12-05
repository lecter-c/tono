export interface LocalTrackMeta {
  id: string;
  customTitle?: string;
  tags: string[];
  playCount: number;
  addedAt: number;
  durationMs: number;
  cues: Array<{ id: string; label: string; timeMs: number }>;
}

const DB_NAME = 'muzik.local.catalog.v1';
const DB_VERSION = 1;
const STORE_HANDLES = 'dirHandles';
const STORE_META = 'trackMeta';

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
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, 'readwrite');
    tx.objectStore(STORE_HANDLES).put({ name: handle.name, handle });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getSavedDirectoryHandles(): Promise<FileSystemDirectoryHandle[]> {
  try {
    const db = await openDb();
    const list = await new Promise<Array<{ name: string; handle: FileSystemDirectoryHandle }>>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).getAll();
      req.onsuccess = () => resolve((req.result as Array<{ name: string; handle: FileSystemDirectoryHandle }>) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.map((x) => x.handle);
  } catch {
    return [];
  }
}

export async function scanDirectoryAudioFiles(
  dirHandle: FileSystemDirectoryHandle
): Promise<{ files: File[]; permissionGranted: boolean }> {
  const h = dirHandle as FileSystemDirectoryHandle & {
    queryPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
    requestPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
    values?: () => AsyncIterable<FileSystemHandle>;
  };
  let perm: PermissionState = 'granted';
  if (h.queryPermission) {
    perm = await h.queryPermission({ mode: 'read' });
    if (perm !== 'granted' && h.requestPermission) {
      perm = await h.requestPermission({ mode: 'read' });
    }
  }
  if (perm !== 'granted') return { files: [], permissionGranted: false };

  const files: File[] = [];
  if (h.values) {
    for await (const entry of h.values()) {
      if (entry.kind === 'file') {
        const file = await (entry as FileSystemFileHandle).getFile();
        if (file.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(file.name)) {
          files.push(file);
        }
      }
    }
  }
  return { files, permissionGranted: true };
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
