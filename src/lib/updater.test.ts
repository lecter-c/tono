import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyUpdate, checkForUpdate, compareSemver, updateCopy, waitForUpdatedLauncher } from './updater';

describe('updater', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('compares semver strings accurately including v-prefixes and multi-digit segments', () => {
    expect(compareSemver('1.0.0', 'v1.0.0')).toBe(0);
    expect(compareSemver('v1.0.1', '1.0.0')).toBe(1);
    expect(compareSemver('1.2.0', '1.10.0')).toBe(-1);
    expect(compareSemver('v2.0.0', 'v1.9.9')).toBe(1);
  });

  it('returns null silently when launcher endpoint is unavailable or non-JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'text/html' }),
      })
    );
    expect(await checkForUpdate()).toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await checkForUpdate()).toBeNull();
  });

  it('parses update metadata when Tono launcher reports a newer release', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          currentVersion: '1.0.0',
          latestVersion: '1.2.0',
          updateAvailable: true,
          releaseUrl: 'https://github.com/owner/tono/releases/tag/v1.2.0',
        }),
      })
    );
    const status = await checkForUpdate();
    expect(status?.updateAvailable).toBe(true);
    expect(status?.latestVersion).toBe('1.2.0');
  });

  it('polls /api/health until the newly launched version responds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('restarting'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ app: 'tono', version: '1.1.0' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ app: 'tono', version: '1.2.1' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const ready = await waitForUpdatedLauncher('1.2.1', { timeoutMs: 500, intervalMs: 5 });
    expect(ready).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns false when updated launcher does not respond before timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    const ready = await waitForUpdatedLauncher('1.2.1', { timeoutMs: 30, intervalMs: 5 });
    expect(ready).toBe(false);
  });

  it('Tauri: kopya "indir ve yeniden başlat" der, launcher eski metni korur', () => {
    expect(updateCopy('tauri', '1.5.0').title).toBe('Tono v1.5.0 sürümünü indir ve yeniden başlat');
    expect(updateCopy('launcher', '1.5.0').title).toBe('Tono v1.5.0 sürümüne güncelle');
  });

  it('Tauri: applyUpdate başarıda ok, hatada JSON error alanını döndürür', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
    expect(await applyUpdate()).toEqual({ ok: true });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => JSON.stringify({ ok: false, error: 'Güncelleme indirilemedi' }),
      })
    );
    expect(await applyUpdate()).toEqual({ ok: false, error: 'Güncelleme indirilemedi' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 400, text: async () => 'düz metin' }));
    expect(await applyUpdate()).toEqual({ ok: false, error: 'düz metin' });
  });

  it('applyUpdate yanıt vermezse 10 dk sonra zaman aşımı hatası döner', async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn((_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
          })
        )
      );
      const p = applyUpdate();
      await vi.advanceTimersByTimeAsync(30_001);
      // 30 sn sonra meşru (yavaş) indirme iptal edilmemiş olmalı.
      let settled = false;
      void p.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(0);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      const res = await p;
      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
