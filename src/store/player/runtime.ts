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
  focusTimerHandle: null as ReturnType<typeof setTimeout> | null,
  remotePollTimer: null as ReturnType<typeof setInterval> | null,
  remotePollInFlight: false,
  /** Art arda başarısız (geçici hata) uzak yoklama sayısı. */
  remotePollFailures: 0,
  lastUserCommandAt: 0,
  rateLimitedUntil: 0,
  /** Son Spotify bağlantısında bildirilen toplam çalma listesi sayısı (yarım kalan sayfalamayı sürdürmek için). */
  playlistsTotal: 0,
  remoteVisibilityHandler: null as (() => void) | null,
  reconnectTimer: null as ReturnType<typeof setTimeout> | null,
  reconnectAttempts: 0,
  reconnectInFlight: false,
  reconnectOnlineHandler: null as (() => void) | null,
  /** Katalog okuması başarısızsa true: üzerine yazıp veri kaybetmemek için kayıt durdurulur. */
  catalogLoadFailed: false,
  /** 'idb-missing': IndexedDB yok (özel pencere vb.); 'other': okuma hatası. */
  catalogLoadFailedReason: 'other' as 'idb-missing' | 'other',
  /** Son bildirim zamanı (0 = hiç). İlk hatada, sonra her 5 dakikada bir gösterilir. */
  catalogLoadFailedToastAt: 0,
  /** Son yeniden okuma denemesi zamanı (en fazla 30 sn'de bir). */
  catalogRetryAt: 0,
  catalogRetryInFlight: false,
  catalogSaveFailedToasted: false,
  /** Başka pencere yedeği geri yükledi; bu pencere yeniden yüklenene dek katalog yazmaz. */
  restorePending: false,
};

export const CATALOG_RETRY_MS = 30_000;
export const CATALOG_TOAST_REPEAT_MS = 5 * 60_000;
export const CATALOG_MSG_NO_IDB = 'Bu tarayıcı modunda yerel kütüphane kaydedilemiyor (özel pencere?).';
export const CATALOG_MSG_READ_FAIL = 'Yerel katalog okunamadı; bu oturumdaki değişiklikler şimdilik kaydedilmiyor.';

/** Diskten okunan kataloğu bellekteki state ile id bazında birleştirir (hydrate ve kurtarma ortak). */
export function mergeCatalogIntoState(
  s: Pick<PlayerStoreState, 'localPlaylists' | 'localLikedIds'>,
  catalog: { playlists: LocalPlaylist[]; likedIds: string[] } | null,
  opts: { unionLiked?: boolean } = {}
): { localPlaylists: LocalPlaylist[]; localLikedIds: Set<string> } {
  if (!catalog) return { localPlaylists: s.localPlaylists, localLikedIds: s.localLikedIds };
  const ids = new Set(catalog.playlists.map((p) => p.id));
  const addedMeanwhile = s.localPlaylists.filter((p) => !ids.has(p.id));
  const memById = new Map(s.localPlaylists.map((p) => [p.id, p]));
  // Aynı id'de daha yeni (updatedAt) olan kazanır; eşitse veya zaman damgası yoksa disk.
  const diskPlaylists = catalog.playlists.map((d) => {
    const mem = memById.get(d.id);
    if (!mem) return d;
    const memAt = typeof mem.updatedAt === 'number' ? mem.updatedAt : -Infinity;
    const diskAt = typeof d.updatedAt === 'number' ? d.updatedAt : -Infinity;
    return memAt > diskAt ? mem : d;
  });
  return {
    localPlaylists: [...addedMeanwhile, ...diskPlaylists],
    localLikedIds: opts.unionLiked
      ? new Set([...catalog.likedIds, ...s.localLikedIds])
      : new Set(catalog.likedIds),
  };
}

export const RECONNECT_DELAYS_MS = [5_000, 15_000, 45_000, 120_000, 120_000, 120_000];

/** Zamanlayıcıyı ve 'online' dinleyicisini iptal eder (sayaç korunur). */
export function clearReconnectTimer() {
  if (runtime.reconnectTimer) {
    clearTimeout(runtime.reconnectTimer);
    runtime.reconnectTimer = null;
  }
  if (runtime.reconnectOnlineHandler) {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', runtime.reconnectOnlineHandler);
    }
    runtime.reconnectOnlineHandler = null;
  }
}

/** Otomatik yeniden bağlanmayı tamamen durdurur ve sayacı sıfırlar. */
export function cancelSpotifyReconnect() {
  clearReconnectTimer();
  runtime.reconnectAttempts = 0;
  runtime.reconnectInFlight = false;
  runtime.remotePollFailures = 0;
}

/**
 * Geçici hata sonrası geri çekilmeli yeniden deneme planlar.
 * `run` çağrıldığında zamanlayıcı temizlenmiş olur; başarısız olursa çağıran tekrar planlar.
 */
export function scheduleSpotifyReconnect(run: () => void) {
  clearReconnectTimer();
  if (runtime.reconnectAttempts >= RECONNECT_DELAYS_MS.length) return;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const fire = () => {
    clearReconnectTimer();
    runtime.reconnectAttempts++;
    runtime.reconnectInFlight = true;
    run();
  };
  const base = RECONNECT_DELAYS_MS[runtime.reconnectAttempts];
  const wait = runtime.reconnectAttempts === 0
    ? Math.max(base, runtime.rateLimitedUntil - Date.now())
    : base;
  // Çevrimdışıyken zamanlayıcı kurulmaz; yalnızca 'online' olayı bekler.
  if (!offline) runtime.reconnectTimer = setTimeout(fire, wait);
  if (typeof window !== 'undefined') {
    runtime.reconnectOnlineHandler = fire;
    window.addEventListener('online', fire);
  }
}

export const REMOTE_POLL_MS = 3000;
export const REMOTE_POLL_FAIL_LIMIT = 3;
export const LOCAL_DEVICE_POLL_MS = 10000;
export const COMMAND_GRACE_MS = 1500;
export const ENRICH_CONCURRENCY = 4;
export const ENRICH_FLUSH_MS = 250;

export function markUserCommand() {
  runtime.lastUserCommandAt = Date.now();
}

export function stopRemotePolling() {
  runtime.remotePollFailures = 0;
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
    scanState: { active: false, found: 0, label: null as string | null },
    sessionTracksPlayed: 0,
    sessionStartedAt: Date.now(),
    apiClient: null as SpotifyApiClient | null,
    sdkController: null as SpotifyWebPlayerController | null,
    toasts: [] as ToastItem[],
    demoQueue: [...DEMO_LIKED_TRACKS],
  };
}
