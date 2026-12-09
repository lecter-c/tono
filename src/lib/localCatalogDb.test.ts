import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUDIO_EXTENSIONS, loadLocalCatalogStateStrict } from './localCatalogDb';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('openDb', () => {
  it('onblocked → Error ile reddeder', async () => {
    const req: Record<string, unknown> = {};
    vi.stubGlobal('indexedDB', {
      open: () => {
        setTimeout(() => (req.onblocked as () => void)?.(), 0);
        return req;
      },
    });
    await expect(loadLocalCatalogStateStrict()).rejects.toThrow(/engellendi/);
  });

  it('onblocked sonrası gelen onsuccess bağlantıyı kapatır', async () => {
    const close = vi.fn();
    const req: Record<string, unknown> = { result: { close } };
    vi.stubGlobal('indexedDB', {
      open: () => {
        setTimeout(() => (req.onblocked as () => void)?.(), 0);
        return req;
      },
    });
    await expect(loadLocalCatalogStateStrict()).rejects.toThrow(/engellendi/);
    (req.onsuccess as () => void)();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('indexedDB yoksa açık hata verir', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(loadLocalCatalogStateStrict()).rejects.toThrow('IndexedDB kullanılamıyor');
  });

  it('8 sn zaman aşımında reddeder; sonradan gelen bağlantıyı kapatır', async () => {
    vi.useFakeTimers();
    const close = vi.fn();
    const req: Record<string, unknown> = { result: { close } };
    vi.stubGlobal('indexedDB', { open: () => req });
    const p = loadLocalCatalogStateStrict();
    const assertion = expect(p).rejects.toThrow(/zaman aşımı/);
    await vi.advanceTimersByTimeAsync(8001);
    await assertion;
    (req.onsuccess as () => void)();
    expect(close).toHaveBeenCalled();
  });

  it('opus uzantısı desteklenir', () => {
    expect(AUDIO_EXTENSIONS).toContain('opus');
  });
});
