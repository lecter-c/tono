import { create } from 'zustand';
import {
  DEMO_ALL_TRACKS,
  DEMO_LIKED_TRACKS,
  DEMO_PLAYLISTS,
  DEMO_PLAYLIST_TRACKS,
} from '../data/demoData';
import { localAudioEngine } from '../lib/localAudioEngine';
import { SpotifyApiClient, SpotifyAuthError } from '../lib/spotify-api';
import { clearSavedTokens, refreshAccessToken, saveTokens } from '../lib/spotify-auth';
import { SpotifyWebPlayerController } from '../lib/spotify-sdk';
import type {
  ConnectionMode,
  LibraryTab,
  PlaybackConnectionStatus,
  PlaybackState,
  Playlist,
  RepeatMode,
  SpotifyDevice,
  SpotifyTokenSet,
  ToastItem,
  Track,
} from '../types/spotify';

const REPEAT_ORDER: RepeatMode[] = ['off', 'context', 'track'];

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let searchAbortController: AbortController | null = null;
let searchRequestCounter = 0;
let connectionAttemptCounter = 0;
let playlistLoadCounter = 0;
let playbackActionCounter = 0;
let sleepTimerHandle: ReturnType<typeof setTimeout> | null = null;

function createDemoState() {
  const demoPlaylistMap: Record<string, Track[]> = {};
  for (const [k, list] of Object.entries(DEMO_PLAYLIST_TRACKS)) {
    demoPlaylistMap[k] = [...list];
  }
  const firstTrack = DEMO_LIKED_TRACKS[0] ?? null;
  return {
    mode: 'demo' as ConnectionMode,
    activeView: 'liked' as LibraryTab,
    selectedPlaylistId: DEMO_PLAYLISTS[0]?.id ?? null,
    searchQuery: '',
    searchResults: [] as Track[],
    isSearching: false,
    likedTracks: [...DEMO_LIKED_TRACKS],
    likedTotal: DEMO_LIKED_TRACKS.length,
    isLoadingLibrary: false,
    playlists: DEMO_PLAYLISTS.map((p) => ({ ...p })),
    demoPlaylistTracks: demoPlaylistMap,
    activePlaylistTracks: [...(demoPlaylistMap[DEMO_PLAYLISTS[0]?.id ?? ''] ?? [])],
    savedTrackIds: new Set(DEMO_LIKED_TRACKS.map((t) => t.id)),
    playback: {
      currentTrack: firstTrack,
      isPlaying: false,
      positionMs: 42_000,
      positionUpdatedAt: Date.now(),
      durationMs: firstTrack?.durationMs ?? 0,
      volume: 0.72,
      muted: false,
      shuffle: false,
      repeatMode: 'off' as RepeatMode,
      contextUri: 'demo:liked',
    } satisfies PlaybackState,
    tokens: null as SpotifyTokenSet | null,
    deviceId: null as string | null,
    localDeviceId: null as string | null,
    devices: [] as SpotifyDevice[],
    connectionStatus: 'idle' as PlaybackConnectionStatus,
    sdkReady: false,
    needsReconnect: false,
    sleepTimerEndsAt: null as number | null,
    focusTimer: {
      presetMin: 25 as 25 | 50,
      endsAt: null as number | null,
      pausedRemainingSec: null as number | null,
      running: false,
    },
    queueTracks: [] as Track[],
    spotifyQueue: [] as Track[],
    localTracks: [] as Track[],
    sessionTracksPlayed: 0,
    sessionStartedAt: Date.now(),
    apiClient: null as SpotifyApiClient | null,
    sdkController: null as SpotifyWebPlayerController | null,
    toasts: [] as ToastItem[],
    demoQueue: [...DEMO_LIKED_TRACKS],
  };
}

export interface PlayerStoreState {
  mode: ConnectionMode;
  activeView: LibraryTab;
  selectedPlaylistId: string | null;
  searchQuery: string;
  searchResults: Track[];
  isSearching: boolean;
  likedTracks: Track[];
  likedTotal: number;
  isLoadingLibrary: boolean;
  playlists: Playlist[];
  demoPlaylistTracks: Record<string, Track[]>;
  activePlaylistTracks: Track[];
  savedTrackIds: Set<string>;
  playback: PlaybackState;
  tokens: SpotifyTokenSet | null;
  deviceId: string | null;
  localDeviceId: string | null;
  devices: SpotifyDevice[];
  connectionStatus: PlaybackConnectionStatus;
  sdkReady: boolean;
  needsReconnect: boolean;
  sleepTimerEndsAt: number | null;
  focusTimer: {
    presetMin: 25 | 50;
    endsAt: number | null;
    pausedRemainingSec: number | null;
    running: boolean;
  };
  queueTracks: Track[];
  spotifyQueue: Track[];
  localTracks: Track[];
  sessionTracksPlayed: number;
  sessionStartedAt: number;
  apiClient: SpotifyApiClient | null;
  sdkController: SpotifyWebPlayerController | null;
  toasts: ToastItem[];
  demoQueue: Track[];

  setActiveView: (view: LibraryTab) => void;
  selectPlaylist: (playlistId: string) => Promise<void>;
  setSearchQuery: (query: string) => void;
  runSearchNow: (query: string) => Promise<void>;
  playTrack: (track: Track, contextTracks?: Track[], contextUri?: string | null) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (positionMs: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  toggleMute: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeat: () => Promise<void>;
  toggleLike: (track: Track) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, track: Track) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, track: Track) => Promise<void>;
  createPlaylist: (name: string) => Promise<Playlist | null>;
  addToQueue: (track: Track) => Promise<void>;
  clearQueue: () => void;
  refreshDevices: () => Promise<void>;
  selectDevice: (targetDeviceId: string) => Promise<void>;
  refreshSpotifyQueue: () => Promise<void>;
  addLocalFiles: (files: FileList | File[]) => Promise<void>;
  clearLocalTracks: () => void;
  toggleFocusTimer: () => void;
  cycleFocusPreset: () => void;
  resetFocusTimer: () => void;
  connectSpotifyWithTokens: (tokens: SpotifyTokenSet) => Promise<void>;
  disconnectSpotify: (reasonToast?: { message: string; tone: ToastItem['tone'] }, markReconnect?: boolean) => void;
  resetToDemo: () => void;
  setSleepTimer: (minutes: number | null) => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => {
  const pushToast = (message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  };

  const handleApiError = (err: unknown, fallbackMessage: string) => {
    if (err instanceof SpotifyAuthError) {
      get().disconnectSpotify({ message: err.message, tone: 'error' }, true);
      return;
    }
    const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
    pushToast(msg, 'error');
  };

  const getCurrentDemoPosition = (pb: PlaybackState): number => {
    if (!pb.isPlaying) return pb.positionMs;
    const elapsed = Date.now() - pb.positionUpdatedAt;
    return Math.min(pb.durationMs, pb.positionMs + elapsed);
  };

  return {
    ...createDemoState(),
    pushToast,
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setActiveView: (view) => set({ activeView: view }),

    selectPlaylist: async (playlistId) => {
      const reqId = ++playlistLoadCounter;
      set({ activeView: 'playlist', selectedPlaylistId: playlistId });
      const { mode, demoPlaylistTracks, apiClient } = get();
      if (mode === 'demo') {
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
          if (reqId !== playlistLoadCounter) return;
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
        if (reqId !== playlistLoadCounter) return;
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
        if (reqId === playlistLoadCounter) {
          set({ isLoadingLibrary: false });
          handleApiError(err, 'Çalma listesi yüklenemedi.');
        }
      }
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      if (!query.trim()) {
        searchRequestCounter++;
        searchAbortController?.abort();
        set({ searchResults: [], isSearching: false });
        return;
      }
      searchDebounceTimer = setTimeout(() => {
        void get().runSearchNow(query);
      }, 220);
    },

    runSearchNow: async (query) => {
      const trimmed = query.trim();
      const requestId = ++searchRequestCounter;
      searchAbortController?.abort();

      if (!trimmed) {
        set({ searchResults: [], isSearching: false });
        return;
      }

      const { mode, apiClient } = get();
      if (mode === 'demo') {
        const q = trimmed.toLocaleLowerCase('tr');
        const matches = DEMO_ALL_TRACKS.filter(
          (t) =>
            t.name.toLocaleLowerCase('tr').includes(q) ||
            t.artist.toLocaleLowerCase('tr').includes(q)
        );
        if (requestId === searchRequestCounter) {
          set({ searchResults: matches, isSearching: false });
        }
        return;
      }

      if (!apiClient) return;
      const controller = new AbortController();
      searchAbortController = controller;
      set({ isSearching: true });

      try {
        const results = await apiClient.searchTracks(trimmed, controller.signal);
        if (requestId !== searchRequestCounter) return;
        const ids = results.map((t) => t.id);
        let savedFlags: boolean[] = [];
        try {
          savedFlags = ids.length > 0 ? await apiClient.checkSavedTracks(ids) : [];
        } catch {
          // Non-fatal
        }
        if (requestId !== searchRequestCounter) return;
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
        if (requestId === searchRequestCounter) {
          set({ isSearching: false });
          handleApiError(err, 'Arama yapılamadı.');
        }
      }
    },

    playTrack: async (track, contextTracks, contextUri = null) => {
      const actionId = ++playbackActionCounter;
      const { mode, apiClient, deviceId, playback } = get();
      if (track.localUrl) {
        try {
          const dur = await localAudioEngine.play(track, playback.muted ? 0 : playback.volume);
          if (actionId !== playbackActionCounter) return;
          set((s) => ({
            mode: 'local',
            connectionStatus: 'playing',
            sessionTracksPlayed: s.sessionTracksPlayed + 1,
            playback: {
              ...s.playback,
              currentTrack: { ...track, durationMs: dur || track.durationMs },
              isPlaying: true,
              positionMs: 0,
              positionUpdatedAt: Date.now(),
              durationMs: dur || track.durationMs,
              contextUri: 'local:files',
            },
          }));
        } catch {
          pushToast('Yerel ses dosyası oynatılamadı (format desteklenmiyor olabilir).', 'error');
        }
        return;
      }

      if (mode === 'demo' || mode === 'local') {
        localAudioEngine.pause();
        set((s) => ({
          mode: 'demo',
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
      set({ connectionStatus: 'starting' });
      try {
        if (contextUri && contextUri.startsWith('spotify:playlist:')) {
          await apiClient.play(deviceId, { context_uri: contextUri, offset: { uri: track.uri } });
        } else if (contextTracks && contextTracks.length > 0) {
          const idx = contextTracks.findIndex((t) => t.id === track.id);
          const slice = idx >= 0 ? contextTracks.slice(idx, idx + 50) : [track, ...contextTracks.slice(0, 49)];
          await apiClient.play(deviceId, { uris: slice.map((t) => t.uri), offset: { uri: track.uri } });
        } else {
          await apiClient.play(deviceId, { uris: [track.uri] });
        }
        if (actionId !== playbackActionCounter) return;
        set((s) => ({
          connectionStatus: 'playing',
          sessionTracksPlayed: s.sessionTracksPlayed + 1,
          playback: { ...s.playback, currentTrack: track, isPlaying: true, positionMs: 0, positionUpdatedAt: Date.now(), durationMs: track.durationMs },
        }));
      } catch (err) {
        if (actionId === playbackActionCounter) set({ connectionStatus: 'ready' });
        handleApiError(err, 'Parça başlatılamadı.');
      }
    },

    togglePlay: async () => {
      const { mode, playback, sdkController, apiClient, deviceId, localDeviceId } = get();
      if (mode === 'local' || playback.currentTrack?.localUrl) {
        if (playback.isPlaying) {
          localAudioEngine.pause();
          set({ connectionStatus: 'paused', playback: { ...playback, isPlaying: false } });
        } else {
          await localAudioEngine.resume().catch(() => {});
          set({ connectionStatus: 'playing', playback: { ...playback, isPlaying: true, positionUpdatedAt: Date.now() } });
        }
        return;
      }
      if (mode === 'demo') {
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
      const { mode, playback, demoQueue, localTracks, sdkController, apiClient, deviceId, localDeviceId } = get();
      if (mode === 'local' && localTracks.length > 0) {
        const idx = localTracks.findIndex((t) => t.id === playback.currentTrack?.id);
        await get().playTrack(localTracks[(idx + 1) % localTracks.length]);
        return;
      }
      if (mode === 'demo') {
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
      const { mode, playback, demoQueue, localTracks, sdkController, apiClient, deviceId, localDeviceId } = get();
      if (mode === 'local' && localTracks.length > 0) {
        const idx = localTracks.findIndex((t) => t.id === playback.currentTrack?.id);
        await get().playTrack(localTracks[(idx - 1 + localTracks.length) % localTracks.length]);
        return;
      }
      if (mode === 'demo') {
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
      const { mode, playback, sdkController, apiClient, deviceId, localDeviceId } = get();
      const clamped = Math.max(0, Math.min(playback.durationMs, Math.round(positionMs)));
      set({ playback: { ...playback, positionMs: clamped, positionUpdatedAt: Date.now() } });
      if (mode === 'local') { localAudioEngine.seek(clamped); return; }
      if (mode === 'spotify') {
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
      const { mode, sdkController, apiClient, deviceId, localDeviceId } = get();
      set((s) => ({ playback: { ...s.playback, volume: clamped, muted: clamped === 0 } }));
      if (mode === 'local') { localAudioEngine.setVolume(clamped); return; }
      if (mode === 'spotify') {
        try {
          if (deviceId && localDeviceId && deviceId !== localDeviceId && apiClient) await apiClient.setVolume(clamped * 100, deviceId);
          else await sdkController?.setVolume(clamped);
        } catch {
          // Non-fatal volume sync error
        }
      }
    },

    toggleMute: async () => {
      const { playback, mode, sdkController } = get();
      const nextMuted = !playback.muted;
      const effectiveVol = nextMuted ? 0 : playback.volume || 0.6;
      set({
        playback: {
          ...playback,
          muted: nextMuted,
          volume: nextMuted ? playback.volume : effectiveVol,
        },
      });
      if (mode === 'spotify') {
        try {
          await sdkController?.setVolume(effectiveVol);
        } catch {
          // Non-fatal
        }
      }
    },

    toggleShuffle: async () => {
      const { mode, playback, apiClient, deviceId } = get();
      const nextShuffle = !playback.shuffle;
      set({ playback: { ...playback, shuffle: nextShuffle } });
      if (mode === 'spotify' && apiClient) {
        try {
          await apiClient.setShuffle(nextShuffle, deviceId);
        } catch (err) {
          set((s) => ({ playback: { ...s.playback, shuffle: !nextShuffle } }));
          handleApiError(err, 'Karıştır durumu güncellenemedi.');
        }
      }
    },

    cycleRepeat: async () => {
      const { mode, playback, apiClient, deviceId } = get();
      const idx = REPEAT_ORDER.indexOf(playback.repeatMode);
      const nextMode = REPEAT_ORDER[(idx + 1) % REPEAT_ORDER.length];
      const prevMode = playback.repeatMode;
      set({ playback: { ...playback, repeatMode: nextMode } });
      if (mode === 'spotify' && apiClient) {
        try {
          await apiClient.setRepeat(nextMode, deviceId);
        } catch (err) {
          set((s) => ({ playback: { ...s.playback, repeatMode: prevMode } }));
          handleApiError(err, 'Tekrarlama modu güncellenemedi.');
        }
      }
    },

    toggleLike: async (track) => {
      const { mode, savedTrackIds, apiClient } = get();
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

      if (mode === 'demo') {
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

    addTrackToPlaylist: async (playlistId, track) => {
      const { mode, playlists, apiClient } = get();
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;

      if (mode === 'demo') {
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

    removeTrackFromPlaylist: async (playlistId, track) => {
      const { mode, playlists, apiClient } = get();
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;

      const prevActive = get().activePlaylistTracks;
      set((s) => ({
        playlists: s.playlists.map((p) =>
          p.id === playlistId ? { ...p, trackCount: Math.max(0, p.trackCount - 1) } : p
        ),
        demoPlaylistTracks:
          mode === 'demo'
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

      if (mode === 'demo') {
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
      const { mode, apiClient } = get();

      if (mode === 'demo') {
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

    addToQueue: async (track) => {
      const { mode, apiClient, deviceId } = get();
      set((s) => ({
        queueTracks: [...s.queueTracks, track],
        demoQueue: mode === 'demo' ? [...s.demoQueue, track] : s.demoQueue,
      }));
      if (mode === 'demo') {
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

    clearQueue: () => set({ queueTracks: [] }),

    connectSpotifyWithTokens: async (initialTokens) => {
      const attemptId = ++connectionAttemptCounter;
      get().sdkController?.disconnect();

      let activeTokens = initialTokens;
      saveTokens(activeTokens);

      let inFlightRefresh: Promise<string | null> | null = null;
      const runSharedRefresh = (): Promise<string | null> => {
        if (!inFlightRefresh) {
          inFlightRefresh = refreshAccessToken(activeTokens.clientId, activeTokens.refreshToken)
            .then((next) => {
              activeTokens = next;
              if (attemptId === connectionAttemptCounter) {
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
        if (attemptId !== connectionAttemptCounter) return;

        // Fetch first pages immediately, then paginate remaining items
        const [firstLiked, firstPlaylists] = await Promise.all([
          apiClient.getLikedTracks(0, 50),
          apiClient.getUserPlaylists(0, 50),
        ]);
        if (attemptId !== connectionAttemptCounter) return;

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

        // Background-paginate remaining playlists and liked songs
        void (async () => {
          try {
            let pOff = 50;
            while (pOff < firstPlaylists.total && attemptId === connectionAttemptCounter) {
              const page = await apiClient.getUserPlaylists(pOff, 50);
              if (attemptId !== connectionAttemptCounter || page.items.length === 0) break;
              playlistsAll.push(...page.items);
              set({ playlists: [...playlistsAll] });
              pOff += 50;
            }
            let lOff = 50;
            while (lOff < firstLiked.total && attemptId === connectionAttemptCounter) {
              const page = await apiClient.getLikedTracks(lOff, 50);
              if (attemptId !== connectionAttemptCounter || page.items.length === 0) break;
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
          onReady: (deviceId) => {
            if (attemptId !== connectionAttemptCounter) return;
            set({ deviceId, localDeviceId: deviceId, sdkReady: true, connectionStatus: 'ready' });
            void apiClient.transferPlayback(deviceId).catch(() => {});
            void get().refreshDevices();
            pushToast('Spotify oynatıcı bağlandı.', 'success');
          },
          onStateChange: (update) => {
            if (attemptId !== connectionAttemptCounter) return;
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
            if (attemptId !== connectionAttemptCounter) return;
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
        if (attemptId !== connectionAttemptCounter) return;
        const msg =
          err instanceof Error && err.message ? err.message : 'Spotify bağlantısı kurulamadı.';
        get().disconnectSpotify({ message: msg, tone: 'error' }, true);
      }
    },

    disconnectSpotify: (reasonToast, markReconnect = false) => {
      connectionAttemptCounter++;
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
      if (sleepTimerHandle) {
        clearTimeout(sleepTimerHandle);
        sleepTimerHandle = null;
      }
      get().sdkController?.disconnect();
      set(createDemoState());
    },

    setSleepTimer: (minutes) => {
      if (sleepTimerHandle) {
        clearTimeout(sleepTimerHandle);
        sleepTimerHandle = null;
      }
      if (!minutes || minutes <= 0) {
        set({ sleepTimerEndsAt: null });
        pushToast('Uyku zamanlayıcısı kapatıldı.', 'info');
        return;
      }
      const ms = minutes * 60_000;
      set({ sleepTimerEndsAt: Date.now() + ms });
      pushToast(`Uyku zamanlayıcısı: ${minutes} dakika ayarlandı.`, 'success');
      sleepTimerHandle = setTimeout(() => {
        sleepTimerHandle = null;
        set({ sleepTimerEndsAt: null });
        const st = get();
        if (st.playback.isPlaying) {
          void st.togglePlay();
        }
        pushToast('Uyku zamanlayıcısı doldu · Müzik duraklatıldı.', 'info');
      }, ms);
    },

    refreshDevices: async () => {
      const { mode, apiClient } = get();
      if (mode !== 'spotify' || !apiClient) return;
      try {
        const devices = await apiClient.getAvailableDevices();
        set({ devices });
      } catch {
        // Non-fatal
      }
    },

    selectDevice: async (targetDeviceId) => {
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

    refreshSpotifyQueue: async () => {
      const { mode, apiClient } = get();
      if (mode !== 'spotify' || !apiClient) return;
      try {
        const res = await apiClient.getQueue();
        set({ spotifyQueue: res.queue });
      } catch {
        // Non-fatal
      }
    },

    addLocalFiles: async (files) => {
      const { tracks, skipped } = await localAudioEngine.createTracksFromFiles(files);
      if (tracks.length > 0) {
        set((s) => ({
          localTracks: [...s.localTracks, ...tracks],
          activeView: 'local',
        }));
        pushToast(`${tracks.length} yerel ses dosyası eklendi (yalnızca bu cihazda).`, 'success');
      }
      if (skipped > 0) {
        pushToast(`${skipped} dosya desteklenen ses formatında değil, atlandı.`, 'info');
      }
    },

    clearLocalTracks: () => {
      const { localTracks, mode } = get();
      if (mode === 'local') localAudioEngine.pause();
      localAudioEngine.revokeTracks(localTracks);
      set({ localTracks: [] });
    },

    toggleFocusTimer: () => {
      const ft = get().focusTimer;
      if (ft.running && ft.endsAt) {
        const rem = Math.max(0, Math.ceil((ft.endsAt - Date.now()) / 1000));
        set({ focusTimer: { ...ft, running: false, endsAt: null, pausedRemainingSec: rem } });
      } else {
        const sec = ft.pausedRemainingSec && ft.pausedRemainingSec > 0 ? ft.pausedRemainingSec : ft.presetMin * 60;
        set({ focusTimer: { ...ft, running: true, endsAt: Date.now() + sec * 1000, pausedRemainingSec: null } });
      }
    },

    cycleFocusPreset: () => {
      const ft = get().focusTimer;
      const nextPreset: 25 | 50 = ft.presetMin === 25 ? 50 : 25;
      set({
        focusTimer: { presetMin: nextPreset, endsAt: null, pausedRemainingSec: null, running: false },
      });
    },

    resetFocusTimer: () => {
    const ft = get().focusTimer;
    set({
      focusTimer: { ...ft, endsAt: null, pausedRemainingSec: null, running: false },
    });
  },
};
});

if (typeof window !== 'undefined') {
  localAudioEngine.setCallbacks(
    () => {
      const st = usePlayerStore.getState();
      if (st.mode !== 'local') return;
      if (st.playback.repeatMode === 'track' && st.playback.currentTrack) {
        void st.playTrack(st.playback.currentTrack);
      } else {
        void st.nextTrack();
      }
    },
    (posMs, durMs) => {
      const st = usePlayerStore.getState();
      if (st.mode !== 'local') return;
      if (durMs > 0 && st.playback.durationMs !== Math.round(durMs)) {
        usePlayerStore.setState({
          playback: {
            ...st.playback,
            positionMs: Math.round(posMs),
            positionUpdatedAt: Date.now(),
            durationMs: Math.round(durMs),
          },
        });
      }
    },
    () => {
      const st = usePlayerStore.getState();
      if (st.mode !== 'local' || st.localTracks.length < 2) return;
      const idx = st.localTracks.findIndex((t) => t.id === st.playback.currentTrack?.id);
      const next = st.localTracks[(idx + 1) % st.localTracks.length];
      if (next) void localAudioEngine.play(next, st.playback.volume, true);
    }
  );
}
