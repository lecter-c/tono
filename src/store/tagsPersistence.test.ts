import { beforeEach, describe, expect, it, vi } from 'vitest';

const records: unknown[] = [];

vi.mock('../lib/localCatalogDb', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/localCatalogDb')>();
  return {
    ...actual,
    loadLocalCatalogStateStrict: vi.fn(async () => null),
    loadLocalTrackRecords: vi.fn(async () => records),
    getSavedDirectoryHandleEntries: vi.fn(async () => []),
    saveLocalTrackRecords: vi.fn(async (r: unknown[]) => ({ saved: r.length, quotaExceeded: false })),
    saveLocalCatalogState: vi.fn(async () => true),
  };
});

vi.mock('../lib/audioTags', () => ({
  readAudioTags: vi.fn(async () => ({ title: '', artist: '', album: '' })),
  probeDurationMs: vi.fn(async () => 0),
}));

import { usePlayerStore } from './playerStore';
import { saveLocalTrackRecords } from '../lib/localCatalogDb';
import { readAudioTags } from '../lib/audioTags';
import type { StoredLocalTrackRecord } from '../lib/localCatalogDb';

function rec(id: string, extra: Partial<StoredLocalTrackRecord>): StoredLocalTrackRecord {
  return {
    id,
    name: id,
    artist: 'Sanatçı',
    durationMs: 100_000,
    folderId: null,
    file: new Blob(['x'], { type: 'audio/mpeg' }),
    ...extra,
  };
}

describe('etiket bilgisi kalıcılığı', () => {
  beforeEach(() => {
    records.length = 0;
    vi.mocked(saveLocalTrackRecords).mockClear();
    vi.mocked(readAudioTags).mockClear();
    usePlayerStore.getState().resetToDemo();
    usePlayerStore.setState({ localTracks: [] });
    let n = 0;
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => `blob:mock-${++n}`;
    (URL as unknown as { revokeObjectURL: (u: string) => void }).revokeObjectURL = () => {};
    vi.stubGlobal('fetch', vi.fn(async () => ({ blob: async () => new Blob(['x']) }) as unknown as Response));
  });

  it('albümlü ve tagsResolved kayıt geri yüklenir, zenginleştirme kuyruğuna girmez', async () => {
    records.push(rec('r1', { album: 'Albüm', tagsResolved: true }));
    await usePlayerStore.getState().hydrateLocalCatalog();
    const t = usePlayerStore.getState().localTracks.find((x) => x.id === 'r1')!;
    expect(t.album).toBe('Albüm');
    expect(t.tagsResolved).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(readAudioTags).not.toHaveBeenCalled();
  });

  it('eski kayıt (alan yok, sanatçı ve süre var) çözülmüş sayılır, kuyruğa girmez', async () => {
    records.push(rec('r2', {}));
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(usePlayerStore.getState().localTracks.find((x) => x.id === 'r2')!.tagsResolved).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(readAudioTags).not.toHaveBeenCalled();
  });

  it('eski kayıt sanatçısız/süresizse yeniden zenginleştirilir', async () => {
    records.push(rec('r2b', { durationMs: 0 }));
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(usePlayerStore.getState().localTracks.find((x) => x.id === 'r2b')!.tagsResolved).toBe(false);
    await vi.waitFor(() => expect(readAudioTags).toHaveBeenCalledTimes(1));
  });

  it('okuma hatasında tagsResolved kalıcı kayda yazılmaz', async () => {
    vi.mocked(readAudioTags).mockRejectedValueOnce(new Error('boom'));
    records.push(rec('r4', { artist: 'Yerel Ses Dosyası' }));
    await usePlayerStore.getState().hydrateLocalCatalog();
    await vi.waitFor(() =>
      expect(usePlayerStore.getState().localTracks.find((x) => x.id === 'r4')!.tagsResolved).toBe(true)
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(saveLocalTrackRecords).not.toHaveBeenCalled();
  });

  it('hydrate sırasında eklenen klasör korunur', async () => {
    const { loadLocalTrackRecords } = await import('../lib/localCatalogDb');
    vi.mocked(loadLocalTrackRecords).mockImplementationOnce(async () => {
      usePlayerStore.setState({
        localFolders: [{ id: 'f-new', name: 'Yeni', parentId: null, kind: 'virtual', createdAt: 1 } as never],
      });
      return records as never;
    });
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(usePlayerStore.getState().localFolders.some((f) => f.id === 'f-new')).toBe(true);
  });

  it('etiketsiz dosya zenginleştirilince tagsResolved true kaydedilir', async () => {
    records.push(rec('r3', { artist: 'Yerel Ses Dosyası' }));
    await usePlayerStore.getState().hydrateLocalCatalog();
    await vi.waitFor(() => expect(saveLocalTrackRecords).toHaveBeenCalled());
    const saved = vi.mocked(saveLocalTrackRecords).mock.calls[0][0] as StoredLocalTrackRecord[];
    const r = saved.find((x) => x.id === 'r3')!;
    expect(r.artist).toBe('Yerel Ses Dosyası');
    expect(r.tagsResolved).toBe(true);
  });
});
