import { DEMO_LIKED_TRACKS, DEMO_PLAYLISTS, DEMO_PLAYLIST_TRACKS } from '../../data/demoData';
import { SpotifyApiClient } from '../../lib/spotify-api';
import { SpotifyWebPlayerController } from '../../lib/spotify-sdk';
import type { ConnectionMode, LibraryTab, LocalFolder, LocalPlaylist, PlaybackConnectionStatus, PlaybackState, RepeatMode, SessionMode, SpotifyDevice, SpotifyTokenSet, ToastItem, Track } from '../../types/spotify';
import type { PlayerStoreState } from './types';

export const runtime = {
  searchDebounceTimer: null as ReturnType<typeof setTimeout> | null,
  searchAbortController: null as AbortController | null,
  searchRequestCounter: 0,
  connectionAttemptCounter: 0,
  playlistLoadCounter: 0,
  playbackActionCounter: 0,
  sleepTimerHandle: null as ReturnType<typeof setTimeout> | null,
  remotePollTimer: null as ReturnType<typeof setInterval> | null,
  remotePollInFlight: false,
  lastUserCommandAt: 0,
  remoteVisibilityHandler: null as (() => void) | null,
};

export const REMOTE_POLL_MS = 3000;
export const LOCAL_DEVICE_POLL_MS = 10000;
export const COMMAND_GRACE_MS = 1500;
export const ENRICH_CONCURRENCY = 4;
export const ENRICH_FLUSH_MS = 250;

export function markUserCommand() {
  runtime.lastUserCommandAt = Date.now();
}

export function stopRemotePolling() {
  if (runtime.remotePollTimer) {
    clearInterval(runtime.remotePollTimer);
    runtime.remotePollTimer = null;
  }
  if (runtime.remoteVisibilityHandler) {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', runtime.remoteVisibilityHandler);
    }
    runtime.remoteVisibilityHandler = null;
  }
}

export function startRemotePolling(get: () => PlayerStoreState, attemptId: number) {
  stopRemotePolling();
  let lastRunAt = 0;
  const run = () => {
    lastRunAt = Date.now();
    void get().syncRemotePlayback();
  };
  runtime.remotePollTimer = setInterval(() => {
    if (attemptId !== runtime.connectionAttemptCounter) {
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
    runtime.remoteVisibilityHandler = () => {
      if (attemptId !== runtime.connectionAttemptCounter) {
        stopRemotePolling();
        return;
      }
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', runtime.remoteVisibilityHandler);
  }
}

export async function ensureDiskFolderTree(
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

export function createDemoState() {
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
