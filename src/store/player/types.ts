import type { StoreApi } from 'zustand';
import type { SpotifyApiClient } from '../../lib/spotify-api';
import type { SpotifyWebPlayerController } from '../../lib/spotify-sdk';
import type {
  ConnectionMode,
  LibraryTab,
  LocalFolder,
  LocalPlaylist,
  PlaybackConnectionStatus,
  PlaybackState,
  Playlist,
  SessionMode,
  SpotifyDevice,
  SpotifyTokenSet,
  ToastItem,
  Track,
} from '../../types/spotify';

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
  /** Folder scan progress; `active` blocks a second concurrent scan. */
  scanState: { active: boolean; found: number; label: string | null };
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
  playTrack: (
    track: Track,
    contextTracks?: Track[],
    contextUri?: string | null,
    opts?: { crossfade?: boolean }
  ) => Promise<boolean>;
  togglePlay: () => Promise<void>;
  nextTrack: (opts?: { auto?: boolean; crossfade?: boolean }) => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (positionMs: number) => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  toggleMute: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  cycleRepeat: () => Promise<void>;
  toggleLike: (track: Track) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, track: Track) => Promise<boolean>;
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
  /** Tauri shell: native folder dialog -> scan -> tracks streamed from disk (no permission prompts). */
  connectNativeFolder: () => Promise<void>;
  /** Re-scans a registered native folder (`folderId` is the library id, without the `native:` prefix). */
  syncNativeFolder: (folderId: string, opts?: { announce?: boolean }) => Promise<void>;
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
  reorderLocalPlaylistTrack: (playlistId: string, trackId: string, targetTrackId: string) => void;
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
  pushToast: (message: string, tone?: ToastItem['tone'], opts?: { duration?: number }) => void;
  pauseToast: (id: string) => void;
  resumeToast: (id: string) => void;
  dismissToast: (id: string) => void;
}

export type PlayerSet = StoreApi<PlayerStoreState>['setState'];
export type PlayerGet = StoreApi<PlayerStoreState>['getState'];

export type UiSlice = Pick<
  PlayerStoreState,
  | 'pushToast'
  | 'pauseToast'
  | 'resumeToast'
  | 'dismissToast'
  | 'setActiveView'
>;

export type PlaybackSlice = Pick<
  PlayerStoreState,
  | 'playTrack'
  | 'togglePlay'
  | 'nextTrack'
  | 'prevTrack'
  | 'seekTo'
  | 'setVolume'
  | 'toggleMute'
  | 'toggleShuffle'
  | 'cycleRepeat'
  | 'toggleLike'
>;

export type QueueSlice = Pick<
  PlayerStoreState,
  | 'addToQueue'
  | 'removeFromQueue'
  | 'reorderQueue'
  | 'clearQueue'
  | 'refreshSpotifyQueue'
  | 'addTracksToQueueBatch'
>;

export type SpotifySlice = Pick<
  PlayerStoreState,
  | 'selectPlaylist'
  | 'setSearchQuery'
  | 'runSearchNow'
  | 'addTrackToPlaylist'
  | 'addTracksToPlaylist'
  | 'removeTrackFromPlaylist'
  | 'createPlaylist'
  | 'deletePlaylist'
  | 'renamePlaylist'
  | 'duplicatePlaylist'
  | 'connectSpotifyWithTokens'
  | 'disconnectSpotify'
  | 'resetToDemo'
  | 'syncRemotePlayback'
  | 'refreshDevices'
  | 'selectDevice'
>;

export type LocalCatalogSlice = Pick<
  PlayerStoreState,
  | 'addLocalFiles'
  | 'clearLocalTracks'
  | 'hydrateLocalCatalog'
  | 'connectLocalDirectory'
  | 'reconnectLocalFolder'
  | 'connectNativeFolder'
  | 'syncNativeFolder'
  | 'setLocalCatalogFilter'
  | 'createLocalFolder'
  | 'renameLocalFolder'
  | 'deleteLocalFolder'
  | 'createLocalPlaylist'
  | 'renameLocalPlaylist'
  | 'duplicateLocalPlaylist'
  | 'deleteLocalPlaylist'
  | 'moveLocalPlaylistToFolder'
  | 'addTracksToLocalPlaylist'
  | 'removeTracksFromLocalPlaylist'
  | 'reorderLocalPlaylistTrack'
  | 'createPlaylistFromFolder'
>;

export type TimersSlice = Pick<
  PlayerStoreState,
  | 'setSleepTimer'
  | 'toggleFocusTimer'
  | 'cycleFocusPreset'
  | 'resetFocusTimer'
>;
