export interface UpdateStatus {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl?: string;
  downloadUrl?: string;
  releaseNotes?: string;
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

/**
 * Queries the local Tono.exe launcher for GitHub Release updates.
 * Silently returns null when running outside Tono.exe (e.g. vite dev / preview).
 */
export async function checkForUpdate(): Promise<UpdateStatus | null> {
  try {
    const res = await fetch('/api/update/check', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as Partial<UpdateStatus>;
    if (typeof data.currentVersion !== 'string' || typeof data.latestVersion !== 'string') {
      return null;
    }
    return {
      currentVersion: data.currentVersion,
      latestVersion: data.latestVersion,
      updateAvailable:
        typeof data.updateAvailable === 'boolean'
          ? data.updateAvailable
          : compareSemver(data.latestVersion, data.currentVersion) > 0,
      releaseUrl: data.releaseUrl,
      downloadUrl: data.downloadUrl,
      releaseNotes: data.releaseNotes,
    };
  } catch {
    return null;
  }
}

/** UI copy for the update button; the Tauri app downloads, installs and restarts itself. */
export function updateCopy(shell: string | undefined, version: string) {
  if (shell === 'tauri') {
    return {
      title: `Tono v${version} sürümünü indir ve yeniden başlat`,
      downloading: `Tono v${version} indiriliyor; kurulumdan sonra yeniden başlayacak...`,
      installing: 'Güncelleme kuruluyor, Tono birazdan yeniden açılacak...',
    };
  }
  return {
    title: `Tono v${version} sürümüne güncelle`,
    downloading: `Tono v${version} indiriliyor...`,
    installing: 'Güncelleme uygulanıyor, yeni sürüm bekleniyor...',
  };
}

/** Sunucu indirmeyi bitirince yanıt verir; yavaş bağlantıda uzun sürebileceğinden süre geniş tutulur. */
const APPLY_TIMEOUT_MS = 10 * 60_000;

/**
 * Triggers the host's self-update (Tauri: download + passive install + restart;
 * old launcher: Tono.exe swap + relaunch).
 */
export async function applyUpdate(): Promise<{ ok: boolean; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), APPLY_TIMEOUT_MS);
  try {
    const res = await fetch('/api/update/apply', {
      method: 'POST',
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      // Tauri answers failures as `{ ok: false, error }`; the old launcher as plain text.
      let message = text;
      try {
        const parsed = JSON.parse(text) as { error?: unknown };
        if (typeof parsed.error === 'string') message = parsed.error;
      } catch {
        /* plain text */
      }
      return { ok: false, error: message || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    if (controller.signal.aborted) {
      return { ok: false, error: 'Güncelleme isteği zaman aşımına uğradı' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Güncelleme başlatılamadı',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Polls `/api/health` after `/api/update/apply` until the newly spawned Tono.exe
 * reports `version >= expectedVersion`, instead of blindly reloading after a fixed delay.
 */
export async function waitForUpdatedLauncher(
  expectedVersion: string,
  opts: { timeoutMs?: number; intervalMs?: number } = {}
): Promise<boolean> {
  const timeoutMs = opts.timeoutMs ?? 15_000;
  const intervalMs = opts.intervalMs ?? 350;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));
    try {
      const res = await fetch('/api/health', { method: 'GET', cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { app?: string; version?: string };
        if (
          data?.app === 'tono' &&
          typeof data.version === 'string' &&
          (!expectedVersion || compareSemver(data.version, expectedVersion) >= 0)
        ) {
          return true;
        }
      }
    } catch {
      // Launcher is restarting; keep polling until deadline
    }
  }
  return false;
}
