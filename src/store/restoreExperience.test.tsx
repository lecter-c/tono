import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('../lib/localCatalogDb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/localCatalogDb')>();
  return {
    ...actual,
    loadLocalCatalogStateStrict: vi.fn(async () => null),
    loadLocalTrackRecords: vi.fn(async () => []),
    getSavedDirectoryHandleEntries: vi.fn(async () => []),
    saveLocalCatalogState: vi.fn(async () => true),
  };
});

import { usePlayerStore } from './playerStore';
import { runtime } from './player/runtime';
import { RESTORE_MARKER_KEY } from '../lib/backup';
import { LocalCatalogSidebar } from '../components/library/LocalCatalogSidebar';
import { loadLocalCatalogStateStrict, saveLocalCatalogState } from '../lib/localCatalogDb';

const track = (id: string) => ({ id, uri: `local:track:${id}`, name: id, artist: 'a', durationMs: 1000, isLocal: true }) as never;

describe('yedek geri yükleme deneyimi', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    runtime.catalogLoadFailed = false;
    runtime.restorePending = false;
    localStorage.removeItem(RESTORE_MARKER_KEY);
    vi.mocked(saveLocalCatalogState).mockClear();
  });

  it('çalma listesi rozeti kütüphanede bulunan parça sayısını gösterir', () => {
    usePlayerStore.setState({
      localTracks: [track('a'), track('b')],
      localPlaylists: [{ id: 'pl1', name: 'Liste', folderId: null, trackIds: ['a', 'b', 'x', 'y', 'z'], createdAt: 1, updatedAt: 1 }],
    });
    render(<LocalCatalogSidebar smartLongOnly={false} onToggleSmartLong={() => {}} />);
    const badge = screen.getByTitle('3 parça bu cihazda yok');
    expect(badge.textContent).toContain('2');
    expect(badge.textContent).toContain('3 eksik');
  });

  it('tutamacı olmayan disk klasörü needsReconnect olur', async () => {
    vi.mocked(loadLocalCatalogStateStrict).mockResolvedValueOnce({
      folders: [{ id: 'local-dir-k1', name: 'Müzik', parentId: null, kind: 'disk', dirHandleKey: 'k1', needsReconnect: false, createdAt: 1 }],
      playlists: [],
      likedIds: [],
    });
    await usePlayerStore.getState().hydrateLocalCatalog();
    const f = usePlayerStore.getState().localFolders.find((x) => x.id === 'local-dir-k1');
    expect(f?.needsReconnect).toBe(true);
  });

  it('restore işaretiyle hydrate eksik parça toastını bir kez gösterir', async () => {
    const catalog = {
      folders: [],
      playlists: [{ id: 'pl1', name: 'L', folderId: null, trackIds: ['x', 'y'], createdAt: 1, updatedAt: 1 }],
      likedIds: ['z'],
    };
    localStorage.setItem(RESTORE_MARKER_KEY, '1');
    vi.mocked(loadLocalCatalogStateStrict).mockResolvedValueOnce(catalog);
    await usePlayerStore.getState().hydrateLocalCatalog();
    const hit = () => usePlayerStore.getState().toasts.filter((t) => t.message.includes('Yedekteki 3 parça'));
    expect(hit()).toHaveLength(1);
    expect(localStorage.getItem(RESTORE_MARKER_KEY)).toBeNull();

    usePlayerStore.setState({ toasts: [] });
    vi.mocked(loadLocalCatalogStateStrict).mockResolvedValueOnce(catalog);
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(hit()).toHaveLength(0);
  });

  it('restorePending iken persist hiçbir şey yazmaz', () => {
    runtime.restorePending = true;
    usePlayerStore.getState().createLocalPlaylist('Liste');
    expect(saveLocalCatalogState).not.toHaveBeenCalled();
    runtime.restorePending = false;
    usePlayerStore.getState().createLocalPlaylist('Liste 2');
    expect(saveLocalCatalogState).toHaveBeenCalled();
  });
});
