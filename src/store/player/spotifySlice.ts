import { DEMO_ALL_TRACKS } from '../../data/demoData';
import { SpotifyApiClient, SpotifyAuthError, SpotifyTransientError } from '../../lib/spotify-api';
import { clearSavedTokens, loadSavedTokens, refreshAccessToken, saveTokens } from '../../lib/spotify-auth';
import { SpotifyWebPlayerController } from '../../lib/spotify-sdk';
import type { Playlist, Track } from '../../types/spotify';
import { runtime, RECONNECT_DELAYS_MS, cancelSpotifyReconnect, clearReconnectTimer, scheduleSpotifyReconnect, markUserCommand, startRemotePolling, stopRemotePolling, createDemoState, COMMAND_GRACE_MS, REMOTE_POLL_FAIL_LIMIT } from './runtime';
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
        return true;
      }
      const { sessionMode, mode, playlists, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) {
        pushToast('Liste bulunamadı.', 'error');
        return false;
      }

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
        return true;
      }

      if (!apiClient) {
        pushToast('Spotify bağlı değil.', 'error');
        return false;
      }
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
        return true;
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
        return false;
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
      // Otomatik yeniden deneme sayacı yalnızca elle bağlanmada sıfırlanır.
      const isAutoRetry = runtime.reconnectInFlight;
      if (runtime.reconnectInFlight) {
        runtime.reconnectInFlight = false;
        clearReconnectTimer();
      } else {
        cancelSpotifyReconnect();
      }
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
            .catch((err: unknown) => {
              // Geçici ağ/sunucu hatası oturum geçersiz demek değildir; çağıran ayırt edebilsin.
              if (err instanceof SpotifyTransientError) throw err;
              return null;
            })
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

      const apiClient = new SpotifyApiClient(
        () => activeTokens.accessToken,
        runSharedRefresh,
        (untilMs) => {
          runtime.rateLimitedUntil = Math.max(runtime.rateLimitedUntil, untilMs);
        }
      );
      const sdkController = new SpotifyWebPlayerController();
      let sdkFirstReadyDone = false;

      // Otomatik yeniden denemede kütüphane zaten yüklüyse baştan çekme.
      const libraryLoaded = isAutoRetry && (get().likedTracks.length > 0 || get().playlists.length > 0);
      // Önceki arka plan sayfalaması yarıda kaldıysa eksik sayfalar kaldığı yerden tamamlanır.
      const resumeLikedOffset =
        libraryLoaded && get().likedTracks.length > 0 && get().likedTracks.length < get().likedTotal
          ? get().likedTracks.length
          : null;
      const resumePlaylistOffset =
        libraryLoaded && get().playlists.length > 0 && get().playlists.length < runtime.playlistsTotal
          ? get().playlists.length
          : null;

      set((s) => ({
        mode: 'spotify',
        sessionMode: 'spotify',
        playbackSource: 'spotify',
        needsReconnect: false,
        tokens: activeTokens,
        apiClient,
        sdkController,
        isLoadingLibrary: !libraryLoaded,
        sdkReady: false,
        searchQuery: '',
        searchResults: [],
        ...(libraryLoaded
          ? {}
          : {
              likedTracks: [],
              likedTotal: 0,
              playlists: [],
              activePlaylistTracks: [],
              savedTrackIds: new Set<string>(),
            }),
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

        if (libraryLoaded) {
          cancelSpotifyReconnect();
          set({ isLoadingLibrary: false });
        }

        // Fetch first pages immediately, then paginate remaining items
        const [firstLiked, firstPlaylists] = libraryLoaded
          ? [{ items: [] as never[], total: 0 }, { items: [] as never[], total: 0 }]
          : await Promise.all([
              apiClient.getLikedTracks(0, 50),
              apiClient.getUserPlaylists(0, 50),
            ]);
        if (attemptId !== runtime.connectionAttemptCounter) return;
        cancelSpotifyReconnect();

        const likedAll = [...firstLiked.items];
        const playlistsAll = [...firstPlaylists.items];

        if (!libraryLoaded) {
          runtime.playlistsTotal = firstPlaylists.total;
          set({
            likedTracks: [...likedAll],
            likedTotal: firstLiked.total,
            savedTrackIds: new Set(likedAll.map((t) => t.id)),
            playlists: [...playlistsAll],
            selectedPlaylistId: playlistsAll[0]?.id ?? null,
            isLoadingLibrary: false,
          });
        }

        startRemotePolling(get, attemptId);
        void get().syncRemotePlayback();

        // Background-paginate remaining playlists and liked songs
        void (async () => {
          try {
            let pOff = resumePlaylistOffset ?? 50;
            const playlistsLimit = resumePlaylistOffset !== null ? runtime.playlistsTotal : firstPlaylists.total;
            while (pOff < playlistsLimit && attemptId === runtime.connectionAttemptCounter) {
              const page = await apiClient.getUserPlaylists(pOff, 50);
              if (attemptId !== runtime.connectionAttemptCounter || page.items.length === 0) break;
              set((st) => {
                const have = new Set(st.playlists.map((p) => p.id));
                const fresh = page.items.filter((p) => !have.has(p.id));
                return { playlists: [...st.playlists, ...fresh] };
              });
              pOff += 50;
            }
            let lOff = resumeLikedOffset ?? 50;
            const likedLimit = resumeLikedOffset !== null ? get().likedTotal : firstLiked.total;
            while (lOff < likedLimit && attemptId === runtime.connectionAttemptCounter) {
              const page = await apiClient.getLikedTracks(lOff, 50);
              if (attemptId !== runtime.connectionAttemptCounter || page.items.length === 0) break;
              set((st) => {
                const nextSaved = new Set(st.savedTrackIds);
                page.items.forEach((t) => nextSaved.add(t.id));
                // Sayfalama sırasında toggleLike ile eklenen/kaldırılan beğenileri ezmemek için
                // mevcut listeye id'ye göre tekilleştirerek eklenir.
                const have = new Set(st.likedTracks.map((t) => t.id));
                const fresh = page.items.filter((t) => !have.has(t.id));
                return { likedTracks: [...st.likedTracks, ...fresh], savedTrackIds: nextSaved };
              });
              lOff += 50;
            }
          } catch {
            // Non-fatal background pagination error
          }
        })();

        try {
          await sdkController.init({
            getAccessToken: async () => (await ensureFreshToken()) ?? '',
            getVolume: () => get().playback.muted ? 0 : get().playback.volume,
            onReady: (deviceId) => {
              if (attemptId !== runtime.connectionAttemptCounter) return;
              const firstReady = !sdkFirstReadyDone;
              sdkFirstReadyDone = true;
              set({ deviceId, localDeviceId: deviceId, sdkReady: true, connectionStatus: 'ready' });
              // Yalnız bu bağlantı denemesindeki ilk ready'de aktar; SDK'nın kendi yeniden bağlanmasında
              // kullanıcı başka cihazda çalıyor olabilir.
              if (firstReady && !isAutoRetry) void apiClient.transferPlayback(deviceId).catch(() => {});
              void get().refreshDevices();
              if (firstReady && !isAutoRetry) pushToast('Spotify oynatıcı bağlandı.', 'success');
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
              // SDK hataları (auth dahil) oturumu silmez; gerçek oturum kaybı API 401 / invalid_grant ile anlaşılır.
              pushToast(msg, 'error');
            },
            onNotReady: () => {
              if (attemptId !== runtime.connectionAttemptCounter) return;
              set({ sdkReady: false });
              pushToast('Spotify oynatıcı cihazı çevrimdışı oldu.', 'error');
            },
          });
        } catch (sdkErr) {
          // SDK yüklenemedi/başlatılamadı: API-only (uzak kumanda) modda devam et, oturumu silme.
          if (attemptId !== runtime.connectionAttemptCounter) return;
          const sdkMsg =
            sdkErr instanceof Error && sdkErr.message
              ? sdkErr.message
              : 'Spotify oynatıcı başlatılamadı.';
          pushToast(`${sdkMsg} Uzak kumanda modunda devam ediliyor.`, 'error');
        }
      } catch (err) {
        if (attemptId !== runtime.connectionAttemptCounter) return;
        if (err instanceof SpotifyAuthError) {
          get().disconnectSpotify({ message: err.message, tone: 'error' }, true);
          return;
        }
        const msg =
          err instanceof Error && err.message ? err.message : 'Spotify bağlantısı kurulamadı.';
        set({ isLoadingLibrary: false, connectionStatus: 'disconnected' });
        if (!isAutoRetry) {
          pushToast(`${msg} Oturumun korundu; biraz sonra tekrar dene.`, 'error');
        } else if (runtime.reconnectAttempts >= RECONNECT_DELAYS_MS.length) {
          pushToast("Spotify'a yeniden bağlanılamadı. Bağlan düğmesiyle tekrar deneyebilirsin.", 'error');
        }
        scheduleSpotifyReconnect(() => {
          const saved = loadSavedTokens();
          if (!saved || get().mode === 'local') {
            cancelSpotifyReconnect();
            return;
          }
          void get().connectSpotifyWithTokens(saved);
        });
      }
    },

    disconnectSpotify: (reasonToast, markReconnect = false) => {
      cancelSpotifyReconnect();
      stopRemotePolling();
      runtime.connectionAttemptCounter++;
      get().sdkController?.disconnect();
      clearSavedTokens();
      runtime.playlistsTotal = 0;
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
      cancelSpotifyReconnect();
      stopRemotePolling();
      if (runtime.sleepTimerHandle) {
        clearTimeout(runtime.sleepTimerHandle);
        runtime.sleepTimerHandle = null;
      }
      get().sdkController?.disconnect();
      runtime.playlistsTotal = 0;
      set(createDemoState());
    },

    syncRemotePlayback: async () => {
      const st = get();
      const { apiClient, mode, playbackSource } = st;
      if (!apiClient || mode !== 'spotify' || playbackSource === 'local') return;
      if (runtime.remotePollInFlight) return;
      if (Date.now() < runtime.rateLimitedUntil) return;
      if (Date.now() - runtime.lastUserCommandAt < COMMAND_GRACE_MS) return;
      runtime.remotePollInFlight = true;
      try {
        const snap = await apiClient.getPlaybackState();
        runtime.remotePollFailures = 0;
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
      } catch (err) {
        if (get().apiClient !== apiClient) return;
        if (err instanceof SpotifyAuthError) {
          get().disconnectSpotify(
            { message: 'Spotify oturumu sona erdi. Lütfen tekrar bağlan.', tone: 'error' },
            true
          );
        } else if (err instanceof SpotifyTransientError) {
          runtime.remotePollFailures++;
          if (runtime.remotePollFailures >= REMOTE_POLL_FAIL_LIMIT) {
            runtime.remotePollFailures = 0;
            set({ connectionStatus: 'disconnected' });
            if (!runtime.reconnectTimer && !runtime.reconnectInFlight) {
              scheduleSpotifyReconnect(() => {
                const saved = loadSavedTokens();
                if (!saved || get().mode === 'local') {
                  cancelSpotifyReconnect();
                  return;
                }
                void get().connectSpotifyWithTokens(saved);
              });
            }
          }
        }
        // Diğer hatalar yoklamada sessiz kalır.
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
