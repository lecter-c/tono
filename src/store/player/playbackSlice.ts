import { localAudioEngine } from '../../lib/localAudioEngine';
import type { RepeatMode, Track } from '../../types/spotify';
import { pickRadioTracks } from '../../lib/localRadio';
import { useUiPreferencesStore } from '../uiPreferencesStore';
import { useHistoryStore } from '../historyStore';
import { runtime, markUserCommand } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, PlaybackSlice } from './types';

const REPEAT_ORDER: RepeatMode[] = ['off', 'context', 'track'];
const MAX_AUTO_FAILURES = 3;
/** "İlk 100" bildirimi oturum başına bir kez. */
let spotifyLimitToasted = false;

export function createPlaybackSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): PlaybackSlice {
  const { pushToast, handleApiError, persistLocalCatalog, getCurrentDemoPosition } = helpers;
  return {
    playTrack: async (track, contextTracks, contextUri = null, opts) => {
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
          const vol = playback.muted ? 0 : playback.volume;
          const dur = opts?.crossfade
            ? await localAudioEngine.play(track, vol, true)
            : await localAudioEngine.play(track, vol);
          if (actionId !== runtime.playbackActionCounter) return true;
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
          return true;
        } catch {
          // Kullanıcı araya başka parça başlattıysa (ör. AbortError) sessizce çık.
          if (actionId !== runtime.playbackActionCounter) return false;
          pushToast('Yerel ses dosyası oynatılamadı (format desteklenmiyor olabilir).', 'error');
          // Crossfade'de eski deste hâlâ çalıyorsa isPlaying korunur.
          if (actionId === runtime.playbackActionCounter && !localAudioEngine.isPlaying?.()) {
            set((s) => ({ connectionStatus: 'paused', playback: { ...s.playback, isPlaying: false } }));
          }
          return false;
        }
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
        return true;
      }

      if (!apiClient) return false;
      // uris dalı: süzme ve erken çıkış kontrolleri yerel motoru durdurmadan ve mod değiştirmeden önce yapılır.
      let urisBody: { uris: string[]; offset: { uri: string } } | null = null;
      const useUris = !(contextUri && contextUri.startsWith('spotify:playlist:')) && Boolean(contextTracks && contextTracks.length > 0);
      if (useUris && contextTracks) {
        const idx = contextTracks.findIndex((t) => t.id === track.id);
        const ordered = idx >= 0 ? [...contextTracks.slice(idx), ...contextTracks.slice(0, idx)] : [track, ...contextTracks];
        const playable = ordered.filter((t) => t.uri?.startsWith('spotify:'));
        if (playable.length === 0) {
          pushToast("Bu listede Spotify'da çalınabilecek parça yok.", 'info');
          set({ connectionStatus: 'ready' });
          return false;
        }
        if (!playable.some((t) => t.id === track.id)) {
          set({ connectionStatus: 'ready' });
          return false;
        }
        if (playable.length > 100 && !spotifyLimitToasted) {
          spotifyLimitToasted = true;
          pushToast('Spotify sırası ilk 100 parçayla sınırlı.', 'info');
        }
        const slice = playable.slice(0, 100);
        urisBody = { uris: slice.map((t) => t.uri), offset: { uri: slice[0].uri } };
      }
      localAudioEngine.pause();
      set({ mode: 'spotify', playbackSource: 'spotify', connectionStatus: 'starting' });
      try {
        // Local playback can change the UI level while the Spotify SDK is paused.
        // Restore that level before starting Spotify again, without Web API rounding.
        if (sdkController && deviceId === localDeviceId) {
          await sdkController.setVolume(playback.muted ? 0 : playback.volume);
          if (actionId !== runtime.playbackActionCounter) return false;
        }
        if (contextUri && contextUri.startsWith('spotify:playlist:')) {
          await apiClient.play(deviceId, { context_uri: contextUri, offset: { uri: track.uri } });
        } else if (urisBody) {
          await apiClient.play(deviceId, urisBody);
        } else {
          await apiClient.play(deviceId, { uris: [track.uri] });
        }
        if (actionId !== runtime.playbackActionCounter) return true;
        set((s) => ({
          connectionStatus: 'playing',
          sessionTracksPlayed: s.sessionTracksPlayed + 1,
          playback: { ...s.playback, currentTrack: track, isPlaying: true, positionMs: 0, positionUpdatedAt: Date.now(), durationMs: track.durationMs },
        }));
        return true;
      } catch (err) {
        if (actionId === runtime.playbackActionCounter) set({ connectionStatus: 'ready' });
        handleApiError(err, 'Parça başlatılamadı.');
        return false;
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
          try {
            await localAudioEngine.resume();
          } catch {
            pushToast('Yerel çalma başlatılamadı.', 'error');
            return;
          }
          set((s) => ({
            connectionStatus: 'playing',
            playback: { ...s.playback, isPlaying: true, positionUpdatedAt: Date.now() },
          }));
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

    nextTrack: async (opts) => {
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
      const xfadeOpts = opts?.crossfade ? { crossfade: true } : undefined;
      // Bozuk parçayı atlar (elle ve otomatik); ardışık MAX_AUTO_FAILURES başarısızlıkta durur.
      // Otomatik ilerlemede repeat 'off' iken listenin sonunda başa sarmaz.
      const stopPlayback = () => {
        localAudioEngine.pause();
        set((s) => ({ connectionStatus: 'paused', playback: { ...s.playback, isPlaying: false } }));
      };
      const playLocal = async (first: Track, pool: Track[], ctxUri: string | null) => {
        let candidate = first;
        for (let fails = 1; ; fails++) {
          const myAction = runtime.playbackActionCounter + 1; // playTrack bir artırır
          const ok = await get().playTrack(candidate, pool, ctxUri, xfadeOpts);
          if (ok) return;
          // Kullanıcı araya başka parça başlattıysa döngüyü bırak.
          if (runtime.playbackActionCounter !== myAction) return;
          if (fails >= MAX_AUTO_FAILURES) {
            stopPlayback();
            pushToast('Art arda 3 parça çalınamadı; çalma durduruldu.', 'error');
            return;
          }
          if (pool.length < 2) return;
          let at = pool.findIndex((t) => t.id === candidate.id);
          // Aday havuzda değilse (ör. kuyruktan çalınmış) mevcut parçanın havuz konumu referans alınır;
          // o da havuzda değilse bitir.
          if (at < 0) {
            const curId = get().playback.currentTrack?.id;
            at = curId ? pool.findIndex((t) => t.id === curId) : -1;
          }
          if (at < 0) return;
          if (opts?.auto === true && get().playback.repeatMode === 'off' && !get().playback.shuffle && at === pool.length - 1) {
            stopPlayback();
            return;
          }
          candidate = pool[(at + 1) % pool.length];
        }
      };
      if (isLocal) {
        const localQueuedIdx = queueTracks.findIndex((t) => Boolean(t.localUrl));
        if (localQueuedIdx >= 0) {
          const nextQ = queueTracks[localQueuedIdx];
          set((s) => ({
            queueTracks: s.queueTracks.filter((_, i) => i !== localQueuedIdx),
          }));
          await playLocal(nextQ, localPlaybackTracks, playback.contextUri);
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
          // historyStore <-> playerStore cycle is safe: both only touch each other inside function bodies.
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
            await get().playTrack(picks[0], picks, null, xfadeOpts);
            return;
          }
        }
        if (opts?.auto === true && playback.repeatMode === 'off' && !playback.shuffle && idx === pool.length - 1) {
          // Natural end of the last track with repeat off: stop instead of wrapping to the start.
          localAudioEngine.pause();
          set((s) => ({
            connectionStatus: 'paused',
            playback: { ...s.playback, isPlaying: false, positionMs: 0, positionUpdatedAt: Date.now() },
          }));
          return;
        }
        let nextIdx = (idx + 1) % pool.length;
        if (playback.shuffle && pool.length > 1) {
          nextIdx = (Math.max(0, idx) + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
        }
        await playLocal(pool[nextIdx], pool, playback.contextUri);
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
