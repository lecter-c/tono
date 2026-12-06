import type { RepeatMode, Track } from '../types/spotify';

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifySdkPlayer;
    };
  }
}

export interface SpotifySdkState {
  paused: boolean;
  position: number;
  duration: number;
  shuffle: boolean;
  repeat_mode: 0 | 1 | 2;
  context?: { uri?: string | null };
  track_window?: {
    current_track?: {
      id: string | null;
      uri: string;
      name: string;
      duration_ms: number;
      artists: Array<{ name: string }>;
    };
  };
}

export interface SpotifySdkPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(event: 'ready' | 'not_ready', cb: (payload: { device_id: string }) => void): void;
  addListener(event: 'player_state_changed', cb: (state: SpotifySdkState | null) => void): void;
  addListener(
    event: 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error',
    cb: (payload: { message: string }) => void
  ): void;
  togglePlay(): Promise<void>;
  pause?(): Promise<void>;
  nextTrack(): Promise<void>;
  previousTrack(): Promise<void>;
  seek(positionMs: number): Promise<void>;
  setVolume(volume: number): Promise<void>;
}

export interface SdkCallbacks {
  getAccessToken: () => Promise<string>;
  onReady: (deviceId: string) => void;
  onStateChange: (update: {
    currentTrack: Track | null;
    isPlaying: boolean;
    positionMs: number;
    durationMs: number;
    shuffle: boolean;
    repeatMode: RepeatMode;
    contextUri: string | null;
  }) => void;
  onError: (message: string) => void;
}

const REPEAT_MAP: Record<0 | 1 | 2, RepeatMode> = {
  0: 'off',
  1: 'context',
  2: 'track',
};

let sdkLoadPromise: Promise<void> | null = null;

function loadSpotifySdkScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Spotify?.Player) return Promise.resolve();
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.scdn.co/spotify-player.js"]'
    );
    if (existing) return;
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    script.onerror = () => reject(new Error('Spotify Web Playback SDK yüklenemedi.'));
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

export class SpotifyWebPlayerController {
  private player: SpotifySdkPlayer | null = null;

  async init(callbacks: SdkCallbacks): Promise<void> {
    await loadSpotifySdkScript();
    if (!window.Spotify?.Player) {
      throw new Error('Spotify Web Playback SDK hazır değil.');
    }

    this.disconnect();
    const player = new window.Spotify.Player({
      name: 'Tono',
      getOAuthToken: (cb) => {
        void callbacks.getAccessToken().then(cb).catch(() => cb(''));
      },
      volume: 0.75,
    });

    player.addListener('ready', ({ device_id }) => callbacks.onReady(device_id));
    player.addListener('not_ready', () => callbacks.onError('Spotify oynatıcı cihazı çevrimdışı oldu.'));
    player.addListener('initialization_error', ({ message }) => callbacks.onError(message));
    player.addListener('authentication_error', ({ message }) => callbacks.onError(message));
    player.addListener('account_error', () =>
      callbacks.onError('Doğrudan çalma için Spotify Premium hesabı gerekiyor.')
    );
    player.addListener('playback_error', ({ message }) => callbacks.onError(message));

    player.addListener('player_state_changed', (state) => {
      if (!state) return;
      const raw = state.track_window?.current_track;
      const currentTrack: Track | null = raw
        ? {
            id: raw.id ?? raw.uri,
            uri: raw.uri,
            name: raw.name,
            artist: raw.artists.map((a) => a.name).join(', '),
            durationMs: raw.duration_ms || state.duration,
          }
        : null;

      callbacks.onStateChange({
        currentTrack,
        isPlaying: !state.paused,
        positionMs: state.position,
        durationMs: state.duration || currentTrack?.durationMs || 0,
        shuffle: state.shuffle,
        repeatMode: REPEAT_MAP[state.repeat_mode] ?? 'off',
        contextUri: state.context?.uri ?? null,
      });
    });

    this.player = player;
    await player.connect();
  }

  async togglePlay(): Promise<void> {
    await this.player?.togglePlay();
  }

  async pause(): Promise<void> {
    await this.player?.pause?.();
  }

  async nextTrack(): Promise<void> {
    await this.player?.nextTrack();
  }

  async previousTrack(): Promise<void> {
    await this.player?.previousTrack();
  }

  async seek(positionMs: number): Promise<void> {
    await this.player?.seek(Math.max(0, Math.round(positionMs)));
  }

  async setVolume(volume: number): Promise<void> {
    await this.player?.setVolume(Math.max(0, Math.min(1, volume)));
  }

  disconnect(): void {
    this.player?.disconnect();
    this.player = null;
  }
}
