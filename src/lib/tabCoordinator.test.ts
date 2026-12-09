import { describe, it, expect, vi, afterEach } from 'vitest';
import { acquirePlaybackOwnerLock } from './tabCoordinator';

type Granted = { release: () => void };

function installLocksMock() {
  let holder: Granted | null = null;
  const queue: Array<{
    cb: (lock: object | null) => Promise<void>;
    signal?: AbortSignal;
    reject: (e: unknown) => void;
  }> = [];

  const grant = (entry: (typeof queue)[number]) => {
    const p = entry.cb({});
    const h: Granted = { release: () => {} };
    holder = h;
    void p.then(() => {
      if (holder === h) holder = null;
      const next = queue.shift();
      if (next) grant(next);
    });
  };

  const request = (
    _name: string,
    opts: { ifAvailable?: boolean; signal?: AbortSignal },
    cb: (lock: object | null) => Promise<void>
  ) =>
    new Promise<void>((resolve, reject) => {
      if (opts.ifAvailable) {
        if (holder) {
          void cb(null).then(resolve);
          return;
        }
        const entry = { cb: (l: object | null) => cb(l).finally(resolve), reject };
        grant(entry);
        return;
      }
      const entry = {
        cb: (l: object | null) => cb(l).finally(resolve),
        signal: opts.signal,
        reject,
      };
      opts.signal?.addEventListener('abort', () => {
        const i = queue.indexOf(entry);
        if (i >= 0) {
          queue.splice(i, 1);
          reject(new DOMException('aborted', 'AbortError'));
        }
      });
      if (holder) queue.push(entry);
      else grant(entry);
    });

  Object.defineProperty(globalThis.navigator, 'locks', { value: { request }, configurable: true });
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('acquirePlaybackOwnerLock', () => {
  afterEach(() => {
    delete (globalThis.navigator as unknown as { locks?: unknown }).locks;
  });

  it('first window owns, second waits, becomes owner when first releases', async () => {
    installLocksMock();
    const a = vi.fn();
    const b = vi.fn();
    const releaseA = acquirePlaybackOwnerLock(a);
    await flush();
    const releaseB = acquirePlaybackOwnerLock(b);
    await flush();

    expect(a.mock.calls).toEqual([[true]]);
    expect(b.mock.calls).toEqual([[false]]);

    releaseA();
    await flush();
    expect(b.mock.calls).toEqual([[false], [true]]);

    releaseB();
  });

  it('does not report ownership when the lock is granted after cleanup', async () => {
    let pending: ((lock: object | null) => Promise<void>) | null = null;
    const request = (_n: string, _o: unknown, cb: (lock: object | null) => Promise<void>) => {
      pending = cb;
      return new Promise<void>(() => {});
    };
    Object.defineProperty(globalThis.navigator, 'locks', { value: { request }, configurable: true });
    const a = vi.fn();
    const release = acquirePlaybackOwnerLock(a);
    release();
    await pending!({});
    expect(a).not.toHaveBeenCalled();
  });

  it('a waiting window that closes never becomes owner', async () => {
    installLocksMock();
    const a = vi.fn();
    const b = vi.fn();
    const releaseA = acquirePlaybackOwnerLock(a);
    await flush();
    const releaseB = acquirePlaybackOwnerLock(b);
    await flush();
    releaseB();
    releaseA();
    await flush();
    expect(b.mock.calls).toEqual([[false]]);
  });
});
