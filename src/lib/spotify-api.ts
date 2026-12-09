import type { Playlist, RepeatMode, SpotifyDevice, Track } from '../types/spotify';

const API_BASE = 'https://api.spotify.com/v1';

export class SpotifyAuthError extends Error {
  constructor(message = 'Spotify oturumu sona erdi. Lütfen tekrar bağlanın.') {
    super(message);
    this.name = 'SpotifyAuthError';
  }
}

/** Geçici ağ/sunucu hatası: oturum geçerli, tekrar denenebilir. Oturumu silmemeli. */
export class SpotifyTransientError extends Error {
  constructor(message = 'Spotify şu an erişilemiyor. Biraz sonra tekrar denenecek.') {
    super(message);
    this.name = 'SpotifyTransientError';
  }
}

interface RawTrack {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists: Array<{ name: string }>;
  album?: { images?: RawImage[] | null } | null;
}

interface RawImage {
  url?: string;
  width?: number | null;
  height?: number | null;
}

/** ~300px'e en yakın görselin URL'si; boyut bilgisi yoksa ilk geçerli URL. */
export function pickImageUrl(images: RawImage[] | null | undefined, target = 300): string | null {
  const list = (Array.isArray(images) ? images : []).filter((i): i is RawImage & { url: string } => Boolean(i && typeof i.url === 'string' && i.url.startsWith('https://')));
  if (list.length === 0) return null;
  const sized = list.filter((i) => typeof i.width === 'number' && i.width > 0);
  if (sized.length === 0) return list[0].url;
  return sized.reduce((best, i) => (Math.abs((i.width as number) - target) < Math.abs((best.width as number) - target) ? i : best)).url;
}

interface RawPlaylist {
  id: string;
  uri: string;
  name: string;
  collaborative: boolean;
  owner: { id: string };
  items?: { total: number };
  tracks?: { total: number };
  images?: RawImage[] | null;
}

function mapTrack(raw: RawTrack): Track {
  return {
    id: raw.id,
    uri: raw.uri,
    name: raw.name,
    artist: raw.artists.map((a) => a.name).join(', '),
    durationMs: raw.duration_ms,
    imageUrl: pickImageUrl(raw.album?.images),
  };
}

export interface RemotePlaybackSnapshot {
  deviceId: string | null;
  deviceName: string | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  track: Track | null;
  shuffle: boolean;
  repeatMode: RepeatMode;
  contextUri: string | null;
}

export class SpotifyApiClient {
  private currentUserId: string | null = null;
  private getToken: () => string;
  private onRefreshToken: () => Promise<string | null>;
  private onRateLimited?: (untilMs: number) => void;
  rateLimitedUntil = 0;

  constructor(
    getToken: () => string,
    onRefreshToken: () => Promise<string | null>,
    onRateLimited?: (untilMs: number) => void
  ) {
    this.getToken = getToken;
    this.onRefreshToken = onRefreshToken;
    this.onRateLimited = onRateLimited;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    allowRetry = true,
    overrideToken?: string,
    allowRateRetry = true,
    allowTransientRetry = true
  ): Promise<T> {
    const token = overrideToken ?? this.getToken();
    const isGet = !init.method || init.method.toUpperCase() === 'GET';
    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init.headers ?? {}),
        },
      });
    } catch (err) {
      if (isGet && allowTransientRetry && err instanceof TypeError) {
        await new Promise((r) => setTimeout(r, 600));
        return this.request<T>(path, init, allowRetry, overrideToken, allowRateRetry, false);
      }
      if (err instanceof TypeError) {
        throw new SpotifyTransientError('İnternet bağlantısı yok ya da Spotify\'a ulaşılamıyor.');
      }
      throw err;
    }

    if (isGet && allowTransientRetry && [500, 502, 503, 504].includes(res.status)) {
      await new Promise((r) => setTimeout(r, 600));
      return this.request<T>(path, init, allowRetry, overrideToken, allowRateRetry, false);
    }

    if (res.status === 401 && allowRetry) {
      const nextToken = await this.onRefreshToken();
      if (!nextToken) {
        throw new SpotifyAuthError();
      }
      return this.request<T>(path, init, false, nextToken, allowRateRetry, allowTransientRetry);
    }

    if (res.status === 401) {
      throw new SpotifyAuthError();
    }

    if (res.status === 429) {
      const parsed = Number(res.headers.get('Retry-After') ?? '2');
      const rawAfter = Number.isFinite(parsed) && parsed > 0 ? parsed : 2;
      if (rawAfter <= 5 && allowRateRetry) {
        await new Promise((r) => setTimeout(r, rawAfter * 1000));
        return this.request<T>(path, init, allowRetry, overrideToken, false, allowTransientRetry);
      }
      this.rateLimitedUntil = Date.now() + rawAfter * 1000;
      this.onRateLimited?.(this.rateLimitedUntil);
      throw new Error(`Spotify hız sınırı aşıldı (${Math.ceil(rawAfter)} sn sonra tekrar deneyin).`);
    }

    if (res.status === 403) {
      if (path.includes('/playlists/')) {
        if (isGet) {
          throw new Error(
            'Spotify API hatası (403): Geliştirici Modunda yalnızca kendi oluşturduğun veya ortak olduğun listelerin içeriği okunabilir.'
          );
        }
        throw new Error('Bu listeyi değiştirme iznin yok.');
      }
      let detail = '';
      try {
        const body = (await res.json()) as { error?: { message?: string; reason?: string } | string };
        if (body && typeof body.error === 'object' && body.error) {
          detail = body.error.message || body.error.reason || '';
        }
      } catch {
        // gövde okunamadı
      }
      throw new Error(
        detail
          ? `Spotify API hatası (403): ${detail}`
          : 'Spotify bu işleme izin vermedi (Premium gerekebilir).'
      );
    }

    if (!res.ok) {
      throw new Error(`Spotify API hatası (${res.status}).`);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const text = await res.text();
    if (!text) return undefined as T;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      return undefined as T;
    }
  }

  async getCurrentUserId(): Promise<string> {
    if (this.currentUserId) return this.currentUserId;
    const me = await this.request<{ id: string }>('/me');
    this.currentUserId = me.id;
    return me.id;
  }

  async searchTracks(query: string, signal?: AbortSignal): Promise<Track[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const fetchPage = async (offset: number): Promise<Track[]> => {
      const params = new URLSearchParams({
        q: trimmed,
        type: 'track',
        limit: '10',
        offset: String(offset),
      });
      const data = await this.request<{ tracks?: { items?: RawTrack[] } }>(
        `/search?${params.toString()}`,
        { signal }
      );
      return (data.tracks?.items ?? []).filter(Boolean).map(mapTrack);
    };

    const [p1, p2] = await Promise.allSettled([fetchPage(0), fetchPage(10)]);
    if (p1.status === 'rejected') throw p1.reason;
    const combined = p2.status === 'fulfilled' ? [...p1.value, ...p2.value] : p1.value;
    const seen = new Set<string>();
    return combined.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }

  async getLikedTracks(offset = 0, limit = 50): Promise<{ items: Track[]; total: number }> {
    const data = await this.request<{ items: Array<{ track: RawTrack | null }>; total: number }>(
      `/me/tracks?offset=${offset}&limit=${limit}`
    );
    const items = (data.items ?? [])
      .map((entry) => entry.track)
      .filter((t): t is RawTrack => Boolean(t && t.id))
      .map(mapTrack);
    return { items, total: data.total ?? items.length };
  }

  async getUserPlaylists(offset = 0, limit = 50): Promise<{ items: Playlist[]; total: number }> {
    const data = await this.request<{ items: RawPlaylist[]; total: number }>(
      `/me/playlists?offset=${offset}&limit=${limit}`
    );
    const userId = this.currentUserId;
    const items: Playlist[] = (data.items ?? [])
      .filter(Boolean)
      .map((pl) => ({
        id: pl.id,
        uri: pl.uri,
        name: pl.name,
        trackCount: pl.items?.total ?? pl.tracks?.total ?? 0,
        ownerId: pl.owner?.id ?? '',
        isWritable: !userId || pl.owner?.id === userId || Boolean(pl.collaborative),
        imageUrl: pickImageUrl(pl.images),
      }));
    return { items, total: data.total ?? items.length };
  }

  async getPlaylistTracks(
    playlistId: string,
    offset = 0,
    limit = 100
  ): Promise<{ items: Track[]; total: number }> {
    const data = await this.request<{
      items: Array<{ item?: RawTrack | null; track?: RawTrack | null }>;
      total: number;
    }>(
      `/playlists/${encodeURIComponent(playlistId)}/items?offset=${offset}&limit=${limit}&additional_types=track`
    );
    const items = (data.items ?? [])
      .map((entry) => entry.item ?? entry.track)
      .filter((t): t is RawTrack => Boolean(t && t.id && Array.isArray(t.artists)))
      .map(mapTrack);
    return { items, total: data.total ?? items.length };
  }

  async checkSavedTracks(ids: string[]): Promise<boolean[]> {
    if (ids.length === 0) return [];
    const results: boolean[] = [];
    for (let i = 0; i < ids.length; i += 40) {
      const uris = ids.slice(i, i + 40).map((id) => (id.startsWith('spotify:') ? id : `spotify:track:${id}`));
      const data = await this.request<boolean[]>(
        `/me/library/contains?uris=${encodeURIComponent(uris.join(','))}`
      );
      results.push(...data);
    }
    return results;
  }

  async saveTrack(id: string): Promise<void> {
    const uri = id.startsWith('spotify:') ? id : `spotify:track:${id}`;
    await this.request<void>(`/me/library?uris=${encodeURIComponent(uri)}`, { method: 'PUT' });
  }

  async removeTrack(id: string): Promise<void> {
    const uri = id.startsWith('spotify:') ? id : `spotify:track:${id}`;
    await this.request<void>(`/me/library?uris=${encodeURIComponent(uri)}`, { method: 'DELETE' });
  }

  async getPlaylistSnapshot(playlistId: string): Promise<string | null> {
    const data = await this.request<{ snapshot_id?: string }>(
      `/playlists/${encodeURIComponent(playlistId)}?fields=snapshot_id`
    );
    return data?.snapshot_id ?? null;
  }

  async reorderPlaylistItems(
    playlistId: string,
    rangeStart: number,
    insertBefore: number,
    rangeLength = 1,
    snapshotId?: string | null
  ): Promise<string | null> {
    const data = await this.request<{ snapshot_id?: string }>(
      `/playlists/${encodeURIComponent(playlistId)}/items`,
      {
        method: 'PUT',
        body: JSON.stringify({
          range_start: rangeStart,
          insert_before: insertBefore,
          range_length: rangeLength,
          ...(snapshotId ? { snapshot_id: snapshotId } : {}),
        }),
      }
    );
    return data?.snapshot_id ?? null;
  }

  async addTracksToPlaylistBatch(playlistId: string, uris: string[]): Promise<void> {
    for (let i = 0; i < uris.length; i += 100) {
      await this.request<void>(`/playlists/${encodeURIComponent(playlistId)}/items`, {
        method: 'POST',
        body: JSON.stringify({ uris: uris.slice(i, i + 100) }),
      });
    }
  }

  async removeTracksFromPlaylistBatch(playlistId: string, uris: string[]): Promise<void> {
    for (let i = 0; i < uris.length; i += 100) {
      await this.request<void>(`/playlists/${encodeURIComponent(playlistId)}/items`, {
        method: 'DELETE',
        body: JSON.stringify({ items: uris.slice(i, i + 100).map((uri) => ({ uri })) }),
      });
    }
  }

  async addTrackToPlaylist(playlistId: string, trackUri: string): Promise<void> {
    await this.request<void>(`/playlists/${encodeURIComponent(playlistId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ uris: [trackUri] }),
    });
  }

  async removeTrackFromPlaylist(playlistId: string, trackUri: string): Promise<void> {
    await this.request<void>(`/playlists/${encodeURIComponent(playlistId)}/items`, {
      method: 'DELETE',
      body: JSON.stringify({ items: [{ uri: trackUri }] }),
    });
  }

  async createPlaylist(name: string): Promise<Playlist> {
    const data = await this.request<RawPlaylist>('/me/playlists', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), public: false }),
    });
    return {
      id: data.id,
      uri: data.uri,
      name: data.name,
      trackCount: 0,
      ownerId: data.owner?.id ?? this.currentUserId ?? '',
      isWritable: true,
      imageUrl: pickImageUrl(data.images),
    };
  }

  async unfollowPlaylist(playlistUriOrId: string): Promise<void> {
    const uri = playlistUriOrId.startsWith('spotify:playlist:')
      ? playlistUriOrId
      : `spotify:playlist:${playlistUriOrId}`;
    await this.request<void>(`/me/library?uris=${encodeURIComponent(uri)}`, {
      method: 'DELETE',
    });
  }

  async renamePlaylist(playlistId: string, name: string): Promise<void> {
    await this.request<void>(`/playlists/${encodeURIComponent(playlistId)}`, {
      method: 'PUT',
      body: JSON.stringify({ name: name.trim() }),
    });
  }

  async addToQueue(trackUri: string, deviceId?: string | null): Promise<void> {
    const params = new URLSearchParams({ uri: trackUri });
    if (deviceId) params.set('device_id', deviceId);
    await this.request<void>(`/me/player/queue?${params.toString()}`, { method: 'POST' });
  }

  async play(
    deviceId: string | null,
    body: { context_uri?: string; uris?: string[]; offset?: { uri: string } }
  ): Promise<void> {
    const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    await this.request<void>(`/me/player/play${q}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async transferPlayback(deviceId: string, play = false): Promise<void> {
    await this.request<void>('/me/player', {
      method: 'PUT',
      body: JSON.stringify({ device_ids: [deviceId], play }),
    });
  }

  async getAvailableDevices(): Promise<SpotifyDevice[]> {
    const data = await this.request<{
      devices?: Array<{
        id: string | null;
        name: string;
        type: string;
        is_active: boolean;
        is_restricted: boolean;
        supports_volume: boolean;
        volume_percent: number | null;
      }>;
    }>('/me/player/devices');
    return (data.devices ?? [])
      .filter((d): d is typeof d & { id: string } => Boolean(d.id))
      .map((d) => ({
        id: d.id,
        name: d.name,
        type: d.type,
        isActive: Boolean(d.is_active),
        isRestricted: Boolean(d.is_restricted),
        supportsVolume: Boolean(d.supports_volume),
        volumePercent: d.volume_percent ?? null,
      }));
  }

  async getPlaybackState(): Promise<RemotePlaybackSnapshot | null> {
    const data = await this.request<
      | {
          device?: { id?: string | null; name?: string | null } | null;
          is_playing?: boolean;
          progress_ms?: number | null;
          item?:
            | (Partial<RawTrack> & { type?: string; show?: { name?: string } | null })
            | null;
          shuffle_state?: boolean;
          repeat_state?: string;
          context?: { uri?: string } | null;
        }
      | undefined
    >('/me/player?additional_types=episode');
    if (!data) return null;
    const item = data.item ?? null;
    let track: Track | null = null;
    if (item && item.id) {
      if (item.type === 'episode') {
        track = {
          id: item.id,
          uri: item.uri ?? `spotify:episode:${item.id}`,
          name: item.name ?? '',
          artist: item.show?.name ?? '',
          durationMs: item.duration_ms ?? 0,
        };
      } else {
        track = mapTrack({
          id: item.id,
          uri: item.uri ?? `spotify:track:${item.id}`,
          name: item.name ?? '',
          duration_ms: item.duration_ms ?? 0,
          artists: Array.isArray(item.artists) ? item.artists : [],
        });
      }
    }
    const repeat = data.repeat_state;
    const repeatMode: RepeatMode = repeat === 'context' || repeat === 'track' ? repeat : 'off';
    return {
      deviceId: data.device?.id ?? null,
      deviceName: data.device?.name ?? null,
      isPlaying: Boolean(data.is_playing),
      progressMs: data.progress_ms ?? 0,
      durationMs: track ? track.durationMs : 0,
      track,
      shuffle: Boolean(data.shuffle_state),
      repeatMode,
      contextUri: data.context?.uri ?? null,
    };
  }

  async getQueue(): Promise<{ current: Track | null; queue: Track[] }> {
    const data = await this.request<{
      currently_playing?: RawTrack | null;
      queue?: RawTrack[];
    }>('/me/player/queue');
    const current = data.currently_playing && data.currently_playing.id ? mapTrack(data.currently_playing) : null;
    const queue = (data.queue ?? []).filter((t): t is RawTrack => Boolean(t && t.id && Array.isArray(t.artists))).map(mapTrack);
    return { current, queue };
  }

  async pausePlayback(deviceId?: string | null): Promise<void> {
    const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    await this.request<void>(`/me/player/pause${q}`, { method: 'PUT' });
  }

  async nextTrackRemote(deviceId?: string | null): Promise<void> {
    const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    await this.request<void>(`/me/player/next${q}`, { method: 'POST' });
  }

  async prevTrackRemote(deviceId?: string | null): Promise<void> {
    const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    await this.request<void>(`/me/player/previous${q}`, { method: 'POST' });
  }

  async seekToRemote(positionMs: number, deviceId?: string | null): Promise<void> {
    const params = new URLSearchParams({ position_ms: String(Math.max(0, Math.round(positionMs))) });
    if (deviceId) params.set('device_id', deviceId);
    await this.request<void>(`/me/player/seek?${params.toString()}`, { method: 'PUT' });
  }

  async setShuffle(state: boolean, deviceId?: string | null): Promise<void> {
    const params = new URLSearchParams({ state: String(state) });
    if (deviceId) params.set('device_id', deviceId);
    await this.request<void>(`/me/player/shuffle?${params.toString()}`, { method: 'PUT' });
  }

  async setRepeat(mode: RepeatMode, deviceId?: string | null): Promise<void> {
    const params = new URLSearchParams({ state: mode });
    if (deviceId) params.set('device_id', deviceId);
    await this.request<void>(`/me/player/repeat?${params.toString()}`, { method: 'PUT' });
  }

  async setVolume(percent: number, deviceId?: string | null): Promise<void> {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const params = new URLSearchParams({ volume_percent: String(clamped) });
    if (deviceId) params.set('device_id', deviceId);
    await this.request<void>(`/me/player/volume?${params.toString()}`, { method: 'PUT' });
  }
}
