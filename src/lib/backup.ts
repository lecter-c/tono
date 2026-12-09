import {
  getAllTrackMetaStrict,
  loadLocalCatalogStateStrict,
  sanitizeLocalCatalog,
  saveLocalCatalogState,
  saveTrackMetaBatch,
  type LocalTrackMeta,
  type PersistedLocalCatalogState,
} from './localCatalogDb';

export const BACKUP_FORMAT = 'tono-backup';
export const BACKUP_VERSION = 1;
// Güvenlik: yalnızca bu allowlist yedeğe girer / geri yazılır. Spotify anahtarları asla eklenmez.
export const BACKUP_STORAGE_KEYS = [
  'deck.theme.v2',
  'tono.ui.prefs.v1',
  'tono.zen.prefs.v1',
  'muzik.eq.v1',
  'muzik.midi.mappings.v1',
  'tono.history.v1',
] as const;

/** restoreBackup'ın yazdığı, hydrate'in bir kez okuyup sildiği işaret (yedeğe girmez). */
export const RESTORE_MARKER_KEY = 'tono.restore.marker.v1';

type BackupKey = (typeof BACKUP_STORAGE_KEYS)[number];

export interface TonoBackup {
  format: 'tono-backup';
  version: 1;
  createdAt: string;
  appVersion?: string;
  storage: Partial<Record<BackupKey, unknown>>;
  localCatalog: { folders: unknown[]; playlists: unknown[]; likedIds: string[] } | null;
  trackMeta: Record<string, unknown> | null;
}

export interface BackupDeps {
  storage?: Storage;
  loadCatalog?: () => Promise<PersistedLocalCatalogState | null>;
  saveCatalog?: (state: PersistedLocalCatalogState) => Promise<boolean | void>;
  loadMeta?: () => Promise<Record<string, LocalTrackMeta>>;
  saveMeta?: (meta: LocalTrackMeta) => Promise<boolean | void>;
  saveMetaBatch?: (metas: LocalTrackMeta[]) => Promise<boolean | void>;
}

const LOCAL_WARNING = 'Bazı yerel veriler yedeğe alınamadı.';
const isKey = (k: string): k is BackupKey => (BACKUP_STORAGE_KEYS as readonly string[]).includes(k);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export async function createBackup(deps: BackupDeps = {}): Promise<TonoBackup> {
  return (await createBackupWithWarnings(deps)).backup;
}

export async function createBackupWithWarnings(
  deps: BackupDeps = {}
): Promise<{ backup: TonoBackup; warnings: string[] }> {
  const warnings: string[] = [];
  const storage = deps.storage ?? localStorage;
  const loadCatalog = deps.loadCatalog ?? loadLocalCatalogStateStrict;
  const loadMeta = deps.loadMeta ?? getAllTrackMetaStrict;

  const data: TonoBackup['storage'] = {};
  for (const key of BACKUP_STORAGE_KEYS) {
    const raw = storage.getItem(key);
    if (raw == null) continue;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      /* bozuk değer atlanır */
    }
  }

  let localCatalog: TonoBackup['localCatalog'] = null;
  try {
    const c = await loadCatalog();
    if (c) localCatalog = { folders: c.folders, playlists: c.playlists, likedIds: c.likedIds };
  } catch {
    localCatalog = null;
    warnings.push(LOCAL_WARNING);
  }

  let trackMeta: TonoBackup['trackMeta'] = null;
  try {
    trackMeta = (await loadMeta()) as Record<string, unknown>;
  } catch {
    trackMeta = null;
    if (!warnings.includes(LOCAL_WARNING)) warnings.push(LOCAL_WARNING);
  }

  return {
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      storage: data,
      localCatalog,
      trackMeta,
    },
    warnings,
  };
}

export function parseBackup(raw: string): { ok: true; backup: TonoBackup; warnings: string[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Dosya okunamadı (geçerli JSON değil).' };
  }
  if (!isRecord(parsed) || parsed.format !== BACKUP_FORMAT || parsed.version !== BACKUP_VERSION) {
    return { ok: false, error: 'Bu bir Tono yedeği değil ya da desteklenmeyen sürüm.' };
  }
  if (!isRecord(parsed.storage)) {
    return { ok: false, error: 'Yedek dosyası bozuk (ayar bölümü eksik).' };
  }

  const storage: TonoBackup['storage'] = {};
  for (const [k, v] of Object.entries(parsed.storage)) {
    if (isKey(k)) storage[k] = v;
  }

  const warnings: string[] = [];
  let localCatalog: TonoBackup['localCatalog'] = null;
  const c = parsed.localCatalog;
  if (isRecord(c) && Array.isArray(c.folders) && Array.isArray(c.playlists) && Array.isArray(c.likedIds)) {
    localCatalog = sanitizeLocalCatalog(c);
  } else if (c != null) {
    warnings.push('Yedekteki yerel katalog bölümü bozuk olduğu için atlandı.');
  }

  const trackMeta = isRecord(parsed.trackMeta) ? parsed.trackMeta : null;

  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      ...(typeof parsed.appVersion === 'string' ? { appVersion: parsed.appVersion } : {}),
      storage,
      localCatalog,
      trackMeta,
    },
    warnings,
  };
}

const BACKUP_CHANNEL = 'tono-backup';
const SENDER_ID: string = globalThis.crypto?.randomUUID?.() ?? String(Math.random());

/** Geri yüklemeden sonra diğer Tono pencerelerine haber verir (eski state'i yazmasınlar). */
export function broadcastRestored(): void {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(BACKUP_CHANNEL);
    ch.postMessage({ type: 'restored', sender: SENDER_ID });
    ch.close();
  } catch {
    /* sessizce geç */
  }
}

let restoreChannel: BroadcastChannel | null = null;

/**
 * Başka pencerede geri yükleme olursa `onRestored` çağrılır (verilmezse sayfa yenilenir).
 * Kendi yayınımız yok sayılır. Birden çok çağrı tek dinleyici kurar.
 */
export function listenForRestore(onRestored?: () => void): void {
  try {
    if (restoreChannel || typeof BroadcastChannel === 'undefined') return;
    restoreChannel = new BroadcastChannel(BACKUP_CHANNEL);
    restoreChannel.onmessage = (e: MessageEvent) => {
      const d = e.data as { type?: unknown; sender?: unknown } | null;
      if (!d || d.type !== 'restored' || d.sender === SENDER_ID) return;
      if (onRestored) onRestored();
      else if (typeof location !== 'undefined') location.reload();
    };
  } catch {
    restoreChannel = null;
  }
}

export async function restoreBackup(
  backup: TonoBackup,
  deps: BackupDeps = {},
  opts: { broadcast?: boolean } = {}
): Promise<void> {
  const storage = deps.storage ?? localStorage;
  const saveCatalog = deps.saveCatalog ?? saveLocalCatalogState;
  const saveMetaBatch =
    deps.saveMetaBatch ??
    (deps.saveMeta
      ? async (metas: LocalTrackMeta[]) => {
          for (const m of metas) {
            if ((await deps.saveMeta!(m)) === false) return false;
          }
          return true;
        }
      : saveTrackMetaBatch);

  // Önce IDB (katalog + meta); başarısızsa localStorage'a hiç dokunulmaz.
  if (backup.localCatalog) {
    const ok = await saveCatalog(backup.localCatalog as PersistedLocalCatalogState);
    if (ok === false) throw new Error('Yerel katalog geri yüklenemedi.');
  }

  if (backup.trackMeta) {
    const metas = Object.values(backup.trackMeta).filter(
      (m): m is Record<string, unknown> => isRecord(m) && typeof m.id === 'string'
    ) as unknown as LocalTrackMeta[];
    if (metas.length > 0) {
      const ok = await saveMetaBatch(metas);
      if (ok === false) throw new Error('Yerel katalog geri yüklenemedi.');
    }
  }

  for (const key of BACKUP_STORAGE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(backup.storage, key) && backup.storage[key] !== undefined) {
      storage.setItem(key, JSON.stringify(backup.storage[key]));
    }
  }

  try {
    storage.setItem(RESTORE_MARKER_KEY, String(Date.now()));
  } catch {
    /* işaret yazılamazsa yalnızca bilgi toast'ı atlanır */
  }

  if (opts.broadcast !== false) broadcastRestored();
}

/** Geri yükleme sonrası ilk açılışta true döner ve işareti siler (tek seferlik). */
export function consumeRestoreMarker(storage?: Storage): boolean {
  try {
    const s = storage ?? localStorage;
    if (s.getItem(RESTORE_MARKER_KEY) == null) return false;
    s.removeItem(RESTORE_MARKER_KEY);
    return true;
  } catch {
    return false;
  }
}

export function backupFileName(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `tono-yedek-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.json`;
}
