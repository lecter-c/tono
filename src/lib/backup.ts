import {
  getAllTrackMeta,
  loadLocalCatalogState,
  saveLocalCatalogState,
  saveTrackMeta,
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
  saveCatalog?: (state: PersistedLocalCatalogState) => Promise<void>;
  loadMeta?: () => Promise<Record<string, LocalTrackMeta>>;
  saveMeta?: (meta: LocalTrackMeta) => Promise<void>;
}

const isKey = (k: string): k is BackupKey => (BACKUP_STORAGE_KEYS as readonly string[]).includes(k);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export async function createBackup(deps: BackupDeps = {}): Promise<TonoBackup> {
  const storage = deps.storage ?? localStorage;
  const loadCatalog = deps.loadCatalog ?? loadLocalCatalogState;
  const loadMeta = deps.loadMeta ?? getAllTrackMeta;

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
  }

  let trackMeta: TonoBackup['trackMeta'] = null;
  try {
    trackMeta = (await loadMeta()) as Record<string, unknown>;
  } catch {
    trackMeta = null;
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    storage: data,
    localCatalog,
    trackMeta,
  };
}

export function parseBackup(raw: string): { ok: true; backup: TonoBackup } | { ok: false; error: string } {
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

  let localCatalog: TonoBackup['localCatalog'] = null;
  const c = parsed.localCatalog;
  if (isRecord(c) && Array.isArray(c.folders) && Array.isArray(c.playlists) && Array.isArray(c.likedIds) && c.likedIds.every((x) => typeof x === 'string')) {
    localCatalog = { folders: c.folders, playlists: c.playlists, likedIds: c.likedIds as string[] };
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
  };
}

export async function restoreBackup(backup: TonoBackup, deps: BackupDeps = {}): Promise<void> {
  const storage = deps.storage ?? localStorage;
  const saveCatalog = deps.saveCatalog ?? saveLocalCatalogState;
  const saveMeta = deps.saveMeta ?? saveTrackMeta;

  for (const key of BACKUP_STORAGE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(backup.storage, key) && backup.storage[key] !== undefined) {
      storage.setItem(key, JSON.stringify(backup.storage[key]));
    }
  }

  if (backup.localCatalog) {
    await saveCatalog(backup.localCatalog as PersistedLocalCatalogState);
  }

  if (backup.trackMeta) {
    for (const meta of Object.values(backup.trackMeta)) {
      if (isRecord(meta) && typeof meta.id === 'string') {
        await saveMeta(meta as unknown as LocalTrackMeta);
      }
    }
  }
}

export function backupFileName(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `tono-yedek-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.json`;
}
