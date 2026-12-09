import { beforeEach, describe, expect, it, vi } from 'vitest';

const blobs = new Map<string, Blob>();
vi.mock('../lib/coverImage', () => ({
  newCoverBlobId: () => `id${blobs.size}${Math.random().toString(36).slice(2, 6)}`,
  putCoverBlob: vi.fn(async (id: string, b: Blob) => { blobs.set(id, b); }),
  getCoverBlob: vi.fn(async (id: string) => blobs.get(id) ?? null),
  deleteCoverBlob: vi.fn(async (id: string) => { blobs.delete(id); }),
}));

import { COVER_PREFS_STORAGE_KEY, coverKeyFor, sanitizeCoverPrefs, usePlaylistCoverStore } from './playlistCoverStore';

let n = 0;
beforeEach(() => {
  n = 0;
  blobs.clear();
  usePlaylistCoverStore.getState().revokeAll();
  usePlaylistCoverStore.setState({ prefs: {}, urls: {} });
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => `blob:fake/${n++}`);
  URL.revokeObjectURL = vi.fn();
});

describe('coverKeyFor', () => {
  it('kaynağa göre anahtar üretir', () => {
    expect(coverKeyFor({ id: 'abc', kind: 'spotify' })).toBe('spotify:abc');
    expect(coverKeyFor({ id: 'liked', kind: 'spotify' })).toBe('liked');
    expect(coverKeyFor({ id: 'pl1', kind: 'local' })).toBe('local:pl1');
    expect(coverKeyFor({ id: 'local:all', kind: 'smart' })).toBe('local:all');
  });
});

describe('sanitizeCoverPrefs', () => {
  it('geçersiz anahtar/değerleri atar', () => {
    const out = sanitizeCoverPrefs({ covers: {
      'spotify:a': { kind: 'spotify', url: 'https://i.scdn.co/x' },
      'spotify:b': { kind: 'spotify', url: 'javascript:alert(1)' },
      'bad-key': { kind: 'spotify', url: 'https://x' },
      'local:c': { kind: 'upload', blobId: 'ok_1', updatedAt: 5 },
      'local:d': { kind: 'upload', blobId: '../evil', updatedAt: 5 },
      liked: { kind: 'weird' },
      'local:e': { kind: 'auto' },
    } });
    expect(Object.keys(out).sort()).toEqual(['local:c', 'spotify:a']);
    expect(sanitizeCoverPrefs('x')).toEqual({});
    expect(sanitizeCoverPrefs(null)).toEqual({});
  });
});

describe('usePlaylistCoverStore', () => {
  it('spotify seçimini kaydeder, kalıcılaştırır ve auto\'ya döner', () => {
    const s = usePlaylistCoverStore.getState();
    expect(s.getPref('spotify:a')).toEqual({ kind: 'auto' });
    s.setSpotifyCover('spotify:a', 'https://i.scdn.co/x');
    expect(usePlaylistCoverStore.getState().getPref('spotify:a')).toEqual({ kind: 'spotify', url: 'https://i.scdn.co/x' });
    expect(JSON.parse(localStorage.getItem(COVER_PREFS_STORAGE_KEY)!).covers['spotify:a'].url).toBe('https://i.scdn.co/x');
    usePlaylistCoverStore.getState().resetCover('spotify:a');
    expect(usePlaylistCoverStore.getState().getPref('spotify:a')).toEqual({ kind: 'auto' });
  });

  it('geçersiz url/anahtarı yok sayar', () => {
    usePlaylistCoverStore.getState().setSpotifyCover('spotify:a', 'http://insecure');
    usePlaylistCoverStore.getState().setSpotifyCover('nope', 'https://ok');
    expect(usePlaylistCoverStore.getState().prefs).toEqual({});
  });

  it('yüklemeyi IndexedDB\'ye yazar; değiştirilince eski blob silinir ve URL revoke edilir', async () => {
    const b1 = new Blob(['1']);
    await usePlaylistCoverStore.getState().setUploadCover('local:x', b1);
    const first = usePlaylistCoverStore.getState().prefs['local:x'];
    expect(first.kind).toBe('upload');
    const firstId = (first as { blobId: string }).blobId;
    expect(blobs.has(firstId)).toBe(true);
    expect(usePlaylistCoverStore.getState().urls[firstId]).toMatch(/^blob:/);

    await usePlaylistCoverStore.getState().setUploadCover('local:x', new Blob(['2']));
    expect(blobs.has(firstId)).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(usePlaylistCoverStore.getState().urls[firstId]).toBeUndefined();

    usePlaylistCoverStore.getState().resetCover('local:x');
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(blobs.size).toBe(0);
  });

  it('ensureUrl blob\'u okuyup URL önbellekler (çifte URL yok)', async () => {
    blobs.set('stored1', new Blob(['z']));
    const [a, b] = await Promise.all([usePlaylistCoverStore.getState().ensureUrl('stored1'), usePlaylistCoverStore.getState().ensureUrl('stored1')]);
    expect(a).toBe(b);
    expect(await usePlaylistCoverStore.getState().ensureUrl('missing')).toBeNull();
    usePlaylistCoverStore.getState().revokeAll();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it('storage olayıyla diğer sekmenin tercihlerini yeniden yükler', () => {
    localStorage.setItem(COVER_PREFS_STORAGE_KEY, JSON.stringify({ v: 1, covers: { liked: { kind: 'spotify', url: 'https://x/y' } } }));
    window.dispatchEvent(new StorageEvent('storage', { key: COVER_PREFS_STORAGE_KEY }));
    expect(usePlaylistCoverStore.getState().prefs.liked).toEqual({ kind: 'spotify', url: 'https://x/y' });
  });
});
