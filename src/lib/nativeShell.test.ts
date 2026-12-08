import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAutostart, getShellInfo, hasNativeFiles, resetShellInfoCache, setAutostart } from './nativeShell';

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe('getShellInfo', () => {
  beforeEach(() => resetShellInfoCache());

  it('tauri: shell alanı ve özellikler okunur', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: ['nativeFiles', 'autostart'] }));
    const info = await getShellInfo(f as unknown as typeof fetch);
    expect(info).toEqual({ shell: 'tauri', features: ['nativeFiles', 'autostart'] });
    expect(hasNativeFiles(info)).toBe(true);
  });

  it('eski başlatıcı: shell alanı yok -> launcher', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono', version: '1.4.0' }));
    const info = await getShellInfo(f as unknown as typeof fetch);
    expect(info).toEqual({ shell: 'launcher', features: [] });
    expect(hasNativeFiles(info)).toBe(false);
  });

  it('tarayıcı: health yok, hata ya da başka uygulama -> browser', async () => {
    for (const f of [
      vi.fn().mockResolvedValue(jsonResponse({}, false)),
      vi.fn().mockRejectedValue(new Error('network')),
      vi.fn().mockResolvedValue(jsonResponse({ app: 'other', shell: 'tauri' })),
    ]) {
      resetShellInfoCache();
      expect(await getShellInfo(f as unknown as typeof fetch)).toEqual({ shell: 'browser', features: [] });
    }
  });

  it('sonuç önbelleğe alınır', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: [] }));
    await getShellInfo(f as unknown as typeof fetch);
    await getShellInfo(f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('autostart helpers', () => {
  it('okur ve yazar', async () => {
    const get = vi.fn().mockResolvedValue(jsonResponse({ enabled: true }));
    expect(await getAutostart(get as unknown as typeof fetch)).toBe(true);
    const post = vi.fn().mockResolvedValue({ ok: true });
    expect(await setAutostart(false, post as unknown as typeof fetch)).toBe(true);
    expect(post).toHaveBeenCalledWith('/api/app/autostart', expect.objectContaining({ method: 'POST', body: '{"enabled":false}' }));
    const fail = vi.fn().mockRejectedValue(new Error('x'));
    expect(await getAutostart(fail as unknown as typeof fetch)).toBeNull();
    expect(await setAutostart(true, fail as unknown as typeof fetch)).toBe(false);
  });
});
