import { create } from 'zustand';
import {
  DEMO_ALL_TRACKS,
  DEMO_LIKED_TRACKS,
  DEMO_PLAYLISTS,
  DEMO_PLAYLIST_TRACKS,
} from '../data/demoData';
import { localAudioEngine } from '../lib/localAudioEngine';
import { probeDurationMs, readAudioTags } from '../lib/audioTags';
import {
  clearLocalTrackRecords,
  getSavedDirectoryHandleEntries,
  loadLocalCatalogState,
  loadLocalTrackRecords,
  removeDirectoryHandle,
  saveDirectoryHandle,
  saveLocalCatalogState,
  saveLocalTrackRecords,
  scanDirectoryAudioFiles,
} from '../lib/localCatalogDb';
import { SpotifyApiClient, SpotifyAuthError } from '../lib/spotify-api';
import { clearSavedTokens, refreshAccessToken, saveTokens } from '../lib/spotify-auth';
import { SpotifyWebPlayerController } from '../lib/spotify-sdk';
import type {
  ConnectionMode,
  LibraryTab,
  LocalFolder,
  LocalPlaylist,
  PlaybackConnectionStatus,
  PlaybackState,
  Playlist,
  RepeatMode,
  SessionMode,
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
let remotePollTimer: ReturnType<typeof setInterval> | null = null;
let remotePollInFlight = false;
let lastUserCommandAt = 0;
let remoteVisibilityHandler: (() => void) | null = null;

export const REMOTE_POLL_MS = 3000;
const LOCAL_DEVICE_POLL_MS = 10000;
const COMMAND_GRACE_MS = 1500;
const ENRICH_CONCURRENCY = 4;
const ENRICH_FLUSH_MS = 250;

function markUserCommand() {
  lastUserCommandAt = Date.now();
}

function stopRemotePolling() {
  if (remotePollTimer) {
    clearInterval(remotePollTimer);
    remotePollTimer = null;
  }
  if (remoteVisibilityHandler) {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', remoteVisibilityHandler);
    }
    remoteVisibilityHandler = null;
  }
}

function startRemotePolling(get: () => PlayerStoreState, attemptId: number) {
  stopRemotePolling();
  let lastRunAt = 0;
  const run = () => {
    lastRunAt = Date.now();
    void get().syncRemotePlayback();
  };
  remotePollTimer = setInterval(() => {
    if (attemptId !== connectionAttemptCounter) {
      stopRemotePolling();
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    const { deviceId, localDeviceId } = get();
    const onOwnDevice = localDeviceId !== null && deviceId === localDeviceId;
    if (onOwnDevice && Date.now() - lastRunAt < LOCAL_DEVICE_POLL_MS) return;
    run();
  }, REMOTE_POLL_MS);
  if (typeof document !== 'undefined') {
    remoteVisibilityHandler = () => {
      if (attemptId !== connectionAttemptCounter) {
        stopRemotePolling();
        return;
      }
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', remoteVisibilityHandler);
  }
}

async function ensureDiskFolderTree(
  folders: LocalFolder[],
  cache: Map<string, string>,
  segments: string[],
  dirHandleKey: string
): Promise<string | null> {
  let parentId: string | null = null;
  let pathKey = '';
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    pathKey = pathKey ? `${pathKey}/${seg}` : seg;
    const cacheKey = `${dirHandleKey}:${pathKey}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      parentId = cached;
      continue;
    }
    const existing = folders.find(
      (f) => f.kind === 'disk' && f.dirHandleKey === dirHandleKey && f.parentId === parentId && f.name === seg
    );
    if (existing) {
      cache.set(cacheKey, existing.id);
      parentId = existing.id;
      continue;
    }
    const id = `local-dir-${dirHandleKey}-${i}-${Math.random().toString(36).slice(2, 6)}`;
    folders.push({
      id,
      name: seg,
      parentId,
      kind: 'disk',
      dirHandleKey,
      needsReconnect: false,
      createdAt: Date.now(),
    });
    cache.set(cacheKey, id);
    parentId = id;
  }
  return parentId;
}

function createDemoState() {
  const demoPlaylistMap: Record<string, Track[]> = {};
  for (const [k, list] of Object.entries(DEMO_PLAYLIST_TRACKS)) {
    demoPlaylistMap[k] = [...list];
  }
  const firstTrack = DEMO_LIKED_TRACKS[0] ?? null;
  return {
    mode: 'demo' as ConnectionMode,
    sessionMode: 'demo' as SessionMode,
    playbackSource: 'demo' as ConnectionMode,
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
    localPlaybackTracks: [] as Track[],
    localFolders: [] as LocalFolder[],
    localPlaylists: [] as LocalPlaylist[],
    localLikedIds: new Set<string>(),
    selectedLocalPlaylistId: null as string | null,
    selectedLocalFolderId: null as string | null,
    localCatalogFilter: 'all' as 'all' | 'liked' | 'playlist' | 'folder',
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
  sessionMode: SessionMode;
  playbackSource: ConnectionMode;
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
  localPlaybackTracks: Track[];
  localFolders: LocalFolder[];
  localPlaylists: LocalPlaylist[];
  localLikedIds: Set<string>;
  selectedLocalPlaylistId: string | null;
  selectedLocalFolderId: string | null;
  localCatalogFilter: 'all' | 'liked' | 'playlist' | 'folder';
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
  addTracksToPlaylist: (playlistId: string, tracks: Track[]) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, track: Track) => Promise<void>;
  createPlaylist: (name: string) => Promise<Playlist | null>;
  deletePlaylist: (playlistId: string) => Promise<boolean>;
  renamePlaylist: (playlistId: string, name: string) => Promise<boolean>;
  duplicatePlaylist: (playlistId: string) => Promise<Playlist | null>;
  addToQueue: (track: Track) => Promise<void>;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  refreshDevices: () => Promise<void>;
  selectDevice: (targetDeviceId: string) => Promise<void>;
  refreshSpotifyQueue: () => Promise<void>;
  addLocalFiles: (files: FileList | File[]) => Promise<void>;
  clearLocalTracks: () => void;
  hydrateLocalCatalog: () => Promise<void>;
  connectLocalDirectory: (dirHandle: FileSystemDirectoryHandle, existingKey?: string) => Promise<void>;
  reconnectLocalFolder: (folderId: string) => Promise<void>;
  setLocalCatalogFilter: (
    filter: 'all' | 'liked' | 'playlist' | 'folder',
    targetId?: string | null
  ) => void;
  createLocalFolder: (name: string, parentId?: string | null) => LocalFolder | null;
  renameLocalFolder: (folderId: string, name: string) => void;
  deleteLocalFolder: (folderId: string) => void;
  createLocalPlaylist: (
    name: string,
    folderId?: string | null,
    initialTrackIds?: string[]
  ) => LocalPlaylist | null;
  renameLocalPlaylist: (playlistId: string, name: string) => void;
  duplicateLocalPlaylist: (playlistId: string) => LocalPlaylist | null;
  deleteLocalPlaylist: (playlistId: string) => void;
  moveLocalPlaylistToFolder: (playlistId: string, folderId: string | null) => void;
  addTracksToLocalPlaylist: (playlistId: string, trackIds: string[]) => void;
  removeTracksFromLocalPlaylist: (playlistId: string, trackIds: string[]) => void;
  reorderLocalPlaylistTrack: (playlistId: string, fromIndex: number, toIndex: number) => void;
  createPlaylistFromFolder: (folderId: string) => LocalPlaylist | null;
  addTracksToQueueBatch: (tracks: Track[]) => Promise<void>;
  toggleFocusTimer: () => void;
  cycleFocusPreset: () => void;
  resetFocusTimer: () => void;
  connectSpotifyWithTokens: (tokens: SpotifyTokenSet) => Promise<void>;
  syncRemotePlayback: () => Promise<void>;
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

  const persistLocalCatalog = () => {
    const st = get();
    void saveLocalCatalogState({
      folders: st.localFolders,
      playlists: st.localPlaylists,
      likedIds: Array.from(st.localLikedIds),
    });
  };

  const enrichLocalTracksInBackground = async (
    tracks: Track[],
    opts?: { persistRecords?: boolean }
  ): Promise<void> => {
    const queue = tracks.filter((t) => t.tagsResolved !== true && Boolean(t.localUrl));
    if (queue.length === 0) return;
    const pending = new Map<string, { patch: Partial<Track>; blob: Blob | null; src: Track }>();
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (pending.size === 0) return;
      const batch = new Map(pending);
      pending.clear();
      const patchOf = (t: Track): Track => {
        const entry = batch.get(t.id);
        return entry ? { ...t, ...entry.patch } : t;
      };
      set((s) => {
        const cur = s.playback.currentTrack;
        const curEntry = cur ? batch.get(cur.id) : undefined;
        let nextPlayback = s.playback;
        if (cur && curEntry) {
          const { durationMs: patchedDuration, ...rest } = curEntry.patch;
          nextPlayback = {
            ...s.playback,
            currentTrack: { ...cur, ...rest, durationMs: patchedDuration ?? cur.durationMs },
            durationMs: s.playback.durationMs === 0 && patchedDuration ? patchedDuration : s.playback.durationMs,
          };
        }
        return {
          localTracks: s.localTracks.map(patchOf),
          localPlaybackTracks: s.localPlaybackTracks.map(patchOf),
          playback: nextPlayback,
        };
      });
      if (opts?.persistRecords) {
        const records = Array.from(batch.values())
          .filter((e) => e.blob)
          .map((e) => {
            const merged = { ...e.src, ...e.patch };
            return {
              id: merged.id,
              name: merged.name,
              artist: merged.artist,
              durationMs: merged.durationMs,
              folderId: merged.folderId ?? null,
              relativePath: merged.relativePath,
              file: e.blob as Blob,
            };
          });
        if (records.length > 0) void saveLocalTrackRecords(records).catch(() => {});
      }
    };

    const schedule = () => {
      if (!flushTimer) flushTimer = setTimeout(flush, ENRICH_FLUSH_MS);
    };

    const processOne = async (track: Track) => {
      try {
        const blob = await (await fetch(track.localUrl as string)).blob();
        const tags = await readAudioTags(blob, track.relativePath ?? track.name);
        const probed = track.durationMs > 0 ? 0 : await probeDurationMs(track.localUrl as string);
        pending.set(track.id, {
          src: track,
          blob,
          patch: {
            name: tags.title || track.name,
            artist: tags.artist || track.artist,
            album: tags.album,
            durationMs: probed > 0 ? probed : track.durationMs,
            tagsResolved: true,
          },
        });
      } catch {
        pending.set(track.id, { src: track, blob: null, patch: { tagsResolved: true } });
      }
      schedule();
    };

    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const t = queue[cursor++];
        await processOne(t);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(ENRICH_CONCURRENCY, queue.length) }, () => worker())
    );
    flush();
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

      const { sessionMode, mode, apiClient } = get();
      const isDemo = sessionMode === 'demo' && mode !== 'spotify' && !apiClient;
      if (isDemo) {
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
      markUserCommand();
      const actionId = ++playbackActionCounter;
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
          if (actionId !== playbackActionCounter) return;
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
          if (actionId !== playbackActionCounter) return;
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

        startRemotePolling(get, attemptId);
        void get().syncRemotePlayback();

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
          getVolume: () => get().playback.muted ? 0 : get().playback.volume,
          onReady: (deviceId) => {
            if (attemptId !== connectionAttemptCounter) return;
            set({ deviceId, localDeviceId: deviceId, sdkReady: true, connectionStatus: 'ready' });
            void apiClient.transferPlayback(deviceId).catch(() => {});
            void get().refreshDevices();
            pushToast('Spotify oynatıcı bağlandı.', 'success');
          },
          onStateChange: (update) => {
            if (attemptId !== connectionAttemptCounter) return;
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
      stopRemotePolling();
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
      stopRemotePolling();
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

    syncRemotePlayback: async () => {
      const st = get();
      const { apiClient, mode, playbackSource } = st;
      if (!apiClient || mode !== 'spotify' || playbackSource === 'local') return;
      if (remotePollInFlight) return;
      if (Date.now() - lastUserCommandAt < COMMAND_GRACE_MS) return;
      remotePollInFlight = true;
      try {
        const snap = await apiClient.getPlaybackState();
        const cur = get();
        if (cur.apiClient !== apiClient || cur.mode !== 'spotify' || cur.playbackSource === 'local') return;
        if (Date.now() - lastUserCommandAt < COMMAND_GRACE_MS) return;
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
        remotePollInFlight = false;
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

    addLocalFiles: async (files) => {
      const fileList = Array.from(files);
      const { tracks, skipped } = await localAudioEngine.createTracksFromFiles(fileList);
      if (tracks.length > 0) {
        const existingIds = new Set(get().localTracks.map((t) => t.id));
        const uniqueNew = tracks.filter((t) => !existingIds.has(t.id));
        if (uniqueNew.length > 0) {
          set((s) => ({
            localTracks: [...s.localTracks, ...uniqueNew],
            activeView: 'local',
          }));
          const recordsToSave = uniqueNew
            .map((t) => {
              const matchedFile = fileList.find(
                (f) => `local-${f.webkitRelativePath || f.name}-${f.size}-${f.lastModified}` === t.id
              );
              return matchedFile
                ? {
                    id: t.id,
                    name: t.name,
                    artist: t.artist,
                    durationMs: t.durationMs,
                    folderId: t.folderId ?? null,
                    relativePath: t.relativePath,
                    file: matchedFile,
                  }
                : null;
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));
          const res = await saveLocalTrackRecords(recordsToSave);
          // Enrich only after the initial records are written so enriched data is never overwritten.
          void enrichLocalTracksInBackground(uniqueNew, { persistRecords: true });
          if (res.quotaExceeded) {
            pushToast('Tarayıcı depolama alanı doldu; bazı dosyalar kalıcı kaydedilemedi.', 'error');
          } else {
            pushToast(`${uniqueNew.length} yerel ses dosyası eklendi.`, 'success');
          }
        } else {
          set({ activeView: 'local' });
          pushToast('Seçilen dosyalar zaten kütüphanede mevcut.', 'info');
        }
      }
      if (skipped > 0) {
        pushToast(`${skipped} dosya desteklenen ses formatında değil, atlandı.`, 'info');
      }
    },

    clearLocalTracks: () => {
      const { localTracks, playbackSource, mode } = get();
      if (playbackSource === 'local' || mode === 'local') localAudioEngine.pause();
      localAudioEngine.revokeTracks(localTracks);
      void clearLocalTrackRecords();
      set({
        localTracks: [],
        localPlaybackTracks: [],
        localFolders: [],
        localPlaylists: [],
        localLikedIds: new Set<string>(),
        selectedLocalPlaylistId: null,
        selectedLocalFolderId: null,
        localCatalogFilter: 'all',
      });
      persistLocalCatalog();
    },

    hydrateLocalCatalog: async () => {
      const [catalog, storedRecords, dirEntries] = await Promise.all([
        loadLocalCatalogState(),
        loadLocalTrackRecords(),
        getSavedDirectoryHandleEntries(),
      ]);

      const restoredTracks: Track[] = [];
      for (const rec of storedRecords) {
        if (!rec.file) continue;
        const url = URL.createObjectURL(rec.file);
        restoredTracks.push({
          id: rec.id,
          uri: `local:track:${rec.relativePath ?? rec.name}`,
          name: rec.name,
          artist: rec.artist,
          durationMs: rec.durationMs,
          localUrl: url,
          isLocal: true,
          folderId: rec.folderId ?? null,
          relativePath: rec.relativePath,
          tagsResolved: rec.artist !== 'Yerel Ses Dosyası' && rec.durationMs > 0,
        });
      }

      const baseFolders: LocalFolder[] = catalog?.folders ?? [];
      const updatedFolders: LocalFolder[] = [...baseFolders];
      const existingTrackIds = new Set(restoredTracks.map((t) => t.id));
      const scannedTracks: Track[] = [];

      for (const entry of dirEntries) {
        const res = await scanDirectoryAudioFiles(entry.handle, { requestPermission: false });
        const rootFolder = updatedFolders.find((f) => f.dirHandleKey === entry.key && f.parentId === null);
        if (!res.permissionGranted) {
          if (rootFolder) {
            rootFolder.needsReconnect = true;
          } else {
            updatedFolders.push({
              id: `local-dir-${entry.key}`,
              name: entry.folderName,
              parentId: null,
              kind: 'disk',
              dirHandleKey: entry.key,
              needsReconnect: true,
              createdAt: Date.now(),
            });
          }
          continue;
        }
        if (rootFolder) rootFolder.needsReconnect = false;
        const folderIdMap = new Map<string, string>();
        if (rootFolder) folderIdMap.set(entry.folderName, rootFolder.id);

        for (const item of res.entries) {
          const targetFolderId = await ensureDiskFolderTree(
            updatedFolders,
            folderIdMap,
            item.folderSegments,
            entry.key
          );
          const { tracks } = await localAudioEngine.createTracksFromFiles([item.file], {
            folderId: targetFolderId,
            relativePaths: [item.relativePath],
          });
          for (const t of tracks) {
            if (!existingTrackIds.has(t.id)) {
              existingTrackIds.add(t.id);
              scannedTracks.push(t);
            }
          }
        }
      }

      const mergedTracks = [...restoredTracks, ...scannedTracks];
      set((s) => ({
        localTracks: mergedTracks.length > 0 ? mergedTracks : s.localTracks,
        localFolders: updatedFolders,
        localPlaylists: catalog?.playlists ?? s.localPlaylists,
        localLikedIds: catalog?.likedIds ? new Set(catalog.likedIds) : s.localLikedIds,
      }));
      void enrichLocalTracksInBackground(restoredTracks, { persistRecords: true });
      void enrichLocalTracksInBackground(scannedTracks);
    },

    connectLocalDirectory: async (dirHandle, existingKey) => {
      const key = existingKey ?? (await saveDirectoryHandle(dirHandle));
      const res = await scanDirectoryAudioFiles(dirHandle, { requestPermission: true });
      if (!res.permissionGranted) {
        pushToast('Klasör okuma izni verilmedi.', 'error');
        return;
      }

      const nextFolders = [...get().localFolders];
      const folderIdMap = new Map<string, string>();
      const existingRoot = nextFolders.find((f) => f.dirHandleKey === key && f.parentId === null);
      if (existingRoot) {
        existingRoot.needsReconnect = false;
        folderIdMap.set(dirHandle.name, existingRoot.id);
      }

      const existingIds = new Set(get().localTracks.map((t) => t.id));
      const newTracks: Track[] = [];
      for (const item of res.entries) {
        const targetFolderId = await ensureDiskFolderTree(
          nextFolders,
          folderIdMap,
          item.folderSegments,
          key
        );
        const { tracks } = await localAudioEngine.createTracksFromFiles([item.file], {
          folderId: targetFolderId,
          relativePaths: [item.relativePath],
        });
        for (const t of tracks) {
          if (!existingIds.has(t.id)) {
            existingIds.add(t.id);
            newTracks.push(t);
          }
        }
      }

      set((s) => ({
        localFolders: nextFolders,
        localTracks: [...s.localTracks, ...newTracks],
        activeView: 'local',
      }));
      persistLocalCatalog();
      void enrichLocalTracksInBackground(newTracks);
      pushToast(
        newTracks.length > 0
          ? `"${dirHandle.name}" klasöründen ${newTracks.length} parça eklendi.`
          : `"${dirHandle.name}" tarandı; yeni parça bulunamadı.`,
        'success'
      );
    },

    reconnectLocalFolder: async (folderId) => {
      const folder = get().localFolders.find((f) => f.id === folderId);
      if (!folder?.dirHandleKey) return;
      const entries = await getSavedDirectoryHandleEntries();
      const matched = entries.find((e) => e.key === folder.dirHandleKey);
      if (!matched) {
        pushToast('Kayıtlı klasör referansı bulunamadı, lütfen klasörü yeniden bağlayın.', 'error');
        return;
      }
      await get().connectLocalDirectory(matched.handle, matched.key);
    },

    setLocalCatalogFilter: (filter, targetId = null) => {
      set({
        localCatalogFilter: filter,
        selectedLocalPlaylistId: filter === 'playlist' ? targetId : null,
        selectedLocalFolderId: filter === 'folder' ? targetId : null,
      });
    },

    createLocalFolder: (name, parentId = null) => {
      const clean = name.trim();
      if (!clean) return null;
      const folder: LocalFolder = {
        id: `local-fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        parentId,
        kind: 'virtual',
        createdAt: Date.now(),
      };
      set((s) => ({ localFolders: [...s.localFolders, folder] }));
      persistLocalCatalog();
      pushToast(`"${clean}" klasörü oluşturuldu.`, 'success');
      return folder;
    },

    renameLocalFolder: (folderId, name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        localFolders: s.localFolders.map((f) => (f.id === folderId ? { ...f, name: clean } : f)),
      }));
      persistLocalCatalog();
      pushToast(`Klasör adı "${clean}" olarak güncellendi.`, 'success');
    },

    deleteLocalFolder: (folderId) => {
      const target = get().localFolders.find((f) => f.id === folderId);
      if (!target) return;
      if (target.dirHandleKey && target.parentId === null) {
        void removeDirectoryHandle(target.dirHandleKey);
      }
      set((s) => {
        const remainingFolders = s.localFolders
          .filter((f) => f.id !== folderId)
          .map((f) => (f.parentId === folderId ? { ...f, parentId: target.parentId } : f));
        const movedPlaylists = s.localPlaylists.map((p) =>
          p.folderId === folderId ? { ...p, folderId: null, updatedAt: Date.now() } : p
        );
        const wasSelected = s.localCatalogFilter === 'folder' && s.selectedLocalFolderId === folderId;
        return {
          localFolders: remainingFolders,
          localPlaylists: movedPlaylists,
          selectedLocalFolderId: wasSelected ? null : s.selectedLocalFolderId,
          localCatalogFilter: wasSelected ? 'all' : s.localCatalogFilter,
        };
      });
      persistLocalCatalog();
      pushToast(`"${target.name}" klasörü kaldırıldı (diskteki dosyalar silinmedi).`, 'info');
    },

    createLocalPlaylist: (name, folderId = null, initialTrackIds = []) => {
      const clean = name.trim();
      if (!clean) return null;
      const now = Date.now();
      const pl: LocalPlaylist = {
        id: `local-pl-${now}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        folderId,
        trackIds: Array.from(new Set(initialTrackIds)),
        createdAt: now,
        updatedAt: now,
      };
      set((s) => ({
        localPlaylists: [pl, ...s.localPlaylists],
      }));
      persistLocalCatalog();
      pushToast(`"${clean}" yerel çalma listesi oluşturuldu.`, 'success');
      return pl;
    },

    renameLocalPlaylist: (playlistId, name) => {
      const clean = name.trim();
      if (!clean) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId ? { ...p, name: clean, updatedAt: Date.now() } : p
        ),
      }));
      persistLocalCatalog();
      pushToast(`Yerel liste adı "${clean}" olarak güncellendi.`, 'success');
    },

    duplicateLocalPlaylist: (playlistId) => {
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return null;
      return get().createLocalPlaylist(`${target.name} (Kopya)`, target.folderId, [...target.trackIds]);
    },

    deleteLocalPlaylist: (playlistId) => {
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => {
        const wasOpen = s.localCatalogFilter === 'playlist' && s.selectedLocalPlaylistId === playlistId;
        return {
          localPlaylists: s.localPlaylists.filter((p) => p.id !== playlistId),
          selectedLocalPlaylistId: wasOpen ? null : s.selectedLocalPlaylistId,
          localCatalogFilter: wasOpen ? 'all' : s.localCatalogFilter,
        };
      });
      persistLocalCatalog();
      pushToast(`"${target.name}" yerel çalma listesi silindi.`, 'info');
    },

    moveLocalPlaylistToFolder: (playlistId, folderId) => {
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId ? { ...p, folderId, updatedAt: Date.now() } : p
        ),
      }));
      persistLocalCatalog();
    },

    addTracksToLocalPlaylist: (playlistId, trackIds) => {
      if (trackIds.length === 0) return;
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) => {
          if (p.id !== playlistId) return p;
          const existing = new Set(p.trackIds);
          const merged = [...p.trackIds];
          for (const id of trackIds) {
            if (!existing.has(id)) {
              existing.add(id);
              merged.push(id);
            }
          }
          return { ...p, trackIds: merged, updatedAt: Date.now() };
        }),
      }));
      persistLocalCatalog();
      pushToast(`"${target.name}" listesine eklendi.`, 'success');
    },

    removeTracksFromLocalPlaylist: (playlistId, trackIds) => {
      if (trackIds.length === 0) return;
      const removeSet = new Set(trackIds);
      const target = get().localPlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) =>
          p.id === playlistId
            ? {
                ...p,
                trackIds: p.trackIds.filter((id) => !removeSet.has(id)),
                updatedAt: Date.now(),
              }
            : p
        ),
      }));
      persistLocalCatalog();
      pushToast(`"${target.name}" listesinden çıkarıldı.`, 'info');
    },

    reorderLocalPlaylistTrack: (playlistId, fromIndex, toIndex) => {
      set((s) => ({
        localPlaylists: s.localPlaylists.map((p) => {
          if (p.id !== playlistId) return p;
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= p.trackIds.length ||
            toIndex >= p.trackIds.length ||
            fromIndex === toIndex
          ) {
            return p;
          }
          const next = [...p.trackIds];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { ...p, trackIds: next, updatedAt: Date.now() };
        }),
      }));
      persistLocalCatalog();
    },

    createPlaylistFromFolder: (folderId) => {
      const { localFolders, localTracks } = get();
      const folder = localFolders.find((f) => f.id === folderId);
      if (!folder) return null;
      const collectIds = (rootId: string): Set<string> => {
        const ids = new Set<string>([rootId]);
        let added = true;
        while (added) {
          added = false;
          for (const f of localFolders) {
            if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
              ids.add(f.id);
              added = true;
            }
          }
        }
        return ids;
      };
      const folderIds = collectIds(folderId);
      const matchingTracks = localTracks.filter((t) => t.folderId && folderIds.has(t.folderId));
      return get().createLocalPlaylist(
        folder.name,
        folder.parentId,
        matchingTracks.map((t) => t.id)
      );
    },

    addTracksToQueueBatch: async (tracks) => {
      for (const t of tracks) {
        await get().addToQueue(t);
      }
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
      if (st.playbackSource !== 'local' && st.mode !== 'local') return;
      if (st.playback.repeatMode === 'track' && st.playback.currentTrack) {
        void st.playTrack(st.playback.currentTrack, st.localPlaybackTracks, st.playback.contextUri);
      } else {
        void st.nextTrack();
      }
    },
    (posMs, durMs) => {
      const st = usePlayerStore.getState();
      if (st.playbackSource !== 'local' && st.mode !== 'local') return;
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
      const pool = st.localPlaybackTracks.length > 0 ? st.localPlaybackTracks : st.localTracks;
      if ((st.playbackSource !== 'local' && st.mode !== 'local') || pool.length < 2) return;
      const idx = pool.findIndex((t) => t.id === st.playback.currentTrack?.id);
      const next = pool[(idx + 1) % pool.length];
      if (next) void localAudioEngine.play(next, st.playback.volume, true);
    }
  );
}
