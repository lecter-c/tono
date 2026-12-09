import { broadcastRestored, createBackup, parseBackup, restoreBackup } from './backup';

export type WindowModeName = 'chrome' | 'webview';

export interface WindowModeInfo {
  mode: WindowModeName;
  webviewAvailable: boolean;
}

export const MIGRATE_FORMAT = 'tono-migrate';
export const MIGRATE_VERSION = 1;
// pkce_verifier bilerek yok: yalnızca bu iki Spotify anahtarı taşınır.
export const MIGRATE_SPOTIFY_KEYS = ['deck.spotify.tokens.v1', 'deck.spotify.client_id'] as const;

export function isWebViewHost(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as unknown as { chrome?: { webview?: unknown } }).chrome?.webview !== 'undefined';
}

export async function getWindowMode(fetchImpl: typeof fetch = fetch): Promise<WindowModeInfo | null> {
  try {
    const res = await fetchImpl('/api/window/mode');
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<WindowModeInfo> | null;
    if (!body || (body.mode !== 'chrome' && body.mode !== 'webview')) return null;
    return { mode: body.mode, webviewAvailable: Boolean(body.webviewAvailable) };
  } catch {
    return null;
  }
}

export async function buildMigrationPayload(): Promise<string> {
  const spotify: Record<string, string> = {};
  for (const key of MIGRATE_SPOTIFY_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw != null) spotify[key] = raw;
  }
  return JSON.stringify({
    format: MIGRATE_FORMAT,
    version: MIGRATE_VERSION,
    backup: await createBackup(),
    spotify,
  });
}

export async function switchWindowMode(
  target: WindowModeName,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const fail = { ok: false as const, error: 'Pencere değiştirilemedi.' };
  try {
    const payload = await buildMigrationPayload();
    const migrate = await fetchImpl('/api/migrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    if (!migrate.ok) return fail;
    const res = await fetchImpl('/api/window/mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: target }),
    });
    if (res.status === 409) return { ok: false, error: 'Bu bilgisayarda WebView2 bulunamadı.' };
    if (!res.ok) return fail;
  } catch {
    return fail;
  }
  setTimeout(() => {
    try {
      window.close();
    } catch {
      /* Chrome --app penceresi kapanmayabilir */
    }
  }, 1500);
  return { ok: true };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export async function consumeMigration(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl('/api/migrate');
    if (res.status !== 200) return false;
    const payload: unknown = await res.json();
    if (!isRecord(payload) || payload.format !== MIGRATE_FORMAT || payload.version !== MIGRATE_VERSION) return false;
    const parsed = parseBackup(JSON.stringify(payload.backup));
    if (!parsed.ok) return false;
    const spotify = isRecord(payload.spotify) ? payload.spotify : {};
    await restoreBackup(parsed.backup, {}, { broadcast: false });
    for (const key of MIGRATE_SPOTIFY_KEYS) {
      const value = spotify[key];
      if (typeof value === 'string') localStorage.setItem(key, value);
    }
    // Yayın, Spotify anahtarları yazıldıktan sonra: diğer pencereler eksik state görmesin.
    broadcastRestored();
    return true;
  } catch {
    return false;
  }
}

export async function checkSpotifyDrm(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.requestMediaKeySystemAccess !== 'function') return false;
    await navigator.requestMediaKeySystemAccess('com.widevine.alpha', [
      {
        initDataTypes: ['cenc'],
        audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
      },
    ]);
    return true;
  } catch {
    return false;
  }
}
