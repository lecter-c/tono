import { localAudioEngine } from '../../lib/localAudioEngine';
import type { RepeatMode } from '../../types/spotify';
import { pickRadioTracks } from '../../lib/localRadio';
import { useUiPreferencesStore } from '../uiPreferencesStore';
import { runtime, markUserCommand } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, PlaybackSlice } from './types';

const REPEAT_ORDER: RepeatMode[] = ['off', 'context', 'track'];

export function createPlaybackSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): PlaybackSlice {
  const { pushToast, handleApiError, persistLocalCatalog, getCurrentDemoPosition } = helpers;
  return {
    playTrack: async (track, contextTracks, contextUri = null) => {
      markUserCommand();
      const actionId = ++runtime.playbackActionCounter;
      const { sessionMode, mode, apiClient, sdkController, deviceId, localDeviceId, playback } = get();
      const hasSpotifySession = sessionMode === 'spotify' || mode === 'spotify' || Boolean(apiClient);
      if (track.localUrl) {
        if (hasSpotifySession && playback.isPlaying && !playback.currentTrack?.localUrl) {
          if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) {
            void apiClient.pausePlayback(deviceId).catch(() => {});
          } else {
            void sdkController?.pause().catch(() => {});
          }
        }
        try {
          const dur = await localAudioEngine.play(track, playback.muted ? 0 : playback.volume);
          if (actionId !== runtime.playbackActionCounter) return;
          set((s) => ({
            mode: 'local',
            playbackSource: 'local',
            connectionStatus: 'playing',
            localPlaybackTracks:
              contextTracks && contextTracks.length > 0 ? [...contextTracks] : s.localPlaybackTracks.length > 0 ? s.localPlaybackTracks : s.localTracks,
            sessionTracksPlayed: s.sessionTracksPlayed + 1,
            playback: {
              ...s.playback,
              currentTrack: { ...track, durationMs: dur || track.durationMs },
              isPlaying: true,
              positionMs: 0,
              positionUpdatedAt: Date.now(),
              durationMs: dur || track.durationMs,
              contextUri: contextUri ?? 'local:files',
            },
          }));
        } catch {
          pushToast('Yerel ses dosyası oynatılamadı (format desteklenmiyor olabilir).', 'error');
        }
        return;
      }

      if (!hasSpotifySession) {
        localAudioEngine.pause();
        set((s) => ({
          mode: 'demo',
          playbackSource: 'demo',
          connectionStatus: 'playing',
          demoQueue: contextTracks && contextTracks.length > 0 ? [...contextTracks] : s.demoQueue,
          sessionTracksPlayed: s.sessionTracksPlayed + 1,
          playback: {
            ...s.playback,
            currentTrack: track,
            isPlaying: true,
            positionMs: 0,
            positionUpdatedAt: Date.now(),
            durationMs: track.durationMs,
            contextUri: contextUri ?? s.playback.contextUri,
          },
        }));
        return;
      }

      if (!apiClient) return;
      localAudioEngine.pause();
      set({ mode: 'spotify', playbackSource: 'spotify', connectionStatus: 'starting' });
      try {
        // Local playback can change the UI level while the Spotify SDK is paused.
        // Restore that level before starting Spotify again, without Web API rounding.
        if (sdkController && deviceId === localDeviceId) {
          await sdkController.setVolume(playback.muted ? 0 : playback.volume);
          if (actionId !== runtime.playbackActionCounter) return;
        }
        if (contextUri && contextUri.startsWith('spotify:playlist:')) {
          await apiClient.play(deviceId, { context_uri: contextUri, offset: { uri: track.uri } });
        } else if (contextTracks && contextTracks.length > 0) {
          const idx = contextTracks.findIndex((t) => t.id === track.id);
          const slice = idx >= 0 ? contextTracks.slice(idx, idx + 50) : [track, ...contextTracks.slice(0, 49)];
          await apiClient.play(deviceId, { uris: slice.map((t) => t.uri), offset: { uri: track.uri } });
        } else {
          await apiClient.play(deviceId, { uris: [track.uri] });
        }
        if (actionId !== runtime.playbackActionCounter) return;
        set((s) => ({
          connectionStatus: 'playing',
          sessionTracksPlayed: s.sessionTracksPlayed + 1,
          playback: { ...s.playback, currentTrack: track, isPlaying: true, positionMs: 0, positionUpdatedAt: Date.now(), durationMs: track.durationMs },
        }));
      } catch (err) {
        if (actionId === runtime.playbackActionCounter) set({ connectionStatus: 'ready' });
        handleApiError(err, 'Parça başlatılamadı.');
      }
    },

    togglePlay: async () => {
      markUserCommand();
      const { mode, playbackSource, playback, sdkController, apiClient, deviceId, localDeviceId } = get();
      if (playbackSource === 'local' || mode === 'local' || playback.currentTrack?.localUrl) {
        if (playback.isPlaying) {
          localAudioEngine.pause();
          set({ connectionStatus: 'paused', playback: { ...playback, isPlaying: false } });
        } else {
          await localAudioEngine.resume().catch(() => {});
          set({ connectionStatus: 'playing', playback: { ...playback, isPlaying: true, positionUpdatedAt: Date.now() } });
        }
        return;
      }
      if (playbackSource === 'demo' && mode !== 'spotify' && !apiClient) {
        const pos = getCurrentDemoPosition(playback);
        const nextPlaying = !playback.isPlaying;
        set({
          connectionStatus: nextPlaying ? 'playing' : 'paused',
          playback: { ...playback, isPlaying: nextPlaying, positionMs: pos >= playback.durationMs ? 0 : pos, positionUpdatedAt: Date.now() },
        });
        return;
      }
      try {
        if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) {
          if (playback.isPlaying) await apiClient.pausePlayback(deviceId);
          else await apiClient.play(deviceId, {});
          set((s) => ({
            connectionStatus: !s.playback.isPlaying ? 'playing' : 'paused',
            playback: { ...s.playback, isPlaying: !s.playback.isPlaying, positionUpdatedAt: Date.now() },
          }));
        } else {
          await sdkController?.togglePlay();
        }
      } catch (err) {
        handleApiError(err, 'Oynatma durumu değiştirilemedi.');
      }
    },

    nextTrack: async () => {
      markUserCommand();
      const {
        mode,
        playbackSource,
        playback,
        demoQueue,
        queueTracks,
        localTracks,
        localPlaybackTracks,
        sdkController,
        apiClient,
        deviceId,
        localDeviceId,
      } = get();
      const isLocal = playbackSource === 'local' || mode === 'local' || Boolean(playback.currentTrack?.localUrl);
      if (isLocal) {
        const localQueuedIdx = queueTracks.findIndex((t) => Boolean(t.localUrl));
        if (localQueuedIdx >= 0) {
          const nextQ = queueTracks[localQueuedIdx];
          set((s) => ({
            queueTracks: s.queueTracks.filter((_, i) => i !== localQueuedIdx),
          }));
          await get().playTrack(nextQ, localPlaybackTracks, playback.contextUri);
          return;
        }
        const pool = localPlaybackTracks.length > 0 ? localPlaybackTracks : localTracks;
        if (pool.length === 0) return;
        const idx = pool.findIndex((t) => t.id === playback.currentTrack?.id);
        if (
          useUiPreferencesStore.getState().localRadio &&
          playback.repeatMode === 'off' &&
          !playback.shuffle &&
          playback.currentTrack &&
          idx === pool.length - 1
        ) {
          // Dynamic import: historyStore imports playerStore, a static import here would be circular.
          const { useHistoryStore } = await import('../historyStore');
          const recentIds = useHistoryStore
            .getState()
            .entries.slice(0, 50)
            .map((e) => e.track.id);
          const picks = pickRadioTracks({
            seed: playback.currentTrack,
            library: localTracks,
            recentIds,
            exclude: pool.map((t) => t.id),
          });
          if (picks.length > 0) {
            pushToast('Radyo: benzer yerel parçalarla devam ediliyor.', 'info');
            await get().playTrack(picks[0], picks, null);
            return;
          }
        }
        let nextIdx = (idx + 1) % pool.length;
        if (playback.shuffle && pool.length > 1) {
          nextIdx = (Math.max(0, idx) + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
        }
        await get().playTrack(pool[nextIdx], pool, playback.contextUri);
        return;
      }
      if (playbackSource === 'demo' && mode !== 'spotify' && !apiClient) {
        if (queueTracks.length > 0) {
          const [nextQ, ...restQ] = queueTracks;
          set({
            queueTracks: restQ,
            playback: {
              ...playback,
              currentTrack: nextQ,
              isPlaying: true,
              positionMs: 0,
              positionUpdatedAt: Date.now(),
              durationMs: nextQ.durationMs,
            },
          });
          return;
        }
        if (demoQueue.length === 0) return;
        const currentIdx = demoQueue.findIndex((t) => t.id === playback.currentTrack?.id);
        let nextIdx = (currentIdx + 1) % demoQueue.length;
        if (playback.shuffle && demoQueue.length > 1) {
          nextIdx = (currentIdx + 1 + Math.floor(Math.random() * (demoQueue.length - 1))) % demoQueue.length;
        }
        const next = demoQueue[nextIdx];
        set({
          playback: { ...playback, currentTrack: next, isPlaying: true, positionMs: 0, positionUpdatedAt: Date.now(), durationMs: next.durationMs },
        });
        return;
      }
      try {
        if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) await apiClient.nextTrackRemote(deviceId);
        else await sdkController?.nextTrack();
      } catch (err) {
        handleApiError(err, 'Sonraki parçaya geçilemedi.');
      }
    },

    prevTrack: async () => {
      markUserCommand();
      const {
        mode,
        playbackSource,
        playback,
        demoQueue,
        localTracks,
        localPlaybackTracks,
        sdkController,
        apiClient,
        deviceId,
        localDeviceId,
      } = get();
      const isLocal = playbackSource === 'local' || mode === 'local' || Boolean(playback.currentTrack?.localUrl);
      if (isLocal) {
        const pool = localPlaybackTracks.length > 0 ? localPlaybackTracks : localTracks;
        if (pool.length === 0) return;
        const idx = pool.findIndex((t) => t.id === playback.currentTrack?.id);
        await get().playTrack(pool[(idx - 1 + pool.length) % pool.length], pool, playback.contextUri);
        return;
      }
      if (playbackSource === 'demo' && mode !== 'spotify' && !apiClient) {
        if (demoQueue.length === 0) return;
        const pos = getCurrentDemoPosition(playback);
        if (pos > 3500) {
          set({ playback: { ...playback, positionMs: 0, positionUpdatedAt: Date.now() } });
          return;
        }
        const currentIdx = demoQueue.findIndex((t) => t.id === playback.currentTrack?.id);
        const prev = demoQueue[(currentIdx - 1 + demoQueue.length) % demoQueue.length];
        set({
          playback: { ...playback, currentTrack: prev, isPlaying: true, positionMs: 0, positionUpdatedAt: Date.now(), durationMs: prev.durationMs },
        });
        return;
      }
      try {
        if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) await apiClient.prevTrackRemote(deviceId);
        else await sdkController?.previousTrack();
      } catch (err) {
        handleApiError(err, 'Önceki parçaya geçilemedi.');
      }
    },

    seekTo: async (positionMs) => {
      markUserCommand();
      const { mode, playbackSource, playback, sdkController, apiClient, deviceId, localDeviceId } = get();
      const clamped = Math.max(0, Math.min(playback.durationMs, Math.round(positionMs)));
      set({ playback: { ...playback, positionMs: clamped, positionUpdatedAt: Date.now() } });
      if (playbackSource === 'local' || mode === 'local' || playback.currentTrack?.localUrl) {
        localAudioEngine.seek(clamped);
        return;
      }
      if (playbackSource === 'spotify' || mode === 'spotify') {
        try {
          if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) await apiClient.seekToRemote(clamped, deviceId);
          else await sdkController?.seek(clamped);
        } catch (err) {
          handleApiError(err, 'Konum değiştirilemedi.');
        }
      }
    },

    setVolume: async (volume) => {
      const clamped = Math.max(0, Math.min(1, volume));
      const { mode, playbackSource, playback, sdkController, apiClient, deviceId, localDeviceId } = get();
      set((s) => ({ playback: { ...s.playback, volume: clamped, muted: clamped === 0 } }));
      if (playbackSource === 'local' || mode === 'local' || playback.currentTrack?.localUrl) {
        localAudioEngine.setVolume(clamped);
        return;
      }
      if (playbackSource === 'spotify' || mode === 'spotify') {
        try {
          if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) await apiClient.setVolume(clamped * 100, deviceId);
          else await sdkController?.setVolume(clamped);
        } catch {
          // Non-fatal volume sync error
        }
      }
    },

    toggleMute: async () => {
      const { playback, mode, playbackSource, sdkController, apiClient, deviceId, localDeviceId } = get();
      const nextMuted = !playback.muted;
      const effectiveVol = nextMuted ? 0 : playback.volume || 0.6;
      set({
        playback: {
          ...playback,
          muted: nextMuted,
          volume: nextMuted ? playback.volume : effectiveVol,
        },
      });
      if (playbackSource === 'local' || mode === 'local' || playback.currentTrack?.localUrl) {
        localAudioEngine.setVolume(effectiveVol);
        return;
      }
      if (playbackSource === 'spotify' || mode === 'spotify') {
        try {
          if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) {
            await apiClient.setVolume(effectiveVol * 100, deviceId);
          } else {
            await sdkController?.setVolume(effectiveVol);
          }
        } catch {
          // Non-fatal
        }
      }
    },

    toggleShuffle: async () => {
      markUserCommand();
      const { mode, playbackSource, playback, apiClient, deviceId } = get();
      const nextShuffle = !playback.shuffle;
      set({ playback: { ...playback, shuffle: nextShuffle } });
      if ((playbackSource === 'spotify' || mode === 'spotify') && playbackSource !== 'local' && apiClient) {
        try {
          await apiClient.setShuffle(nextShuffle, deviceId);
        } catch (err) {
          set((s) => ({ playback: { ...s.playback, shuffle: !nextShuffle } }));
          handleApiError(err, 'Karıştır durumu güncellenemedi.');
        }
      }
    },

    cycleRepeat: async () => {
      markUserCommand();
      const { mode, playbackSource, playback, apiClient, deviceId } = get();
      const idx = REPEAT_ORDER.indexOf(playback.repeatMode);
      const nextMode = REPEAT_ORDER[(idx + 1) % REPEAT_ORDER.length];
      const prevMode = playback.repeatMode;
      set({ playback: { ...playback, repeatMode: nextMode } });
      if ((playbackSource === 'spotify' || mode === 'spotify') && playbackSource !== 'local' && apiClient) {
        try {
          await apiClient.setRepeat(nextMode, deviceId);
        } catch (err) {
          set((s) => ({ playback: { ...s.playback, repeatMode: prevMode } }));
          handleApiError(err, 'Tekrarlama modu güncellenemedi.');
        }
      }
    },

    toggleLike: async (track) => {
      if (track.localUrl || track.isLocal) {
        const wasLiked = get().localLikedIds.has(track.id);
        set((s) => {
          const next = new Set(s.localLikedIds);
          if (wasLiked) next.delete(track.id);
          else next.add(track.id);
          return { localLikedIds: next };
        });
        persistLocalCatalog();
        pushToast(
          wasLiked ? 'Yerel beğenilerden kaldırıldı.' : 'Yerel beğenilere eklendi.',
          'success'
        );
        return;
      }

      const { sessionMode, mode, savedTrackIds, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      const wasSaved = savedTrackIds.has(track.id);

      set((s) => {
        const nextSaved = new Set(s.savedTrackIds);
        if (wasSaved) nextSaved.delete(track.id);
        else nextSaved.add(track.id);
        const nextLiked = wasSaved
          ? s.likedTracks.filter((t) => t.id !== track.id)
          : [track, ...s.likedTracks.filter((t) => t.id !== track.id)];
        const nextTotal = Math.max(0, s.likedTotal + (wasSaved ? -1 : 1));
        return { savedTrackIds: nextSaved, likedTracks: nextLiked, likedTotal: nextTotal };
      });

      if (isDemo) {
        pushToast(wasSaved ? 'Beğenilenlerden kaldırıldı.' : 'Beğenilenlere eklendi.', 'success');
        return;
      }

      if (!apiClient) return;
      try {
        if (wasSaved) await apiClient.removeTrack(track.id);
        else await apiClient.saveTrack(track.id);
        pushToast(wasSaved ? 'Beğenilenlerden kaldırıldı.' : 'Beğenilenlere eklendi.', 'success');
      } catch (err) {
        set((s) => {
          const rolledSaved = new Set(s.savedTrackIds);
          if (wasSaved) rolledSaved.add(track.id);
          else rolledSaved.delete(track.id);
          const rolledLiked = wasSaved
            ? [track, ...s.likedTracks.filter((t) => t.id !== track.id)]
            : s.likedTracks.filter((t) => t.id !== track.id);
          const rolledTotal = Math.max(0, s.likedTotal + (wasSaved ? 1 : -1));
          return { savedTrackIds: rolledSaved, likedTracks: rolledLiked, likedTotal: rolledTotal };
        });
        handleApiError(err, 'Beğenme işlemi başarısız oldu.');
      }
    },
  };
}
