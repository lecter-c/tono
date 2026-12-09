/** Çalma listesi kapakları: görsel doğrulama, 1:1 kırpma ve IndexedDB blob deposu. */

export const COVER_MAX_BYTES = 15 * 1024 * 1024;
export const COVER_SIZE = 512;
export const COVER_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
export const COVER_ERR_NOT_IMAGE = 'Bu dosya görsel değil.';
export const COVER_ERR_TOO_BIG = 'Görsel çok büyük (en fazla 15 MB).';
export const COVER_ERR_DECODE = 'Görsel okunamadı. Başka bir dosya dene.';

/** Geçerliyse null, değilse Türkçe hata metni. SVG güvenlik nedeniyle reddedilir. */
export function validateCoverFile(file: Pick<File, 'type' | 'size' | 'name'>): string | null {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (!type.startsWith('image/') || type.includes('svg') || name.endsWith('.svg')) return COVER_ERR_NOT_IMAGE;
  if (file.size > COVER_MAX_BYTES) return COVER_ERR_TOO_BIG;
  return null;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Merkezden 1:1 kırpar, size×size tuvale çizer; webp (olmazsa jpeg) 0.86 kalite. */
export async function squareCropToBlob(file: File, size = COVER_SIZE): Promise<Blob> {
  const invalid = validateCoverFile(file);
  if (invalid) throw new Error(invalid);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(COVER_ERR_DECODE);
  }
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    if (!side) throw new Error(COVER_ERR_DECODE);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(COVER_ERR_DECODE);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
    let blob = await canvasToBlob(canvas, 'image/webp', 0.86);
    if (!blob || blob.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg', 0.86);
    if (!blob) throw new Error(COVER_ERR_DECODE);
    return blob;
  } finally {
    bitmap.close?.();
  }
}

// --- IndexedDB: 'tono-covers' / 'images' ---
const DB_NAME = 'tono-covers';
const STORE = 'images';

function openCoverDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) {
      reject(new Error('Bu cihazda görsel depolama kullanılamıyor.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Görsel deposu açılamadı.'));
    req.onblocked = () => reject(new Error('Görsel deposu engellendi.'));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openCoverDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      let result: T;
      req.onsuccess = () => { result = req.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? req.error ?? new Error('Görsel deposu hatası.'));
      tx.onabort = () => reject(tx.error ?? new Error('Görsel kaydedilemedi.'));
    });
  } finally {
    db.close();
  }
}

export function newCoverBlobId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export async function putCoverBlob(id: string, blob: Blob): Promise<void> {
  await withStore('readwrite', (s) => s.put(blob, id));
}

export async function getCoverBlob(id: string): Promise<Blob | null> {
  const value = await withStore<unknown>('readonly', (s) => s.get(id));
  return value instanceof Blob ? value : null;
}

export async function deleteCoverBlob(id: string): Promise<void> {
  await withStore('readwrite', (s) => s.delete(id));
}
