import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const restoreBackup = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('./backup', async (orig) => {
  const actual = await orig<typeof import('./backup')>();
  return {
    ...actual,
    restoreBackup,
    createBackup: vi.fn(async () => ({
      format: 'tono-backup',
      version: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      storage: {},
      localCatalog: null,
      trackMeta: null,
    })),
  };
});

import {
  buildMigrationPayload,
  checkSpotifyDrm,
  consumeMigration,
  getWindowMode,
  isWebViewHost,
  switchWindowMode,
} from './windowMode';

const res = (status: number, body?: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

beforeEach(() => {
  localStorage.clear();
  restoreBackup.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('windowMode', () => {
  it('isWebViewHost chrome.webview yokken false', () => {
    expect(isWebViewHost()).toBe(false);
  });

  it('getWindowMode launcher yoksa null', async () => {
    expect(await getWindowMode((async () => { throw new Error('x'); }) as unknown as typeof fetch)).toBeNull();
    expect(await getWindowMode((async () => res(200, { mode: 'webview', webviewAvailable: true })) as unknown as typeof fetch)).toEqual({
      mode: 'webview',
      webviewAvailable: true,
    });
  });

  it('payload yalnızca iki Spotify anahtarını taşır, pkce_verifier yok', async () => {
    localStorage.setItem('deck.spotify.tokens.v1', '{"a":1}');
    localStorage.setItem('deck.spotify.client_id', 'cid');
    localStorage.setItem('deck.spotify.pkce_verifier', 'secret');
    const p = JSON.parse(await buildMigrationPayload());
    expect(p.format).toBe('tono-migrate');
    expect(Object.keys(p.spotify).sort()).toEqual(['deck.spotify.client_id', 'deck.spotify.tokens.v1']);
    expect(JSON.stringify(p)).not.toContain('secret');
  });

  it('önce migrate sonra mode çağrılır', async () => {
    vi.useFakeTimers();
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    const calls: string[] = [];
    const f = (async (url: string) => {
      calls.push(url);
      return res(204);
    }) as unknown as typeof fetch;
    expect(await switchWindowMode('webview', f)).toEqual({ ok: true });
    expect(calls).toEqual(['/api/migrate', '/api/window/mode']);
    vi.advanceTimersByTime(1600);
    expect(closeSpy).toHaveBeenCalled();
    closeSpy.mockRestore();
  });

  it('409 WebView2 mesajı, diğer hata genel mesaj', async () => {
    const f409 = (async (url: string) => (url === '/api/migrate' ? res(204) : res(409))) as unknown as typeof fetch;
    expect(await switchWindowMode('webview', f409)).toEqual({ ok: false, error: 'Bu bilgisayarda WebView2 bulunamadı.' });
    const f500 = (async (url: string) => (url === '/api/migrate' ? res(204) : res(500))) as unknown as typeof fetch;
    expect(await switchWindowMode('chrome', f500)).toEqual({ ok: false, error: 'Pencere değiştirilemedi.' });
  });

  it('consumeMigration geçersiz payload’da hiçbir şey yazmaz', async () => {
    const f = (async () => res(200, { format: 'x', version: 1, backup: {}, spotify: { 'deck.spotify.client_id': 'c' } })) as unknown as typeof fetch;
    expect(await consumeMigration(f)).toBe(false);
    expect(restoreBackup).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('consumeMigration geçerli payload’da restore + iki anahtar', async () => {
    const payload = {
      format: 'tono-migrate',
      version: 1,
      backup: { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: null },
      spotify: {
        'deck.spotify.tokens.v1': 'T',
        'deck.spotify.client_id': 'C',
        'deck.spotify.pkce_verifier': 'P',
        'baska': 'Z',
      },
    };
    expect(await consumeMigration((async () => res(200, payload)) as unknown as typeof fetch)).toBe(true);
    expect(restoreBackup).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('deck.spotify.tokens.v1')).toBe('T');
    expect(localStorage.getItem('deck.spotify.client_id')).toBe('C');
    expect(localStorage.getItem('deck.spotify.pkce_verifier')).toBeNull();
    expect(localStorage.getItem('baska')).toBeNull();
  });

  it('migration yayını Spotify anahtarları yazıldıktan sonra yapılır', async () => {
    let atBroadcast: string | null = 'unset';
    vi.stubGlobal('BroadcastChannel', class {
      postMessage() { atBroadcast = localStorage.getItem('deck.spotify.client_id'); }
      close() {}
    });
    const payload = {
      format: 'tono-migrate',
      version: 1,
      backup: { format: 'tono-backup', version: 1, createdAt: 'x', storage: {}, localCatalog: null, trackMeta: null },
      spotify: { 'deck.spotify.client_id': 'C' },
    };
    expect(await consumeMigration((async () => res(200, payload)) as unknown as typeof fetch)).toBe(true);
    expect(restoreBackup).toHaveBeenCalledWith(expect.anything(), {}, { broadcast: false });
    expect(atBroadcast).toBe('C');
    vi.unstubAllGlobals();
  });

  it('consumeMigration 204 → false', async () => {
    expect(await consumeMigration((async () => res(204)) as unknown as typeof fetch)).toBe(false);
  });

  it('checkSpotifyDrm API yokken false, varken true', async () => {
    expect(await checkSpotifyDrm()).toBe(false);
    Object.defineProperty(navigator, 'requestMediaKeySystemAccess', { configurable: true, value: vi.fn(async () => ({})) });
    expect(await checkSpotifyDrm()).toBe(true);
    Object.defineProperty(navigator, 'requestMediaKeySystemAccess', { configurable: true, value: vi.fn(async () => { throw new Error('no'); }) });
    expect(await checkSpotifyDrm()).toBe(false);
    delete (navigator as unknown as Record<string, unknown>).requestMediaKeySystemAccess;
  });
});
