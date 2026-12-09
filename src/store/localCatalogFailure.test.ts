import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../lib/localCatalogDb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/localCatalogDb')>();
  return {
    ...actual,
    loadLocalCatalogStateStrict: vi.fn(async () => {
      throw new Error('idb');
    }),
    saveLocalCatalogState: vi.fn(async () => true),
  };
});

import { usePlayerStore } from './playerStore';
import { runtime } from './player/runtime';
import { loadLocalCatalogStateStrict, saveLocalCatalogState } from '../lib/localCatalogDb';

describe('katalog okuma hatası', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    vi.mocked(saveLocalCatalogState).mockClear();
    runtime.catalogLoadFailed = false;
    runtime.catalogLoadFailedToastAt = 0;
    runtime.catalogRetryAt = 0;
    runtime.catalogRetryInFlight = false;
  });

  it('hydrate hata verirse sonraki kayıtlar yapılmaz', async () => {
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(runtime.catalogLoadFailed).toBe(true);
    usePlayerStore.getState().createLocalPlaylist('Liste');
    expect(saveLocalCatalogState).not.toHaveBeenCalled();
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('okunamadı'))).toBe(true);
  });

  it('persist 30 sn sonra yeniden okumayı dener; başarıda bayrak düşer ve kaydeder', async () => {
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(runtime.catalogLoadFailed).toBe(true);
    const strict = vi.mocked(loadLocalCatalogStateStrict);
    strict.mockClear();
    // Yalnız Date sahte: vi.waitFor gerçek zamanlayıcılarla çalışmaya devam eder.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.advanceTimersByTime(29_000);
    usePlayerStore.getState().createLocalPlaylist('Bellekte');
    expect(strict).not.toHaveBeenCalled(); // 30 sn dolmadı

    vi.advanceTimersByTime(2_000);
    strict.mockResolvedValueOnce({
      folders: [],
      playlists: [{ id: 'disk-pl', name: 'Diskten', folderId: null, trackIds: [], createdAt: 1, updatedAt: 1 }],
      likedIds: ['x'],
    });
    usePlayerStore.getState().createLocalPlaylist('Ikinci');
    expect(strict).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(runtime.catalogLoadFailed).toBe(false));
    await vi.waitFor(() => expect(saveLocalCatalogState).toHaveBeenCalled());
    const names = usePlayerStore.getState().localPlaylists.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['Diskten', 'Bellekte', 'Ikinci']));
    strict.mockImplementation(async () => {
      throw new Error('idb');
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
});
