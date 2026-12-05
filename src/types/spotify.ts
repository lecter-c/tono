export type RepeatMode = 'off' | 'context' | 'track';
export type ConnectionMode = 'demo' | 'spotify';
export type LibraryTab = 'search' | 'liked' | 'playlist';

export interface Track {
  id: string;
  uri: string;
  name: string;
  artist: string;
  durationMs: number;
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
