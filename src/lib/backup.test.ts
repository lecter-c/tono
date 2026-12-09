import { afterEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_STORAGE_KEYS, backupFileName, createBackup, createBackupWithWarnings, listenForRestore, parseBackup, restoreBackup } from './backup';

function memStorage(initial: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(initial));
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    key: (i: number) => Array.from(m.keys())[i] ?? null,
    removeItem: (k: string) => { m.delete(k); },
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
  };
}

const catalog = {
  folders: [{ id: 'f1', name: 'F', parentId: null, kind: 'virtual', createdAt: 1 }],
  playlists: [{ id: 'p1', name: 'P', folderId: null, trackIds: ['a'], createdAt: 1, updatedAt: 1 }],
  likedIds: ['a', 'b'],
};
const meta = { t1: { id: 't1', tags: ['x'], playCount: 3, addedAt: 1, durationMs: 100, cues: [] } };

const deps = (storage: Storage) => ({
  storage,
  loadCatalog: async () => catalog as never,
  loadMeta: async () => meta as never,
});

describe('createBackup', () => {
  it('yalnızca allowlist anahtarlarını içerir ve Spotify anahtarlarını dışlar', async () => {
    const s = memStorage({
      'deck.theme.v2': '{"a":1}',
      'tono.ui.prefs.v1': '{"b":2}',
      'deck.spotify.tokens.v1': '{"access":"secret"}',
      'deck.spotify.client_id': '"cid"',
      'deck.spotify.pkce_verifier': '"v"',
      'other.key': '1',
    });
    const b = await createBackup(deps(s));
    expect(Object.keys(b.storage).sort()).toEqual(['deck.theme.v2', 'tono.ui.prefs.v1']);
    expect(JSON.stringify(b)).not.toContain('secret');
    expect(JSON.stringify(b)).not.toContain('spotify');
    for (const k of Object.keys(b.storage)) expect(BACKUP_STORAGE_KEYS).toContain(k);
  });

  it('bozuk JSON değerli anahtarı atlar', async () => {
    const s = memStorage({ 'deck.theme.v2': '{bozuk', 'muzik.eq.v1': '{"ok":true}' });
    const b = await createBackup(deps(s));
    expect(b.storage).toEqual({ 'muzik.eq.v1': { ok: true } });
  });

  it('katalog ve meta ekler; hata durumunda null', async () => {
    const b = await createBackup(deps(memStorage()));
    expect(b.localCatalog).toEqual(catalog);
    expect(b.trackMeta).toEqual(meta);
    const bad = await createBackup({
      storage: memStorage(),
      loadCatalog: async () => { throw new Error('x'); },
      loadMeta: async () => { throw new Error('y'); },
    });
    expect(bad.localCatalog).toBeNull();
    expect(bad.trackMeta).toBeNull();
  });
});

describe('parseBackup', () => {
  const base = { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: null };

  it('hataları döner', () => {
    expect(parseBackup('{{')).toEqual({ ok: false, error: 'Dosya okunamadı (geçerli JSON değil).' });
    const msg = 'Bu bir Tono yedeği değil ya da desteklenmeyen sürüm.';
    expect(parseBackup(JSON.stringify({ ...base, format: 'x' }))).toEqual({ ok: false, error: msg });
    expect(parseBackup(JSON.stringify({ ...base, version: 2 }))).toEqual({ ok: false, error: msg });
    expect(parseBackup('null')).toEqual({ ok: false, error: msg });
    expect(parseBackup(JSON.stringify({ ...base, storage: [] })).ok).toBe(false);
  });

  it('allowlist dışı anahtarları ayıklar', () => {
    const r = parseBackup(JSON.stringify({ ...base, storage: { 'deck.spotify.tokens.v1': { a: 1 }, 'deck.theme.v2': { t: 1 } } }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.backup.storage).toEqual({ 'deck.theme.v2': { t: 1 } });
  });

  it('geçersiz localCatalog null olur', () => {
    for (const lc of [{ folders: 1, playlists: [], likedIds: [] }, 'x']) {
      const r = parseBackup(JSON.stringify({ ...base, localCatalog: lc }));
      expect(r.ok && r.backup.localCatalog).toBeNull();
    }
    const ok = parseBackup(JSON.stringify({ ...base, localCatalog: catalog }));
    expect(ok.ok && ok.backup.localCatalog).toEqual(catalog);
  });
});

describe('parseBackup süzme', () => {
  const base = { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, trackMeta: null };
  it('bozuk playlist öğelerini süzer, likedIds tek tek', () => {
    const lc = {
      folders: [{ id: 'f', name: 'x', kind: 'weird' }, { id: 'f2', name: 'y', kind: 'disk' }],
      playlists: [
        { id: 'p1', name: 'A' },
        { id: 5, name: 'B', trackIds: [] },
        { id: 'p2', name: 'C', trackIds: ['a', 'a', 3, 'b'] },
      ],
      likedIds: ['a', 7, 'b'],
    };
    const r = parseBackup(JSON.stringify({ ...base, localCatalog: lc }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.localCatalog?.folders).toHaveLength(1);
    expect(r.backup.localCatalog?.playlists).toMatchObject([{ id: 'p1', trackIds: [] }, { id: 'p2', trackIds: ['a', 'b'] }]);
    expect(r.backup.localCatalog?.likedIds).toEqual(['a', 'b']);
  });
  it('bozuk katalog bölümü warning üretir', () => {
    const r = parseBackup(JSON.stringify({ ...base, localCatalog: 'x' }));
    expect(r.ok && r.warnings.length).toBe(1);
  });
});

describe('createBackupWithWarnings', () => {
  it('okuma hatasında warning döner', async () => {
    const r = await createBackupWithWarnings({
      storage: memStorage(),
      loadCatalog: async () => { throw new Error('x'); },
      loadMeta: async () => ({}),
    });
    expect(r.warnings).toEqual(['Bazı yerel veriler yedeğe alınamadı.']);
  });

  it('loadCatalog reject olunca uyarı döner ve katalog null olur', async () => {
    const r = await createBackupWithWarnings({
      storage: memStorage(),
      loadCatalog: vi.fn().mockRejectedValue(new Error('idb')),
      loadMeta: async () => ({}),
    });
    expect(r.warnings).toHaveLength(1);
    expect(r.backup.localCatalog).toBeNull();
  });
});

describe('restoreBackup', () => {
  it('saveCatalog false ise localStorage hiç yazılmaz', async () => {
    const s = memStorage();
    const setItem = vi.spyOn(s, 'setItem');
    await expect(
      restoreBackup(
        { format: 'tono-backup', version: 1, createdAt: 'x', storage: { 'deck.theme.v2': { a: 1 } }, localCatalog: catalog, trackMeta: null },
        { storage: s, saveCatalog: async () => false },
      ),
    ).rejects.toThrow('Yerel katalog geri yüklenemedi.');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('saveMeta false ise localStorage hiç yazılmaz', async () => {
    const s = memStorage();
    const setItem = vi.spyOn(s, 'setItem');
    await expect(
      restoreBackup(
        { format: 'tono-backup', version: 1, createdAt: 'x', storage: { 'deck.theme.v2': { a: 1 } }, localCatalog: null, trackMeta: meta },
        { storage: s, saveMeta: async () => false },
      ),
    ).rejects.toThrow();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('saveCatalog false dönerse reddeder', async () => {
    await expect(
      restoreBackup(
        { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: catalog, trackMeta: null },
        { storage: memStorage(), saveCatalog: async () => false },
      ),
    ).rejects.toThrow('Yerel katalog geri yüklenemedi.');
  });

  it('anahtarları yazar, olmayanı korur, katalog/meta kaydeder', async () => {
    const s = memStorage({ 'tono.zen.prefs.v1': '"keep"', 'deck.spotify.tokens.v1': '"tok"' });
    const saveCatalog = vi.fn(async () => {});
    const saveMeta = vi.fn(async () => {});
    await restoreBackup(
      {
        format: 'tono-backup', version: 1, createdAt: 'x',
        storage: { 'deck.theme.v2': { a: 1 } },
        localCatalog: catalog,
        trackMeta: { ...meta, bad: { noId: true } },
      },
      { storage: s, saveCatalog, saveMeta },
    );
    expect(s.getItem('deck.theme.v2')).toBe('{"a":1}');
    expect(s.getItem('tono.zen.prefs.v1')).toBe('"keep"');
    expect(s.getItem('deck.spotify.tokens.v1')).toBe('"tok"');
    expect(saveCatalog).toHaveBeenCalledWith(catalog);
    expect(saveMeta).toHaveBeenCalledTimes(1);
    expect(saveMeta).toHaveBeenCalledWith(meta.t1);
  });

  it('gidiş-dönüş değerleri korur', async () => {
    const src = memStorage({ 'deck.theme.v2': '{"a":[1,2]}', 'tono.history.v1': '[{"id":"x"}]' });
    const json = JSON.stringify(await createBackup(deps(src)));
    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const dst = memStorage();
    const saveCatalog = vi.fn(async () => {});
    const saveMeta = vi.fn(async () => {});
    await restoreBackup(parsed.backup, { storage: dst, saveCatalog, saveMeta });
    expect(JSON.parse(dst.getItem('deck.theme.v2')!)).toEqual({ a: [1, 2] });
    expect(JSON.parse(dst.getItem('tono.history.v1')!)).toEqual([{ id: 'x' }]);
    expect(saveCatalog).toHaveBeenCalledWith(catalog);
    expect(saveMeta).toHaveBeenCalledWith(meta.t1);
  });
});

describe('backupFileName', () => {
  it('biçimi doğru', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('tono-yedek-2026-01-05.json');
    expect(backupFileName()).toMatch(/^tono-yedek-\d{4}-\d{2}-\d{2}\.json$/);
  });
});

describe('geri yükleme yayını', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('kendi sender mesajı yok sayılır, başkasınınki onRestored çağırır', async () => {
    const instances: Array<{ onmessage: ((e: { data: unknown }) => void) | null; posted: unknown[] }> = [];
    class FakeChannel {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      posted: unknown[] = [];
      constructor() { instances.push(this); }
      postMessage(d: unknown) { this.posted.push(d); }
      close() {}
    }
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    const onRestored = vi.fn();
    listenForRestore(onRestored);
    const listener = instances[0];
    await restoreBackup(
      { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: null },
      { storage: memStorage() },
    );
    const own = instances[1].posted[0] as { type: string; sender: string };
    expect(own.type).toBe('restored');
    listener.onmessage!({ data: own });
    expect(onRestored).not.toHaveBeenCalled();
    listener.onmessage!({ data: { type: 'restored', sender: 'baska' } });
    expect(onRestored).toHaveBeenCalledTimes(1);
  });

  it('broadcast:false yayın yapmaz', async () => {
    const posted = vi.fn();
    vi.stubGlobal('BroadcastChannel', class { postMessage = posted; close() {} });
    await restoreBackup(
      { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: null },
      { storage: memStorage() },
      { broadcast: false },
    );
    expect(posted).not.toHaveBeenCalled();
  });

  it('meta tek toplu çağrıyla yazılır', async () => {
    const saveMetaBatch = vi.fn(async () => true);
    await restoreBackup(
      { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: { ...meta, bad: { noId: true } } },
      { storage: memStorage(), saveMetaBatch },
      { broadcast: false },
    );
    expect(saveMetaBatch).toHaveBeenCalledTimes(1);
    expect(saveMetaBatch).toHaveBeenCalledWith([meta.t1]);
  });
});
