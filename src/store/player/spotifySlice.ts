import { DEMO_ALL_TRACKS } from '../../data/demoData';
import { SpotifyApiClient } from '../../lib/spotify-api';
import { clearSavedTokens, refreshAccessToken, saveTokens } from '../../lib/spotify-auth';
import { SpotifyWebPlayerController } from '../../lib/spotify-sdk';
import type { Playlist, Track } from '../../types/spotify';
import { runtime, markUserCommand, startRemotePolling, stopRemotePolling, createDemoState, COMMAND_GRACE_MS } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, SpotifySlice } from './types';

export function createSpotifySlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): SpotifySlice {
  const { pushToast, handleApiError } = helpers;
  return {
    selectPlaylist: async (playlistId) => {
      const reqId = ++runtime.playlistLoadCounter;
      set({ activeView: 'playlist', selectedPlaylistId: playlistId });
      const { sessionMode, mode, demoPlaylistTracks, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      if (isDemo) {
        set({ activePlaylistTracks: [...(demoPlaylistTracks[playlistId] ?? [])] });
        return;
      }
      if (!apiClient) return;
      set({ isLoadingLibrary: true, activePlaylistTracks: [] });
      try {
        const allItems: Track[] = [];
        let offset = 0;
        let total = 1;
        while (offset < total) {
          const res = await apiClient.getPlaylistTracks(playlistId, offset, 100);
          if (reqId !== runtime.playlistLoadCounter) return;
          allItems.push(...res.items);
          total = res.total;
          if (res.items.length === 0) break;
          offset += 100;
        }
        const ids = allItems.map((t) => t.id);
        let flags: boolean[] = [];
        try {
          flags = ids.length > 0 ? await apiClient.checkSavedTracks(ids) : [];
        } catch {
          // Non-fatal: still display playlist tracks even if saved-status check fails
        }
        if (reqId !== runtime.playlistLoadCounter) return;
        set((s) => {
          const nextSaved = new Set(s.savedTrackIds);
          if (flags.length === ids.length) {
            ids.forEach((id, i) => {
              if (flags[i]) nextSaved.add(id);
              else nextSaved.delete(id);
            });
          }
          return {
            activePlaylistTracks: allItems,
            savedTrackIds: nextSaved,
            isLoadingLibrary: false,
          };
        });
      } catch (err) {
        if (reqId === runtime.playlistLoadCounter) {
          set({ isLoadingLibrary: false });
          handleApiError(err, 'Çalma listesi yüklenemedi.');
        }
      }
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      if (runtime.searchDebounceTimer) clearTimeout(runtime.searchDebounceTimer);
      if (!query.trim()) {
        runtime.searchRequestCounter++;
        runtime.searchAbortController?.abort();
        set({ searchResults: [], isSearching: false });
        return;
      }
      runtime.searchDebounceTimer = setTimeout(() => {
        void get().runSearchNow(query);
      }, 220);
    },

    runSearchNow: async (query) => {
      const trimmed = query.trim();
      const requestId = ++runtime.searchRequestCounter;
      runtime.searchAbortController?.abort();

      if (!trimmed) {
        set({ searchResults: [], isSearching: false });
        return;
      }

      const { sessionMode, mode, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      if (isDemo) {
        const q = trimmed.toLocaleLowerCase('tr');
        const matches = DEMO_ALL_TRACKS.filter(
          (t) =>
            t.name.toLocaleLowerCase('tr').includes(q) ||
            t.artist.toLocaleLowerCase('tr').includes(q)
        );
        if (requestId === runtime.searchRequestCounter) {
          set({ searchResults: matches, isSearching: false });
        }
        return;
      }

      if (!apiClient) return;
      const controller = new AbortController();
      runtime.searchAbortController = controller;
      set({ isSearching: true });

      try {
        const results = await apiClient.searchTracks(trimmed, controller.signal);
        if (requestId !== runtime.searchRequestCounter) return;
        const ids = results.map((t) => t.id);
        let savedFlags: boolean[] = [];
        try {
          savedFlags = ids.length > 0 ? await apiClient.checkSavedTracks(ids) : [];
        } catch {
          // Non-fatal
        }
        if (requestId !== runtime.searchRequestCounter) return;
        set((s) => {
          const nextSaved = new Set(s.savedTrackIds);
          if (savedFlags.length === ids.length) {
            ids.forEach((id, i) => {
              if (savedFlags[i]) nextSaved.add(id);
              else nextSaved.delete(id);
            });
          }
          return { searchResults: results, savedTrackIds: nextSaved, isSearching: false };
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (requestId === runtime.searchRequestCounter) {
          set({ isSearching: false });
          handleApiError(err, 'Arama yapılamadı.');
        }
      }
    },

    addTrackToPlaylist: async (playlistId, track) => {
      if (playlistId.startsWith('local-pl-') || track.localUrl || track.isLocal) {
        get().addTracksToLocalPlaylist(playlistId, [track.id]);
        return;
      }
      const { sessionMode, mode, playlists, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;

      if (isDemo) {
        set((s) => {
          const nextList = [...(s.demoPlaylistTracks[playlistId] ?? []), track];
          return {
            playlists: s.playlists.map((p) =>
              p.id === playlistId ? { ...p, trackCount: p.trackCount + 1 } : p
            ),
            demoPlaylistTracks: { ...s.demoPlaylistTracks, [playlistId]: nextList },
            activePlaylistTracks:
              s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
                ? nextList
                : s.activePlaylistTracks,
          };
        });
        pushToast(`"${target.name}" listesine eklendi.`, 'success');
        return;
      }

      if (!apiClient) return;
      set((s) => ({
        playlists: s.playlists.map((p) =>
          p.id === playlistId ? { ...p, trackCount: p.trackCount + 1 } : p
        ),
        activePlaylistTracks:
          s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
            ? [...s.activePlaylistTracks, track]
            : s.activePlaylistTracks,
      }));
      try {
        await apiClient.addTrackToPlaylist(playlistId, track.uri);
        pushToast(`"${target.name}" listesine eklendi.`, 'success');
      } catch (err) {
        set((s) => {
          let removed = false;
          const nextActive =
            s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
              ? s.activePlaylistTracks.filter((t, idx, arr) => {
                  if (!removed && t.id === track.id && idx === arr.map((x) => x.id).lastIndexOf(track.id)) {
                    removed = true;
                    return false;
                  }
                  return true;
                })
              : s.activePlaylistTracks;
          return {
            playlists: s.playlists.map((p) =>
              p.id === playlistId ? { ...p, trackCount: Math.max(0, p.trackCount - 1) } : p
            ),
            activePlaylistTracks: nextActive,
          };
        });
        handleApiError(err, 'Listeye eklenemedi.');
      }
    },

    addTracksToPlaylist: async (playlistId, tracks) => {
      const remote = tracks.filter((t) => !t.localUrl && !t.isLocal);
      if (remote.length === 0) {
        if (tracks.length > 0) pushToast('Yerel parçalar Spotify listesine eklenemez.', 'info');
        return;
      }
      const { sessionMode, mode, playlists, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const n = remote.length;
      const message = `${n} parça "${target.name}" listesine eklendi.`;

      if (isDemo) {
        set((s) => {
          const nextList = [...(s.demoPlaylistTracks[playlistId] ?? []), ...remote];
          return {
            playlists: s.playlists.map((p) =>
              p.id === playlistId ? { ...p, trackCount: p.trackCount + n } : p
            ),
            demoPlaylistTracks: { ...s.demoPlaylistTracks, [playlistId]: nextList },
            activePlaylistTracks:
              s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
                ? nextList
                : s.activePlaylistTracks,
          };
        });
        pushToast(message, 'success');
        return;
      }

      if (!apiClient) return;
      set((s) => ({
        playlists: s.playlists.map((p) =>
          p.id === playlistId ? { ...p, trackCount: p.trackCount + n } : p
        ),
        activePlaylistTracks:
          s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
            ? [...s.activePlaylistTracks, ...remote]
            : s.activePlaylistTracks,
      }));
      try {
        await apiClient.addTracksToPlaylistBatch(
          playlistId,
          remote.map((t) => t.uri)
        );
        pushToast(message, 'success');
      } catch (err) {
        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === playlistId ? { ...p, trackCount: Math.max(0, p.trackCount - n) } : p
          ),
          activePlaylistTracks:
            s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
              ? s.activePlaylistTracks.slice(0, Math.max(0, s.activePlaylistTracks.length - n))
              : s.activePlaylistTracks,
        }));
        handleApiError(err, 'Listeye eklenemedi.');
      }
    },

    removeTrackFromPlaylist: async (playlistId, track) => {
      if (playlistId.startsWith('local-pl-')) {
        get().removeTracksFromLocalPlaylist(playlistId, [track.id]);
        return;
      }
      const { sessionMode, mode, playlists, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;

      const prevActive = get().activePlaylistTracks;
      set((s) => ({
        playlists: s.playlists.map((p) =>
          p.id === playlistId ? { ...p, trackCount: Math.max(0, p.trackCount - 1) } : p
        ),
        demoPlaylistTracks: isDemo
          ? {
              ...s.demoPlaylistTracks,
              [playlistId]: (s.demoPlaylistTracks[playlistId] ?? []).filter(
                (t) => t.id !== track.id
              ),
            }
          : s.demoPlaylistTracks,
        activePlaylistTracks:
          s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
            ? s.activePlaylistTracks.filter((t) => t.id !== track.id)
            : s.activePlaylistTracks,
      }));

      if (isDemo) {
        pushToast(`"${target.name}" listesinden çıkarıldı.`, 'info');
        return;
      }

      if (!apiClient) return;
      try {
        await apiClient.removeTrackFromPlaylist(playlistId, track.uri);
        pushToast(`"${target.name}" listesinden çıkarıldı.`, 'info');
      } catch (err) {
        set((s) => ({
          playlists: s.playlists.map((p) =>
            p.id === playlistId ? { ...p, trackCount: p.trackCount + 1 } : p
          ),
          activePlaylistTracks:
            s.activeView === 'playlist' && s.selectedPlaylistId === playlistId
              ? prevActive
              : s.activePlaylistTracks,
        }));
        handleApiError(err, 'Parça listeden çıkarılamadı.');
      }
    },

    createPlaylist: async (name) => {
      const clean = name.trim();
      if (!clean) return null;
      const { sessionMode, mode, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;

      if (isDemo) {
        const id = `pl-custom-${Date.now()}`;
        const pl: Playlist = {
          id,
          uri: `demo:playlist:${id}`,
          name: clean,
          trackCount: 0,
          ownerId: 'demo-user',
          isWritable: true,
        };
        set((s) => ({
          playlists: [pl, ...s.playlists],
          demoPlaylistTracks: { ...s.demoPlaylistTracks, [id]: [] },
        }));
        pushToast(`"${clean}" çalma listesi oluşturuldu.`, 'success');
        return pl;
      }

      if (!apiClient) return null;
      try {
        const pl = await apiClient.createPlaylist(clean);
        set((s) => ({ playlists: [pl, ...s.playlists] }));
        pushToast(`"${clean}" çalma listesi oluşturuldu.`, 'success');
        return pl;
      } catch (err) {
        handleApiError(err, 'Çalma listesi oluşturulamadı.');
        return null;
      }
    },

    deletePlaylist: async (playlistId) => {
      const { sessionMode, mode, playlists, selectedPlaylistId, activeView, apiClient } = get();
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return false;
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;

      if (isDemo) {
        set((s) => {
          const remaining = s.playlists.filter((p) => p.id !== playlistId);
          const nextMap = { ...s.demoPlaylistTracks };
          delete nextMap[playlistId];
          const wasOpen = activeView === 'playlist' && selectedPlaylistId === playlistId;
          return {
            playlists: remaining,
            demoPlaylistTracks: nextMap,
            selectedPlaylistId: wasOpen ? null : s.selectedPlaylistId,
            activeView: wasOpen ? 'liked' : s.activeView,
            activePlaylistTracks: wasOpen ? [] : s.activePlaylistTracks,
          };
        });
        pushToast(`"${target.name}" çalma listesi silindi.`, 'info');
        return true;
      }

      if (!apiClient) return false;
      try {
        await apiClient.unfollowPlaylist(target.uri || playlistId);
        set((s) => {
          const remaining = s.playlists.filter((p) => p.id !== playlistId);
          const wasOpen = s.activeView === 'playlist' && s.selectedPlaylistId === playlistId;
          return {
            playlists: remaining,
            selectedPlaylistId: wasOpen ? null : s.selectedPlaylistId,
            activeView: wasOpen ? 'liked' : s.activeView,
            activePlaylistTracks: wasOpen ? [] : s.activePlaylistTracks,
          };
        });
        pushToast(`"${target.name}" kütüphanenden kaldırıldı.`, 'info');
        return true;
      } catch (err) {
        handleApiError(err, 'Çalma listesi kaldırılamadı.');
        return false;
      }
    },

    renamePlaylist: async (playlistId, name) => {
      const clean = name.trim();
      if (!clean) return false;
      const { sessionMode, mode, playlists, apiClient } = get();
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return false;
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;

      if (isDemo) {
        set((s) => ({
          playlists: s.playlists.map((p) => (p.id === playlistId ? { ...p, name: clean } : p)),
        }));
        pushToast(`Liste adı "${clean}" olarak güncellendi.`, 'success');
        return true;
      }

      if (!apiClient) return false;
      try {
        await apiClient.renamePlaylist(playlistId, clean);
        set((s) => ({
          playlists: s.playlists.map((p) => (p.id === playlistId ? { ...p, name: clean } : p)),
        }));
        pushToast(`Liste adı "${clean}" olarak güncellendi.`, 'success');
        return true;
      } catch (err) {
        handleApiError(err, 'Çalma listesi adı değiştirilemedi.');
        return false;
      }
    },

    duplicatePlaylist: async (playlistId) => {
      const { sessionMode, mode, playlists, demoPlaylistTracks, apiClient } = get();
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return null;
      const newName = `${target.name} (Kopya)`;
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;

      if (isDemo) {
        const tracks = [...(demoPlaylistTracks[playlistId] ?? [])];
        const id = `pl-custom-${Date.now()}`;
        const pl: Playlist = {
          id,
          uri: `demo:playlist:${id}`,
          name: newName,
          trackCount: tracks.length,
          ownerId: 'demo-user',
          isWritable: true,
        };
        set((s) => ({
          playlists: [pl, ...s.playlists],
          demoPlaylistTracks: { ...s.demoPlaylistTracks, [id]: tracks },
        }));
        pushToast(`"${newName}" oluşturuldu.`, 'success');
        return pl;
      }

      if (!apiClient) return null;
      try {
        const created = await apiClient.createPlaylist(newName);
        const first = await apiClient.getPlaylistTracks(playlistId, 0, 100);
        const all = [...first.items];
        let off = 100;
        while (off < first.total) {
          const page = await apiClient.getPlaylistTracks(playlistId, off, 100);
          if (page.items.length === 0) break;
          all.push(...page.items);
          off += 100;
        }
        if (all.length > 0) {
          await apiClient.addTracksToPlaylistBatch(created.id, all.map((t) => t.uri));
        }
        const finalPl: Playlist = { ...created, trackCount: all.length };
        set((s) => ({ playlists: [finalPl, ...s.playlists] }));
        pushToast(`"${newName}" oluşturuldu.`, 'success');
        return finalPl;
      } catch (err) {
        handleApiError(err, 'Çalma listesi çoğaltılamadı.');
        return null;
      }
    },

    connectSpotifyWithTokens: async (initialTokens) => {
      const attemptId = ++runtime.connectionAttemptCounter;
      get().sdkController?.disconnect();

      let activeTokens = initialTokens;
      saveTokens(activeTokens);

      let inFlightRefresh: Promise<string | null> | null = null;
      const runSharedRefresh = (): Promise<string | null> => {
        if (!inFlightRefresh) {
          inFlightRefresh = refreshAccessToken(activeTokens.clientId, activeTokens.refreshToken)
            .then((next) => {
              activeTokens = next;
              if (attemptId === runtime.connectionAttemptCounter) {
                set({ tokens: next });
              }
              return next.accessToken;
            })
            .catch(() => null)
            .finally(() => {
              inFlightRefresh = null;
            });
        }
        return inFlightRefresh;
      };

      const ensureFreshToken = async (): Promise<string | null> => {
        if (Date.now() < activeTokens.expiresAt) return activeTokens.accessToken;
        return runSharedRefresh();
      };

      const apiClient = new SpotifyApiClient(() => activeTokens.accessToken, runSharedRefresh);
      const sdkController = new SpotifyWebPlayerController();

      set((s) => ({
        mode: 'spotify',
        sessionMode: 'spotify',
        playbackSource: 'spotify',
        needsReconnect: false,
        tokens: activeTokens,
        apiClient,
        sdkController,
        isLoadingLibrary: true,
        sdkReady: false,
        searchQuery: '',
        searchResults: [],
        likedTracks: [],
        likedTotal: 0,
        playlists: [],
        activePlaylistTracks: [],
        savedTrackIds: new Set<string>(),
        playback: {
          ...s.playback,
          currentTrack: null,
          isPlaying: false,
          positionMs: 0,
          durationMs: 0,
        },
      }));

      try {
        await apiClient.getCurrentUserId();
        if (attemptId !== runtime.connectionAttemptCounter) return;

        // Fetch first pages immediately, then paginate remaining items
        const [firstLiked, firstPlaylists] = await Promise.all([
          apiClient.getLikedTracks(0, 50),
          apiClient.getUserPlaylists(0, 50),
        ]);
        if (attemptId !== runtime.connectionAttemptCounter) return;

        const likedAll = [...firstLiked.items];
        const playlistsAll = [...firstPlaylists.items];

        set({
          likedTracks: likedAll,
          likedTotal: firstLiked.total,
          savedTrackIds: new Set(likedAll.map((t) => t.id)),
          playlists: playlistsAll,
          selectedPlaylistId: playlistsAll[0]?.id ?? null,
          isLoadingLibrary: false,
        });

        startRemotePolling(get, attemptId);
        void get().syncRemotePlayback();

        // Background-paginate remaining playlists and liked songs
        void (async () => {
          try {
            let pOff = 50;
            while (pOff < firstPlaylists.total && attemptId === runtime.connectionAttemptCounter) {
              const page = await apiClient.getUserPlaylists(pOff, 50);
              if (attemptId !== runtime.connectionAttemptCounter || page.items.length === 0) break;
              playlistsAll.push(...page.items);
              set({ playlists: [...playlistsAll] });
              pOff += 50;
            }
            let lOff = 50;
            while (lOff < firstLiked.total && attemptId === runtime.connectionAttemptCounter) {
              const page = await apiClient.getLikedTracks(lOff, 50);
              if (attemptId !== runtime.connectionAttemptCounter || page.items.length === 0) break;
              likedAll.push(...page.items);
              set((st) => {
                const nextSaved = new Set(st.savedTrackIds);
                page.items.forEach((t) => nextSaved.add(t.id));
                return { likedTracks: [...likedAll], savedTrackIds: nextSaved };
              });
              lOff += 50;
            }
          } catch {
            // Non-fatal background pagination error
          }
        })();

        await sdkController.init({
          getAccessToken: async () => (await ensureFreshToken()) ?? '',
          getVolume: () => get().playback.muted ? 0 : get().playback.volume,
          onReady: (deviceId) => {
            if (attemptId !== runtime.connectionAttemptCounter) return;
            set({ deviceId, localDeviceId: deviceId, sdkReady: true, connectionStatus: 'ready' });
            void apiClient.transferPlayback(deviceId).catch(() => {});
            void get().refreshDevices();
            pushToast('Spotify oynatıcı bağlandı.', 'success');
          },
          onStateChange: (update) => {
            if (attemptId !== runtime.connectionAttemptCounter) return;
            if (get().playbackSource === 'local' || get().mode === 'local') return;
            set((s) => ({
              connectionStatus: update.isPlaying ? 'playing' : 'paused',
              playback: {
                ...s.playback,
                ...update,
                positionUpdatedAt: Date.now(),
              },
            }));
          },
          onError: (msg) => {
            if (attemptId !== runtime.connectionAttemptCounter) return;
            if (/auth|token|expired/i.test(msg)) {
              get().disconnectSpotify(
                { message: 'Spotify oturumu sona erdi. Lütfen tekrar bağlanın.', tone: 'error' },
                true
              );
            } else {
              pushToast(msg, 'error');
            }
          },
        });
      } catch (err) {
        if (attemptId !== runtime.connectionAttemptCounter) return;
        const msg =
          err instanceof Error && err.message ? err.message : 'Spotify bağlantısı kurulamadı.';
        get().disconnectSpotify({ message: msg, tone: 'error' }, true);
      }
    },

    disconnectSpotify: (reasonToast, markReconnect = false) => {
      stopRemotePolling();
      runtime.connectionAttemptCounter++;
      get().sdkController?.disconnect();
      clearSavedTokens();
      set({
        ...createDemoState(),
        needsReconnect: markReconnect,
      });
      if (reasonToast) {
        pushToast(reasonToast.message, reasonToast.tone);
      } else {
        pushToast('Spotify bağlantısı kapatıldı. Demo moduna geçildi.', 'info');
      }
    },

    resetToDemo: () => {
      stopRemotePolling();
      if (runtime.sleepTimerHandle) {
        clearTimeout(runtime.sleepTimerHandle);
        runtime.sleepTimerHandle = null;
      }
      get().sdkController?.disconnect();
      set(createDemoState());
    },

    syncRemotePlayback: async () => {
      const st = get();
      const { apiClient, mode, playbackSource } = st;
      if (!apiClient || mode !== 'spotify' || playbackSource === 'local') return;
      if (runtime.remotePollInFlight) return;
      if (Date.now() - runtime.lastUserCommandAt < COMMAND_GRACE_MS) return;
      runtime.remotePollInFlight = true;
      try {
        const snap = await apiClient.getPlaybackState();
        const cur = get();
        if (cur.apiClient !== apiClient || cur.mode !== 'spotify' || cur.playbackSource === 'local') return;
        if (Date.now() - runtime.lastUserCommandAt < COMMAND_GRACE_MS) return;
        if (!snap) {
          if (cur.deviceId && cur.deviceId !== cur.localDeviceId) {
            set((s) => ({
              connectionStatus: 'paused',
              playback: { ...s.playback, isPlaying: false },
            }));
          }
          return;
        }
        if (snap.deviceId === cur.localDeviceId) {
          if (cur.localDeviceId && cur.deviceId !== cur.localDeviceId) {
            set({ deviceId: cur.localDeviceId });
          }
          return;
        }
        const prevDeviceId = cur.deviceId;
        set((s) => ({
          deviceId: snap.deviceId,
          connectionStatus: snap.isPlaying ? 'playing' : 'paused',
          playback: {
            ...s.playback,
            currentTrack: snap.track,
            isPlaying: snap.isPlaying,
            positionMs: snap.progressMs,
            positionUpdatedAt: Date.now(),
            durationMs: snap.durationMs,
            shuffle: snap.shuffle,
            repeatMode: snap.repeatMode,
            contextUri: snap.contextUri,
          },
        }));
        if (prevDeviceId !== snap.deviceId) void get().refreshDevices();
      } catch {
        // Non-fatal polling error
      } finally {
        runtime.remotePollInFlight = false;
      }
    },

    refreshDevices: async () => {
      const { sessionMode, mode, apiClient } = get();
      if ((sessionMode !== 'spotify' && mode !== 'spotify') || !apiClient) return;
      try {
        const devices = await apiClient.getAvailableDevices();
        set({ devices });
      } catch {
        // Non-fatal
      }
    },

    selectDevice: async (targetDeviceId) => {
      markUserCommand();
      const { apiClient, devices, playback } = get();
      const target = devices.find((d) => d.id === targetDeviceId);
      if (target?.isRestricted) {
        pushToast('Bu cihaz uzaktan kontrole izin vermiyor (salt okunur).', 'info');
        return;
      }
      if (!apiClient) return;
      try {
        await apiClient.transferPlayback(targetDeviceId, playback.isPlaying);
        set({ deviceId: targetDeviceId });
        void get().refreshDevices();
        pushToast(`Oynatma "${target?.name ?? 'seçili cihaz'}" üzerine aktarıldı.`, 'success');
      } catch (err) {
        handleApiError(err, 'Cihaz değiştirilemedi.');
      }
    },
  };
}
