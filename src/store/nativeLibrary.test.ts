import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from './playerStore';
import { handleRemoteMessage } from '../lib/launcherBridge';
import { nativeFileUrl, nativeTrackId, openRemoteBlob } from '../lib/nativeLibrary';
import { getShellInfo, resetShellInfoCache } from '../lib/nativeShell';

type Route = (url: string, init?: RequestInit) => Response | undefined;

const json = (body: unknown, status = 200): Response =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: new Headers() }) as unknown as Response;

function installFetch(routes: Route[]) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    for (const r of routes) {
      const res = r(url, init);
      if (res) return res;
    }
    throw new Error(`unrouted ${url}`);
  });
  vi.stubGlobal('fetch', fn);
  return calls;
}

const health = (): Route => (url) =>
  url === '/api/health' ? json({ app: 'tono', shell: 'tauri', features: ['nativeFiles', 'autostart'] }) : undefined;

const entries = (names: string[]) => names.map((relativePath) => ({ relativePath, size: 10, mtimeMs: 1 }));

describe('native library (Tauri shell)', () => {
  const picker = vi.fn();

  beforeEach(() => {
    resetShellInfoCache();
    picker.mockReset();
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = picker;
    usePlayerStore.setState({ localTracks: [], localFolders: [], toasts: [] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
  });

  it('klasör ekleme showDirectoryPicker çağırmaz; uç noktaları çağırır ve Track biçimi doğrudur', async () => {
    const calls = installFetch([
      health(),
      (u, i) => (u === '/api/library/pick' && i?.method === 'POST' ? json({ id: 'ab12', name: 'Müzik' }) : undefined),
      (u) => (u === '/api/library/scan/ab12' ? json(entries(['Albüm/01 - Şarkı.mp3', 'x.flac'])) : undefined),
    ]);
    await getShellInfo();
    await usePlayerStore.getState().connectNativeFolder();

    expect(picker).not.toHaveBeenCalled();
    expect(calls.some((c) => c.url === '/api/library/pick' && c.init?.method === 'POST')).toBe(true);
    expect(calls.some((c) => c.url === '/api/library/scan/ab12')).toBe(true);

    const { localTracks, localFolders } = usePlayerStore.getState();
    expect(localTracks).toHaveLength(2);
    const t = localTracks.find((x) => x.relativePath === 'Albüm/01 - Şarkı.mp3')!;
    expect(t.id).toBe('native:ab12:Albüm/01 - Şarkı.mp3');
    expect(t.folderId).toBe('native:ab12');
    expect(t.localUrl).toBe('http://127.0.0.1:5173/api/library/file/ab12/Alb%C3%BCm/01%20-%20%C5%9Eark%C4%B1.mp3');
    expect(t.localUrl!.startsWith('blob:')).toBe(false);
    expect(t.isLocal).toBe(true);
    expect(localFolders.find((f) => f.id === 'native:ab12')).toMatchObject({ name: 'Müzik', kind: 'disk', parentId: null });
  });

  it('iptal (204) hiçbir şey eklemez', async () => {
    installFetch([health(), (u) => (u === '/api/library/pick' ? json(null, 204) : undefined)]);
    await usePlayerStore.getState().connectNativeFolder();
    expect(usePlayerStore.getState().localTracks).toHaveLength(0);
  });

  it('libraryChanged: ekleme/silme farkı, kararlı id ve toast', async () => {
    let scan = entries(['a.mp3', 'b.mp3']);
    installFetch([
      health(),
      (u, i) => (u === '/api/library/pick' && i?.method === 'POST' ? json({ id: 'f1', name: 'Lib' }) : undefined),
      (u) => (u === '/api/library/scan/f1' ? json(scan) : undefined),
    ]);
    await usePlayerStore.getState().connectNativeFolder();
    const before = usePlayerStore.getState().localTracks.find((t) => t.relativePath === 'a.mp3')!;
    usePlayerStore.setState({
      localTracks: usePlayerStore.getState().localTracks.map((t) => (t.id === before.id ? { ...t, name: 'Zengin Ad', artist: 'Sanatçı', durationMs: 123000, tagsResolved: true } : t)),
      toasts: [],
    });

    scan = entries(['a.mp3', 'c.mp3', 'd.mp3']); // b silindi, c + d eklendi
    await usePlayerStore.getState().syncNativeFolder('f1', { announce: true });

    const tracks = usePlayerStore.getState().localTracks;
    expect(tracks.map((t) => t.id).sort()).toEqual(['native:f1:a.mp3', 'native:f1:c.mp3', 'native:f1:d.mp3']);
    const kept = tracks.find((t) => t.id === before.id)!;
    expect(kept.name).toBe('Zengin Ad');
    expect(kept.durationMs).toBe(123000);
    expect(usePlayerStore.getState().toasts.some((x) => x.message === 'Kütüphane güncellendi: +2 / −1')).toBe(true);
  });

  it('değişiklik yoksa toast yok; bilinmeyen klasör yok sayılır', async () => {
    installFetch([
      health(),
      (u, i) => (u === '/api/library/pick' && i?.method === 'POST' ? json({ id: 'f2', name: 'L' }) : undefined),
      (u) => (u === '/api/library/scan/f2' ? json(entries(['a.mp3'])) : undefined),
    ]);
    await usePlayerStore.getState().connectNativeFolder();
    usePlayerStore.setState({ toasts: [] });
    await usePlayerStore.getState().syncNativeFolder('f2', { announce: true });
    await usePlayerStore.getState().syncNativeFolder('yok', { announce: true });
    expect(usePlayerStore.getState().toasts).toHaveLength(0);
  });

  it('klasör kaldırma DELETE çağırır ve parçaları siler', async () => {
    const calls = installFetch([
      health(),
      (u, i) => (u === '/api/library/pick' && i?.method === 'POST' ? json({ id: 'f3', name: 'L' }) : undefined),
      (u) => (u === '/api/library/scan/f3' ? json(entries(['a.mp3'])) : undefined),
      (u, i) => (u === '/api/library/folders/f3' && i?.method === 'DELETE' ? json(null, 204) : undefined),
    ]);
    await usePlayerStore.getState().connectNativeFolder();
    usePlayerStore.getState().deleteLocalFolder('native:f3');
    expect(calls.some((c) => c.url === '/api/library/folders/f3' && c.init?.method === 'DELETE')).toBe(true);
    expect(usePlayerStore.getState().localTracks).toHaveLength(0);
    expect(usePlayerStore.getState().localFolders).toHaveLength(0);
  });

  it('hydrate: izin istemeden klasör listesi + tarama ile yeniden kurar', async () => {
    const calls = installFetch([
      health(),
      (u) => (u === '/api/library/folders' ? json([{ id: 'h1', name: 'Disk', path: 'C:\\M', exists: true }, { id: 'h2', name: 'Kayıp', path: 'D:\\X', exists: false }]) : undefined),
      (u) => (u === '/api/library/scan/h1' ? json(entries(['s.mp3'])) : undefined),
    ]);
    await usePlayerStore.getState().hydrateLocalCatalog();
    expect(picker).not.toHaveBeenCalled();
    expect(calls.some((c) => c.url === '/api/library/scan/h2')).toBe(false);
    const st = usePlayerStore.getState();
    expect(st.localTracks.map((t) => t.id)).toEqual([nativeTrackId('h1', 's.mp3')]);
    expect(st.localFolders.find((f) => f.id === 'native:h2')?.needsReconnect).toBe(true);
    expect(st.localFolders.find((f) => f.id === 'native:h1')?.needsReconnect).toBe(false);
  });

  it('handleRemoteMessage: libraryChanged işlenir, bilinmeyen komut güvenle yok sayılır', () => {
    const syncNativeFolder = vi.fn();
    const original = usePlayerStore.getState().syncNativeFolder;
    usePlayerStore.setState({ syncNativeFolder } as never);
    handleRemoteMessage({ cmd: 'libraryChanged', folderId: 'zz' });
    expect(syncNativeFolder).toHaveBeenCalledWith('zz', { announce: true });
    syncNativeFolder.mockClear();
    expect(() => handleRemoteMessage({ cmd: 'tamamenBilinmeyen', folderId: 'zz' })).not.toThrow();
    handleRemoteMessage({ cmd: 'libraryChanged' });
    handleRemoteMessage(null);
    expect(syncNativeFolder).not.toHaveBeenCalled();
    usePlayerStore.setState({ syncNativeFolder: original } as never);
  });
});

describe('nativeLibrary yardımcıları', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('nativeFileUrl segmentleri kodlar, eğik çizgileri korur', () => {
    expect(nativeFileUrl('id', 'A B/ç#.mp3')).toBe('http://127.0.0.1:5173/api/library/file/id/A%20B/%C3%A7%23.mp3');
  });

  it('openRemoteBlob ilk 256 KB sonrası için Range ile okur ve boyutu Content-Range\'den alır', async () => {
    const head = new Uint8Array(256 * 1024).fill(1);
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_u: string, init?: RequestInit) => {
        const range = (init?.headers as Record<string, string>).Range;
        calls.push(range);
        if (range === 'bytes=0-262143') {
          return { ok: true, status: 206, headers: new Headers({ 'Content-Range': 'bytes 0-262143/1000000' }), arrayBuffer: async () => head.buffer } as unknown as Response;
        }
        return { ok: true, status: 206, headers: new Headers(), arrayBuffer: async () => new Uint8Array(128).fill(7).buffer } as unknown as Response;
      })
    );
    const blob = await openRemoteBlob('http://x/y.mp3');
    expect(blob.size).toBe(1_000_000);
    const first = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
    expect(first).toHaveLength(10);
    const tail = new Uint8Array(await blob.slice(blob.size - 128, blob.size).arrayBuffer());
    expect(tail[0]).toBe(7);
    expect(calls).toEqual(['bytes=0-262143', 'bytes=999872-999999']);
  });
});
