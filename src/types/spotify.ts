export type RepeatMode = 'off' | 'context' | 'track';
export type ConnectionMode = 'demo' | 'spotify' | 'local';
export type LibraryTab = 'search' | 'liked' | 'playlist' | 'local';
export type PlaybackConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'ready'
  | 'starting'
  | 'playing'
  | 'paused'
  | 'reconnecting'
  | 'disconnected';

export interface SpotifyDevice {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  isRestricted: boolean;
  supportsVolume: boolean;
  volumePercent: number | null;
}

export interface Track {
  id: string;
  uri: string;
  name: string;
  artist: string;
  durationMs: number;
  localUrl?: string;
}

export interface Playlist {
  id: string;
  uri: string;
  name: string;
  trackCount: number;
  ownerId: string;
  isWritable: boolean;
}

export interface PlaybackState {
  currentTrack: Track | null;
  isPlaying: boolean;
  positionMs: number;
  positionUpdatedAt: number;
  durationMs: number;
  volume: number; // 0 .. 1
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  contextUri: string | null;
}

export interface SpotifyTokenSet {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  clientId: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}
