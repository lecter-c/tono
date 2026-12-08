import { useEffect, useState } from 'react';

export type ShellKind = 'tauri' | 'launcher' | 'browser';

export interface ShellInfo {
  shell: ShellKind;
  features: string[];
}

let cached: Promise<ShellInfo> | null = null;
let resolved: ShellInfo | null = null;

async function detect(fetchImpl: typeof fetch): Promise<ShellInfo> {
  try {
    const res = await fetchImpl('/api/health');
    if (!res.ok) return { shell: 'browser', features: [] };
    const body = (await res.json()) as { app?: unknown; shell?: unknown; features?: unknown } | null;
    if (!body || typeof body !== 'object' || body.app !== 'tono') return { shell: 'browser', features: [] };
    if (body.shell === 'tauri') {
      const features = Array.isArray(body.features)
        ? body.features.filter((f): f is string => typeof f === 'string')
        : [];
      return { shell: 'tauri', features };
    }
    return { shell: 'launcher', features: [] };
  } catch {
    return { shell: 'browser', features: [] };
  }
}

/** Which host serves the page (cached). No `/api/health` -> browser; no `shell` field -> old launcher. */
export function getShellInfo(fetchImpl: typeof fetch = fetch): Promise<ShellInfo> {
  if (!cached) {
    cached = detect(fetchImpl).then((info) => {
      resolved = info;
      return info;
    });
  }
  return cached;
}

/** Synchronous view of the detection result (null until `getShellInfo` resolved). */
export function peekShellInfo(): ShellInfo | null {
  return resolved;
}

export function resetShellInfoCache(): void {
  cached = null;
  resolved = null;
}

export function hasNativeFiles(info: ShellInfo | null | undefined): boolean {
  return Boolean(info && info.shell === 'tauri' && info.features.includes('nativeFiles'));
}

/** React hook: null while detecting. */
export function useShellInfo(): ShellInfo | null {
  const [info, setInfo] = useState<ShellInfo | null>(resolved);
  useEffect(() => {
    let alive = true;
    void getShellInfo().then((res) => {
      if (alive) setInfo(res);
    });
    return () => {
      alive = false;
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
