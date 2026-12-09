import { create } from 'zustand';
import { localAudioEngine } from '../lib/localAudioEngine';
import { createStoreHelpers } from './player/context';
import { createLocalCatalogSlice } from './player/localCatalogSlice';
import { createPlaybackSlice } from './player/playbackSlice';
import { createQueueSlice } from './player/queueSlice';
import { createDemoState } from './player/runtime';
import { createSpotifySlice } from './player/spotifySlice';
import { createTimersSlice } from './player/timersSlice';
import type { PlayerStoreState } from './player/types';
import { createUiSlice } from './player/uiSlice';

export type { PlayerStoreState } from './player/types';
export { REMOTE_POLL_MS } from './player/runtime';

export const usePlayerStore = create<PlayerStoreState>((set, get) => {
  const helpers = createStoreHelpers(set, get);

  return {
    ...createDemoState(),
    ...createUiSlice(set, get, helpers),
    ...createPlaybackSlice(set, get, helpers),
    ...createQueueSlice(set, get, helpers),
    ...createSpotifySlice(set, get, helpers),
    ...createLocalCatalogSlice(set, get, helpers),
    ...createTimersSlice(set, get, helpers),
  };
});

if (typeof window !== 'undefined') {
  localAudioEngine.setCallbacks(
    () => {
      const st = usePlayerStore.getState();
      if (st.playbackSource !== 'local' && st.mode !== 'local') return;
      if (st.playback.repeatMode === 'track' && st.playback.currentTrack) {
        void st.playTrack(st.playback.currentTrack, st.localPlaybackTracks, st.playback.contextUri);
      } else {
        void st.nextTrack({ auto: true });
      }
    },
    (posMs, durMs) => {
      const st = usePlayerStore.getState();
      if (st.playbackSource !== 'local' && st.mode !== 'local') return;
      const durationChanged = durMs > 0 && st.playback.durationMs !== Math.round(durMs);
      const expectedMs =
        st.playback.positionMs + (st.playback.isPlaying ? Date.now() - st.playback.positionUpdatedAt : 0);
      const drifted = Math.abs(expectedMs - posMs) > 750;
      if (durationChanged || drifted) {
        usePlayerStore.setState({
          playback: {
            ...st.playback,
            positionMs: Math.round(posMs),
            positionUpdatedAt: Date.now(),
            durationMs: durMs > 0 ? Math.round(durMs) : st.playback.durationMs,
          },
        });
      }
    },
    () => {
      const st = usePlayerStore.getState();
      if (st.playbackSource !== 'local' && st.mode !== 'local') return;
      // Repeat-track and end-of-list (repeat off) are handled by the ended callback.
      if (st.playback.repeatMode === 'track') return;
      const hasLocalQueue = st.queueTracks.some((t) => Boolean(t.localUrl));
      if (!hasLocalQueue) {
        const pool = st.localPlaybackTracks.length > 0 ? st.localPlaybackTracks : st.localTracks;
        if (pool.length < 2) return;
        const idx = pool.findIndex((t) => t.id === st.playback.currentTrack?.id);
        if (st.playback.repeatMode === 'off' && !st.playback.shuffle && idx === pool.length - 1) return;
      }
      void st.nextTrack({ auto: true, crossfade: true });
    }
  );
}
