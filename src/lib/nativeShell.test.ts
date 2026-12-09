import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  getAutostart,
  getShellInfo,
  hasNativeFiles,
  isShellInfoDefinitive,
  peekShellInfo,
  resetShellInfoCache,
  setAutostart,
  useShellInfo,
} from './nativeShell';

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

  it('tarayıcı: health yok (404) ya da başka uygulama -> browser, önbelleğe alınır', async () => {
    for (const f of [
      vi.fn().mockResolvedValue(jsonResponse({}, false)),
      vi.fn().mockResolvedValue(jsonResponse({ app: 'other', shell: 'tauri' })),
    ]) {
      resetShellInfoCache();
      expect(await getShellInfo(f as unknown as typeof fetch)).toEqual({ shell: 'browser', features: [] });
      await getShellInfo(f as unknown as typeof fetch);
      expect(f).toHaveBeenCalledTimes(1);
    }
  });

  it('sonuç önbelleğe alınır', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: [] }));
    await getShellInfo(f as unknown as typeof fetch);
    await getShellInfo(f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('getShellInfo ağ hatası', () => {
  beforeEach(() => {
    resetShellInfoCache();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('3 kez yeniden dener, hâlâ hata ise browser döner ama önbelleğe almaz', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    const p = getShellInfo(f as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(150 + 400 + 800);
    expect(await p).toEqual({ shell: 'browser', features: [] });
    expect(f).toHaveBeenCalledTimes(4);
    expect(peekShellInfo()).toBeNull();

    await vi.advanceTimersByTimeAsync(10_000);
    f.mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: ['nativeFiles'] }));
    const info = await getShellInfo(f as unknown as typeof fetch);
    expect(info.shell).toBe('tauri');
    expect(peekShellInfo()?.shell).toBe('tauri');
  });

  it('geçici hatadan sonra yeniden denemede başarılı olursa doğru modu döner', async () => {
    const f = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(jsonResponse({ app: 'tono' }));
    const p = getShellInfo(f as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(150);
    expect(await p).toEqual({ shell: 'launcher', features: [] });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('5xx de geçici sayılır', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) })
      .mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: [] }));
    const p = getShellInfo(f as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(150);
    expect((await p).shell).toBe('tauri');
  });

  it('başarısız sonuç 10 sn boyunca browser olarak yeniden kullanılır, sonra tekrar denenir', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    const p = getShellInfo(f as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(1350);
    await p;
    expect(f).toHaveBeenCalledTimes(4);
    expect(await getShellInfo(f as unknown as typeof fetch)).toEqual({ shell: 'browser', features: [] });
    expect(f).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(10_000);
    f.mockResolvedValue(jsonResponse({ app: 'tono' }));
    expect((await getShellInfo(f as unknown as typeof fetch)).shell).toBe('launcher');
  });

  it('eşzamanlı çağrılar aynı isteği paylaşır', async () => {
    const f = vi.fn().mockResolvedValue(jsonResponse({ app: 'tono' }));
    const [a, b] = await Promise.all([
      getShellInfo(f as unknown as typeof fetch),
      getShellInfo(f as unknown as typeof fetch),
    ]);
    expect(a).toBe(b);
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

describe('useShellInfo yeniden deneme', () => {
  const origFetch = globalThis.fetch;
  beforeEach(() => {
    resetShellInfoCache();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = origFetch;
  });

  it('geçici hatadan sonra kesin sonuç gelince state güncellenir', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    globalThis.fetch = f as unknown as typeof fetch;
    const { result } = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350);
    });
    expect(result.current).toEqual({ shell: 'browser', features: [] });
    expect(isShellInfoDefinitive()).toBe(false);

    f.mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: ['nativeFiles'] }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_100);
    });
    expect(result.current?.shell).toBe('tauri');
    expect(isShellInfoDefinitive()).toBe(true);
    const calls = f.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(f.mock.calls.length).toBe(calls);
  });

  it('5 hızlı denemeden sonra 60 sn aralıkla sürer ve sonunda kesin sonucu alır', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    globalThis.fetch = f as unknown as typeof fetch;
    const { result } = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350 + 5 * (10_100 + 1350));
    });
    expect(f).toHaveBeenCalledTimes(4 * 6);
    const first = result.current;
    f.mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: ['nativeFiles'] }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_100);
    });
    expect(result.current?.shell).toBe('tauri');
    expect(result.current).not.toBe(first);
  });

  it('kesin olmayan aynı sonuçta nesneyi korur (gereksiz render yok)', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    globalThis.fetch = f as unknown as typeof fetch;
    const { result } = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350);
    });
    const first = result.current;
    expect(first?.shell).toBe('browser');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_100 + 1350);
    });
    expect(result.current).toBe(first);
  });

  it('online ve visibilitychange olaylarında hemen yeniden dener; unmount dinleyicileri kaldırır', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    globalThis.fetch = f as unknown as typeof fetch;
    const { result, unmount } = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350);
    });
    f.mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: ['nativeFiles'] }));
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current?.shell).toBe('tauri');

    unmount();
    resetShellInfoCache();
    f.mockClear();
    f.mockRejectedValue(new Error('network'));
    const second = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350);
    });
    f.mockClear();
    f.mockResolvedValue(jsonResponse({ app: 'tono', shell: 'tauri', features: [] }));
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(f).toHaveBeenCalledTimes(1);
    expect(second.result.current?.shell).toBe('tauri');
    second.unmount();
    f.mockClear();
    resetShellInfoCache();
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(f).not.toHaveBeenCalled();
  });

  it('unmount zamanlayıcıyı temizler', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network'));
    globalThis.fetch = f as unknown as typeof fetch;
    const { unmount } = renderHook(() => useShellInfo());
    const second = renderHook(() => useShellInfo());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1350);
    });
    const afterFirst = f.mock.calls.length;
    second.unmount();
    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(f.mock.calls.length).toBe(afterFirst);
  });
});
