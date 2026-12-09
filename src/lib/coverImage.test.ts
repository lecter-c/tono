import { afterEach, describe, expect, it, vi } from 'vitest';
import { COVER_ERR_NOT_IMAGE, COVER_ERR_TOO_BIG, COVER_MAX_BYTES, deleteCoverBlob, getCoverBlob, putCoverBlob, squareCropToBlob, validateCoverFile } from './coverImage';

afterEach(() => vi.unstubAllGlobals());

const file = (type: string, size = 10, name = 'a.png') => ({ type, size, name }) as File;

describe('validateCoverFile', () => {
  it('görsel dışını, SVG\'yi ve büyük dosyayı reddeder', () => {
    expect(validateCoverFile(file('image/png'))).toBeNull();
    expect(validateCoverFile(file('image/webp'))).toBeNull();
    expect(validateCoverFile(file('text/plain', 10, 'a.txt'))).toBe(COVER_ERR_NOT_IMAGE);
    expect(validateCoverFile(file('', 10, 'a'))).toBe(COVER_ERR_NOT_IMAGE);
    expect(validateCoverFile(file('image/svg+xml'))).toBe(COVER_ERR_NOT_IMAGE);
    expect(validateCoverFile(file('image/png', 10, 'x.svg'))).toBe(COVER_ERR_NOT_IMAGE);
    expect(validateCoverFile(file('image/png', COVER_MAX_BYTES + 1))).toBe(COVER_ERR_TOO_BIG);
    expect(validateCoverFile(file('image/png', COVER_MAX_BYTES))).toBeNull();
  });
});

describe('squareCropToBlob', () => {
  it('geçersiz dosyada Türkçe hata fırlatır', async () => {
    await expect(squareCropToBlob(file('image/svg+xml'))).rejects.toThrow('Bu dosya görsel değil.');
  });

  it('merkezden kare kırpar, 512 tuvale çizer, webp yoksa jpeg\'e düşer', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 800, height: 400, close }));
    const drawImage = vi.fn();
    const canvas = {
      width: 0, height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (cb: (b: Blob | null) => void, type: string) => cb(type === 'image/jpeg' ? new Blob(['x'], { type: 'image/jpeg' }) : new Blob(['x'], { type: 'image/png' })),
    };
    vi.spyOn(document, 'createElement').mockReturnValueOnce(canvas as unknown as HTMLElement);
    const blob = await squareCropToBlob(file('image/png'));
    expect(blob.type).toBe('image/jpeg');
    expect(canvas.width).toBe(512);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 200, 0, 400, 400, 0, 0, 512, 512);
    expect(close).toHaveBeenCalled();
  });

  it('çözülemeyen görselde hata verir', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('x')));
    await expect(squareCropToBlob(file('image/png'))).rejects.toThrow('Görsel okunamadı');
  });
});

describe('blob deposu', () => {
  it('indexedDB yoksa açık hata verir', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(getCoverBlob('x')).rejects.toThrow(/kullanılamıyor/);
  });

  it('put/get/delete tono-covers deposunu kullanır', async () => {
    const data = new Map<string, unknown>();
    const stores = new Set<string>();
    const makeReq = (fn: () => unknown, tx: { oncomplete?: () => void }) => {
      const req: { result?: unknown; onsuccess?: () => void } = {};
      queueMicrotask(() => { req.result = fn(); req.onsuccess?.(); queueMicrotask(() => tx.oncomplete?.()); });
      return req;
    };
    const db = {
      objectStoreNames: { contains: (n: string) => stores.has(n) },
      createObjectStore: (n: string) => stores.add(n),
      close: vi.fn(),
      transaction: () => {
        const tx: { oncomplete?: () => void } = {};
        return Object.assign(tx, { objectStore: () => ({
          put: (v: unknown, k: string) => makeReq(() => { data.set(k, v); return k; }, tx),
          get: (k: string) => makeReq(() => data.get(k), tx),
          delete: (k: string) => makeReq(() => { data.delete(k); }, tx),
        }) });
      },
    };
    const opened: string[] = [];
    vi.stubGlobal('indexedDB', { open: (name: string) => {
      opened.push(name);
      const req: { result: unknown; onupgradeneeded?: () => void; onsuccess?: () => void } = { result: db };
      queueMicrotask(() => { req.onupgradeneeded?.(); req.onsuccess?.(); });
      return req;
    } });
    const blob = new Blob(['hi'], { type: 'image/webp' });
    await putCoverBlob('b1', blob);
    expect(await getCoverBlob('b1')).toBe(blob);
    await deleteCoverBlob('b1');
    expect(await getCoverBlob('b1')).toBeNull();
    expect(opened.every((n) => n === 'tono-covers')).toBe(true);
    expect(stores.has('images')).toBe(true);
  });
});
