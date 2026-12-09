import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let restoreCb: (() => void) | undefined;
vi.mock('../lib/backup', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/backup')>();
  return {
    ...actual,
    listenForRestore: (cb?: () => void) => {
      restoreCb = cb;
    },
  };
});

import { usePlayerStore } from './playerStore';
import { runtime } from './player/runtime';

describe('geri yükleme bildirimi ve temizleme', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    runtime.catalogLoadFailed = false;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('çalarken mesaj gelirse reload yok; durunca bir kez reload', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    await usePlayerStore.getState().hydrateLocalCatalog();
    runtime.catalogLoadFailed = false;
    vi.useFakeTimers();
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: true } }));
    restoreCb!();
    restoreCb!();
    expect(reload).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('Çalma durunca'))).toBe(true);
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: false } }));
    expect(reload).not.toHaveBeenCalled(); // 2 sn bekleme
    vi.advanceTimersByTime(2_000);
    expect(reload).toHaveBeenCalledTimes(1);
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: true } }));
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: false } }));
    vi.advanceTimersByTime(5_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('duraklama 2 sn dolmadan biterse reload iptal olur', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    await usePlayerStore.getState().hydrateLocalCatalog();
    runtime.catalogLoadFailed = false;
    vi.useFakeTimers();
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: true } }));
    restoreCb!();
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: false } }));
    vi.advanceTimersByTime(1_000);
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: true } }));
    vi.advanceTimersByTime(10_000);
    expect(reload).not.toHaveBeenCalled();
    // sonunda gerçekten durunca bir kez reload
    usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: false } }));
    vi.advanceTimersByTime(2_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('katalog okunamıyorsa clearLocalTracks temizlemez ve uyarır', () => {
    runtime.catalogLoadFailed = true;
    usePlayerStore.setState({ localFolders: [{ id: 'f', name: 'F', parentId: null, createdAt: 1 } as never] });
    usePlayerStore.getState().clearLocalTracks();
    expect(usePlayerStore.getState().localFolders).toHaveLength(1);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('temizleme güvenli değil'))).toBe(true);
  });
});
