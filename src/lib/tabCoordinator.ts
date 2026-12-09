/**
 * Single playback owner lock across same-origin Tono windows using Web Locks API
 * with graceful fallback when navigator.locks is unavailable.
 *
 * Kilit alinamazsa pencere once "sahip degil" bildirir, sonra sahip pencere
 * kapaninca kuyruktaki istek cozulur ve "sahip" olur.
 */
export function acquirePlaybackOwnerLock(
  onStatusChange: (isOwner: boolean) => void
): () => void {
  if (typeof navigator === 'undefined' || !('locks' in navigator) || !navigator.locks?.request) {
    onStatusChange(true);
    return () => {};
  }

  const LOCK_NAME = 'muzik-playback-owner';
  const abort = new AbortController();
  let released = false;
  let releaseLock: (() => void) | null = null;
  let granted = false;

  const hold = (): Promise<void> =>
    new Promise<void>((resolve) => {
      releaseLock = resolve;
      if (released) resolve();
    });

  // Ilk deneme: kilit bossa hemen al, degilse "sahip degil" bildir ve kuyruga gir.
  void navigator.locks
    .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
      if (!lock) return Promise.resolve();
      if (released) return Promise.resolve();
      granted = true;
      onStatusChange(true);
      return hold();
    })
    .then(() => {
      if (granted || released) return;
      onStatusChange(false);
      return navigator.locks
        .request(LOCK_NAME, { signal: abort.signal }, () => {
          if (released) return Promise.resolve();
          onStatusChange(true);
          return hold();
        })
        .catch(() => {
          // AbortError: pencere kapandi.
        });
    })
    .catch(() => {});

  return () => {
    released = true;
    abort.abort();
    releaseLock?.();
  };
}
