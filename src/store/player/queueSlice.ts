import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, QueueSlice } from './types';

export function createQueueSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): QueueSlice {
  const { pushToast, handleApiError } = helpers;
  return {
    addToQueue: async (track) => {
      const { sessionMode, mode, apiClient, deviceId } = get();
      const isLocalTrack = Boolean(track.localUrl || track.isLocal);
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      set((s) => ({
        queueTracks: [...s.queueTracks, track],
        demoQueue: isDemo && !isLocalTrack ? [...s.demoQueue, track] : s.demoQueue,
      }));
      if (isLocalTrack || isDemo) {
        pushToast(`"${track.name}" sıraya eklendi.`, 'success');
        return;
      }
      if (!apiClient) return;
      try {
        await apiClient.addToQueue(track.uri, deviceId);
        pushToast(`"${track.name}" sıraya eklendi.`, 'success');
      } catch (err) {
        set((s) => ({ queueTracks: s.queueTracks.filter((t) => t.id !== track.id) }));
        handleApiError(err, 'Sıraya eklenemedi.');
      }
    },

    removeFromQueue: (index) => {
      set((s) => ({
        queueTracks: s.queueTracks.filter((_, i) => i !== index),
      }));
    },

    reorderQueue: (fromIndex, toIndex) => {
      set((s) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= s.queueTracks.length ||
          toIndex >= s.queueTracks.length ||
          fromIndex === toIndex
        ) {
          return s;
        }
        const next = [...s.queueTracks];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return { queueTracks: next };
      });
    },

    clearQueue: () => set({ queueTracks: [] }),

    refreshSpotifyQueue: async () => {
      const { sessionMode, mode, apiClient } = get();
      if ((sessionMode !== 'spotify' && mode !== 'spotify') || !apiClient) return;
      try {
        const res = await apiClient.getQueue();
        set({ spotifyQueue: res.queue });
      } catch {
        // Non-fatal
      }
    },

    addTracksToQueueBatch: async (tracks) => {
      for (const t of tracks) {
        await get().addToQueue(t);
      }
    },
  };
}
