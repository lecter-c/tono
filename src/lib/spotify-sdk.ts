import type { RepeatMode, Track } from '../types/spotify';
import { volumeToGain } from './volume';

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
  getVolume: () => number;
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
  /** Verilirse 'not_ready' olayında onError yerine çağrılır. */
  onNotReady?: () => void;
}

const REPEAT_MAP: Record<0 | 1 | 2, RepeatMode> = {
  0: 'off',
  1: 'context',
  2: 'track',
};

let sdkLoadPromise: Promise<void> | null = null;
const SDK_LOAD_TIMEOUT_MS = 10_000;
const TOKEN_RETRY_DELAYS_MS = [800, 2000];

function loadSpotifySdkScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.Spotify?.Player) return Promise.resolve();
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let script: HTMLScriptElement | null = null;
    const fail = (message: string) => {
      if (timer) clearTimeout(timer);
      timer = null;
      sdkLoadPromise = null;
      script?.remove();
      reject(new Error(message));
    };
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      resolve();
    };
    timer = setTimeout(() => fail('Spotify Web Playback SDK zaman aşımına uğradı.'), SDK_LOAD_TIMEOUT_MS);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.scdn.co/spotify-player.js"]'
    );
    if (existing) {
      script = existing;
      return;
    }
    script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    script.onerror = () => fail('Spotify Web Playback SDK yüklenemedi.');
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

export class SpotifyWebPlayerController {
  private player: SpotifySdkPlayer | null = null;
  private pendingVolume: number | null = null;
  private volumeSync: Promise<void> | null = null;

  async init(callbacks: SdkCallbacks): Promise<void> {
    await loadSpotifySdkScript();
    if (!window.Spotify?.Player) {
      throw new Error('Spotify Web Playback SDK hazır değil.');
    }

    this.disconnect();
    let lastToken = '';
    const player = new window.Spotify.Player({
      name: 'Tono',
      getOAuthToken: (cb) => {
        void (async () => {
          for (let attempt = 0; attempt <= TOKEN_RETRY_DELAYS_MS.length; attempt++) {
            try {
              const token = await callbacks.getAccessToken();
              if (token) {
                lastToken = token;
                cb(token);
                return;
              }
            } catch {
              // geçici hata: yeniden dene
            }
            if (attempt < TOKEN_RETRY_DELAYS_MS.length) {
              await new Promise((r) => setTimeout(r, TOKEN_RETRY_DELAYS_MS[attempt]));
            }
          }
          // Boş token göndermek SDK'yı authentication_error'a düşürür; son geçerli token'ı ver.
          if (lastToken) cb(lastToken);
        })();
      },
      volume: volumeToGain(callbacks.getVolume()),
    });

    player.addListener('ready', async ({ device_id }) => {
      if (this.player !== player) return;
      try {
        await this.setVolume(callbacks.getVolume());
        if (this.player === player) callbacks.onReady(device_id);
      } catch {
        if (this.player === player) callbacks.onError('Spotify ses seviyesi eşitlenemedi; yeniden bağlanmayı deneyin.');
      }
    });
    player.addListener('not_ready', () => {
      if (callbacks.onNotReady) callbacks.onNotReady();
      else callbacks.onError('Spotify oynatıcı cihazı çevrimdışı oldu.');
    });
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

  setVolume(volume: number): Promise<void> {
    this.pendingVolume = volumeToGain(volume);
    if (this.volumeSync) return this.volumeSync;
    const player = this.player;
    if (!player) return Promise.resolve();
    // Install ownership before starting work, then release it inside the drain.
    // A .finally() microtask would leave a gap in which the last value is lost.
    let resolve!: () => void;
    let reject!: (error: unknown) => void;
    const sync = new Promise<void>((ok, fail) => { resolve = ok; reject = fail; });
    this.volumeSync = sync;
    void this.flushVolume(player).then(resolve, reject);
    return sync;
  }

  private async flushVolume(player: SpotifySdkPlayer): Promise<void> {
    try {
      while (this.player === player && this.pendingVolume !== null) {
        const value = this.pendingVolume;
        this.pendingVolume = null;
        try {
          await player.setVolume(value);
        } catch (error) {
          // A newer quiet/mute command must still run if an older request failed.
          if (this.player !== player || this.pendingVolume === null) throw error;
        }
      }
    } finally {
      if (this.player === player) this.volumeSync = null;
    }
  }

  disconnect(): void {
    this.player?.disconnect();
    this.player = null;
    this.pendingVolume = null;
    this.volumeSync = null;
  }
}
