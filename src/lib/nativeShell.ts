import { useEffect, useState } from 'react';

export type ShellKind = 'tauri' | 'launcher' | 'browser';

export interface ShellInfo {
  shell: ShellKind;
  features: string[];
}

let cached: Promise<ShellInfo> | null = null;
let resolved: ShellInfo | null = null;
let negativeUntil = 0;

const BROWSER: ShellInfo = { shell: 'browser', features: [] };
const RETRY_DELAYS_MS = [150, 400, 800];
/** A failed (transient) detection is reused as `browser` for this long so later calls do not each pay the retries. */
const NEGATIVE_TTL_MS = 10_000;

const MAX_HOOK_RETRIES = 5;
/** After the fast retries are used up, keep probing at this slower interval until a definitive answer. */
const SLOW_RETRY_MS = 60_000;

interface Detection {
  info: ShellInfo;
  /** false when the failure was transient (network error / 5xx) and must not be cached. */
  definitive: boolean;
}

async function detectOnce(fetchImpl: typeof fetch): Promise<Detection> {
  let res: Response;
  try {
    res = await fetchImpl('/api/health');
  } catch {
    return { info: { ...BROWSER }, definitive: false };
  }
  if (typeof res.status === 'number' && res.status >= 500) return { info: { ...BROWSER }, definitive: false };
  if (!res.ok) return { info: { ...BROWSER }, definitive: true };
  let body: { app?: unknown; shell?: unknown; features?: unknown } | null;
  try {
    body = (await res.json()) as typeof body;
  } catch {
    return { info: { ...BROWSER }, definitive: true };
  }
  if (!body || typeof body !== 'object' || body.app !== 'tono') return { info: { ...BROWSER }, definitive: true };
  if (body.shell === 'tauri') {
    const features = Array.isArray(body.features)
      ? body.features.filter((f): f is string => typeof f === 'string')
      : [];
    return { info: { shell: 'tauri', features }, definitive: true };
  }
  return { info: { shell: 'launcher', features: [] }, definitive: true };
}

async function detect(fetchImpl: typeof fetch): Promise<Detection> {
  let last = await detectOnce(fetchImpl);
  for (const delay of RETRY_DELAYS_MS) {
    if (last.definitive) return last;
    await new Promise<void>((r) => setTimeout(r, delay));
    last = await detectOnce(fetchImpl);
  }
  return last;
}

/**
 * Which host serves the page. No `/api/health` -> browser; no `shell` field -> old launcher.
 * Only definitive answers are cached permanently; a transient failure resolves to `browser` and is reused for a short TTL, then retried.
 * Concurrent calls share one in-flight request.
 */
export function getShellInfo(fetchImpl: typeof fetch = fetch): Promise<ShellInfo> {
  if (!cached && negativeUntil > Date.now()) return Promise.resolve({ ...BROWSER });
  if (!cached) {
    const p: Promise<ShellInfo> = detect(fetchImpl).then((d) => {
      if (d.definitive) {
        resolved = d.info;
      } else {
        negativeUntil = Date.now() + NEGATIVE_TTL_MS;
        if (cached === p) cached = null;
      }
      return d.info;
    });
    cached = p;
  }
  return cached;
}

/** Synchronous view of the detection result (null until `getShellInfo` resolved). */
export function peekShellInfo(): ShellInfo | null {
  return resolved;
}

/** True once a definitive detection result exists (false after a transient failure). */
export function isShellInfoDefinitive(): boolean {
  return resolved !== null;
}

/** Drops the short "transient failure" window so the next `getShellInfo` call really re-probes. */
export function clearNegativeShellCache(): void {
  negativeUntil = 0;
}

export function resetShellInfoCache(): void {
  cached = null;
  resolved = null;
  negativeUntil = 0;
}

export function hasNativeFiles(info: ShellInfo | null | undefined): boolean {
  return Boolean(info && info.shell === 'tauri' && info.features.includes('nativeFiles'));
}

/** React hook: null while detecting. */
export function useShellInfo(): ShellInfo | null {
  const [info, setInfo] = useState<ShellInfo | null>(resolved);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    let last: ShellInfo | null = resolved;
    const clearTimer = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };
    const run = () => {
      timer = null;
      void getShellInfo().then((res) => {
        if (!alive) return;
        const definitive = isShellInfoDefinitive();
        // Keep the previous object for an unchanged, still-tentative result to avoid needless renders.
        if (definitive || !last || last.shell !== res.shell) {
          last = res;
          setInfo(res);
        }
        if (!definitive) {
          clearTimer();
          const delay = attempts < MAX_HOOK_RETRIES ? NEGATIVE_TTL_MS + 100 : SLOW_RETRY_MS;
          attempts += 1;
          timer = setTimeout(run, delay);
        }
      });
    };
    const retryNow = () => {
      if (!alive || isShellInfoDefinitive()) return;
      clearTimer();
      clearNegativeShellCache();
      run();
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') retryNow();
    };
    window.addEventListener('online', retryNow);
    document.addEventListener('visibilitychange', onVisibility);
    run();
    return () => {
      alive = false;
      clearTimer();
      window.removeEventListener('online', retryNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return info;
}

export async function getAutostart(fetchImpl: typeof fetch = fetch): Promise<boolean | null> {
  try {
    const res = await fetchImpl('/api/app/autostart');
    if (!res.ok) return null;
    const body = (await res.json()) as { enabled?: unknown } | null;
    return Boolean(body && body.enabled === true);
  } catch {
    return null;
  }
}

export async function setAutostart(enabled: boolean, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl('/api/app/autostart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
