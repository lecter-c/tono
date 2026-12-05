/**
 * Single playback owner lock across same-origin Müzik windows using Web Locks API
 * with graceful fallback when navigator.locks is unavailable.
 */
export function acquirePlaybackOwnerLock(
  onStatusChange: (isOwner: boolean) => void
): () => void {
  if (typeof navigator === 'undefined' || !('locks' in navigator) || !navigator.locks?.request) {
    onStatusChange(true);
    return () => {};
  }

  let released = false;
  let releaseLock: (() => void) | null = null;

  void navigator.locks.request(
    'muzik-playback-owner',
    { ifAvailable: true },
    (lock) => {
      if (!lock) {
        onStatusChange(false);
        return Promise.resolve();
      }
      onStatusChange(true);
      return new Promise<void>((resolve) => {
        releaseLock = resolve;
        if (released) resolve();
      });
    }
  );

  return () => {
    released = true;
    releaseLock?.();
  };
}
