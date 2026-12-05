import type { Track } from '../types/spotify';

interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeekTo: (ms: number) => void;
}

export function initMediaSessionHandlers(handlers: MediaSessionHandlers): () => void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return () => {};
  }
  const ms = navigator.mediaSession;
  const safeSet = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      // Unsupported action in this browser
    }
  };

  safeSet('play', () => handlers.onPlay());
  safeSet('pause', () => handlers.onPause());
  safeSet('nexttrack', () => handlers.onNext());
  safeSet('previoustrack', () => handlers.onPrev());
  safeSet('seekto', (details) => {
    if (typeof details.seekTime === 'number') {
      handlers.onSeekTo(details.seekTime * 1000);
    }
  });

  return () => {
    safeSet('play', null);
    safeSet('pause', null);
    safeSet('nexttrack', null);
    safeSet('previoustrack', null);
    safeSet('seekto', null);
  };
}

export function syncMediaSessionState(
  track: Track | null,
  isPlaying: boolean,
  positionMs: number,
  durationMs: number
): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;

  if (typeof MediaMetadata !== 'undefined' && track) {
    // Photo-free design: intentionally omit artwork
    ms.metadata = new MediaMetadata({
      title: track.name,
      artist: track.artist,
      album: 'Müzik',
    });
  }

  ms.playbackState = isPlaying ? 'playing' : track ? 'paused' : 'none';

  if (typeof ms.setPositionState === 'function' && durationMs > 0) {
    try {
      const durSec = durationMs / 1000;
      const posSec = Math.max(0, Math.min(durSec, positionMs / 1000));
      ms.setPositionState({
        duration: durSec,
        playbackRate: 1,
        position: posSec,
      });
    } catch {
      // Ignore browser-specific validation errors
    }
  }
}
