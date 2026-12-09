import { create } from 'zustand';
import { deleteCoverBlob, getCoverBlob, newCoverBlobId, putCoverBlob } from '../lib/coverImage';

export const COVER_PREFS_STORAGE_KEY = 'tono.playlist.covers.v1';
const MAX_ENTRIES = 500;

export type CoverPref =
  | { kind: 'auto' }
  | { kind: 'spotify'; url: string }
  | { kind: 'upload'; blobId: string; updatedAt: number };

export type CoverPrefMap = Record<string, CoverPref>;

const KEY_RE = /^(liked|(spotify|local):.{1,200})$/;
const BLOB_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Liste kartından kapak anahtarı: spotify:<id> | local:<id> | liked. */
export function coverKeyFor(item: { id: string; kind: 'local' | 'spotify' | 'smart' }): string {
  if (item.kind === 'spotify') return item.id === 'liked' ? 'liked' : `spotify:${item.id}`;
  return item.id.startsWith('local:') ? item.id : `local:${item.id}`;
}

export function sanitizeCoverPref(raw: unknown): CoverPref | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === 'auto') return { kind: 'auto' };
  if (r.kind === 'spotify') {
    if (typeof r.url !== 'string' || r.url.length > 2048 || !r.url.startsWith('https://')) return null;
    return { kind: 'spotify', url: r.url };
  }
  if (r.kind === 'upload') {
    if (typeof r.blobId !== 'string' || !BLOB_ID_RE.test(r.blobId)) return null;
    const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0;
    return { kind: 'upload', blobId: r.blobId, updatedAt };
  }
  return null;
}

export function sanitizeCoverPrefs(raw: unknown): CoverPrefMap {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).covers ?? raw : null;
  if (!src || typeof src !== 'object' || Array.isArray(src)) return {};
  const out: CoverPrefMap = {};
  for (const [key, value] of Object.entries(src as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_ENTRIES) break;
    if (!KEY_RE.test(key)) continue;
    const pref = sanitizeCoverPref(value);
    if (pref && pref.kind !== 'auto') out[key] = pref;
  }
  return out;
}

function loadPersisted(): CoverPrefMap {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(COVER_PREFS_STORAGE_KEY) : null;
    return raw ? sanitizeCoverPrefs(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function persist(covers: CoverPrefMap): void {
  try {
    localStorage.setItem(COVER_PREFS_STORAGE_KEY, JSON.stringify({ v: 1, covers }));
  } catch {
    // Kota hatası yok sayılır.
  }
}

// Object URL önbelleği: blobId → url. Store durumundaki `urls` yalnızca yeniden çizim tetikler.
const urlCache = new Map<string, string>();

function releaseUrl(blobId: string): void {
  const url = urlCache.get(blobId);
  if (url) {
    urlCache.delete(blobId);
    URL.revokeObjectURL(url);
  }
}

interface CoverState {
  prefs: CoverPrefMap;
  /** blobId → object URL (yüklenmiş olanlar). */
  urls: Record<string, string>;
  getPref: (key: string) => CoverPref;
  setSpotifyCover: (key: string, url: string) => void;
  /** Blob'u IndexedDB'ye yazar, sonra tercihi günceller. Depolama hatasında fırlatır. */
  setUploadCover: (key: string, blob: Blob) => Promise<void>;
  resetCover: (key: string) => void;
  /** Kayıtlı blob'u okuyup object URL üretir (önbellekli). */
  ensureUrl: (blobId: string) => Promise<string | null>;
  reloadFromStorage: () => void;
  /** Tüm object URL'leri serbest bırakır. */
  revokeAll: () => void;
}

export const usePlaylistCoverStore = create<CoverState>((set, get) => {
  const syncUrls = () => set({ urls: Object.fromEntries(urlCache) });
  const applyPrefs = (next: CoverPrefMap, prev: CoverPrefMap) => {
    // Artık kullanılmayan yüklemelerin blob'unu ve URL'sini temizle.
    const live = new Set(Object.values(next).flatMap((p) => (p.kind === 'upload' ? [p.blobId] : [])));
    let changed = false;
    for (const p of Object.values(prev)) {
      if (p.kind === 'upload' && !live.has(p.blobId)) {
        releaseUrl(p.blobId);
        changed = true;
        void deleteCoverBlob(p.blobId).catch(() => undefined);
      }
    }
    set({ prefs: next });
    persist(next);
    if (changed) syncUrls();
  };
  return {
    prefs: loadPersisted(),
    urls: {},
    getPref: (key) => get().prefs[key] ?? { kind: 'auto' },
    setSpotifyCover: (key, url) => {
      if (!KEY_RE.test(key)) return;
      const pref = sanitizeCoverPref({ kind: 'spotify', url });
      if (!pref) return;
      const prev = get().prefs;
      applyPrefs({ ...prev, [key]: pref }, prev);
    },
    setUploadCover: async (key, blob) => {
      if (!KEY_RE.test(key)) throw new Error('Geçersiz liste.');
      const blobId = newCoverBlobId();
      await putCoverBlob(blobId, blob);
      urlCache.set(blobId, URL.createObjectURL(blob));
      const prev = get().prefs;
      applyPrefs({ ...prev, [key]: { kind: 'upload', blobId, updatedAt: Date.now() } }, prev);
      syncUrls();
    },
    resetCover: (key) => {
      const prev = get().prefs;
      if (!(key in prev)) return;
      const next = { ...prev };
      delete next[key];
      applyPrefs(next, prev);
    },
    ensureUrl: async (blobId) => {
      const cached = urlCache.get(blobId);
      if (cached) return cached;
      try {
        const blob = await getCoverBlob(blobId);
        if (!blob) return null;
        // Beklerken başka çağrı doldurduysa onu kullan (çifte URL sızıntısı olmasın).
        const again = urlCache.get(blobId);
        if (again) return again;
        const url = URL.createObjectURL(blob);
        urlCache.set(blobId, url);
        syncUrls();
        return url;
      } catch {
        return null;
      }
    },
    reloadFromStorage: () => {
      const next = loadPersisted();
      const live = new Set(Object.values(next).flatMap((p) => (p.kind === 'upload' ? [p.blobId] : [])));
      for (const id of Array.from(urlCache.keys())) if (!live.has(id)) releaseUrl(id);
      set({ prefs: next });
      syncUrls();
    },
    revokeAll: () => {
      for (const id of Array.from(urlCache.keys())) releaseUrl(id);
      syncUrls();
    },
  };
});

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== COVER_PREFS_STORAGE_KEY) return;
    usePlaylistCoverStore.getState().reloadFromStorage();
  });
}
