import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getRedirectUri, SPOTIFY_SCOPES, generateCodeVerifier, generateCodeChallenge } from './spotify-auth';
import { SpotifyApiClient, SpotifyTransientError, pickImageUrl } from './spotify-api';
import { DEMO_PLAYLISTS, DEMO_LIKED_TRACKS } from '../data/demoData';

describe('spotify-auth & spotify-api', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('includes required playback and mutation scopes and builds dynamic callback URI', () => {
    expect(SPOTIFY_SCOPES).toContain('streaming');
    expect(SPOTIFY_SCOPES).toContain('user-library-modify');
    expect(SPOTIFY_SCOPES).toContain('playlist-modify-private');
    expect(getRedirectUri()).toBe(`${window.location.origin}/callback`);
  });

  it('generates valid PKCE verifier and base64url SHA-256 challenge', async () => {
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(challenge).not.toMatch(/[+/=]/);
  });

  it('retries once after refreshing access token on HTTP 401', async () => {
    const onRefresh = vi.fn().mockResolvedValue('new-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'expired-token', onRefresh);
    const res = await api.getUserPlaylists(0, 50);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.items).toEqual([]);
  });

  it('provides non-empty photo-free demo catalog', () => {
    expect(DEMO_PLAYLISTS.length).toBeGreaterThanOrEqual(3);
    expect(DEMO_LIKED_TRACKS.length).toBeGreaterThanOrEqual(10);
  });

  it('uses Spotify 2026 /playlists/{id}/items and reads items.total on playlists', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: 'pl1',
                uri: 'spotify:playlist:pl1',
                name: 'yak bi cugara',
                collaborative: false,
                owner: { id: 'me' },
                items: { total: 42 },
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                item: {
                  id: 'tr1',
                  uri: 'spotify:track:tr1',
                  name: 'Test Track',
                  duration_ms: 200000,
                  artists: [{ name: 'Artist' }],
                },
              },
            ],
            total: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const pls = await api.getUserPlaylists(0, 50);
    expect(pls.items[0].trackCount).toBe(42);

    const tracks = await api.getPlaylistTracks('pl1', 0, 100);
    expect(fetchMock.mock.calls[1][0]).toContain('/playlists/pl1/items');
    expect(tracks.items[0].name).toBe('Test Track');

    await api.addTrackToPlaylist('pl1', 'spotify:track:tr1');
    expect(fetchMock.mock.calls[2][0]).toContain('/playlists/pl1/items');
  });

  it('uses Spotify 2026 /me/library endpoints for save, remove, and contains', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([true]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const flags = await api.checkSavedTracks(['tr1']);
    expect(flags).toEqual([true]);
    expect(fetchMock.mock.calls[0][0]).toContain('/me/library/contains?uris=spotify%3Atrack%3Atr1');

    await api.saveTrack('tr1');
    expect(fetchMock.mock.calls[1][0]).toContain('/me/library?uris=spotify%3Atrack%3Atr1');

    await api.removeTrack('tr1');
    expect(fetchMock.mock.calls[2][0]).toContain('/me/library?uris=spotify%3Atrack%3Atr1');
  });

  it('uses limit<=10 on /search to comply with Spotify 2026 search API', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            tracks: {
              items: [
                {
                  id: 's1',
                  uri: 'spotify:track:s1',
                  name: 'Skal',
                  duration_ms: 180000,
                  artists: [{ name: 'Artist' }],
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const tracks = await api.searchTracks('skal');
    expect(tracks[0].name).toBe('Skal');
    for (const [url] of fetchMock.mock.calls) {
      const parsed = new URL(url as string);
      expect(Number(parsed.searchParams.get('limit'))).toBeLessThanOrEqual(10);
    }
  });

  it('handles non-JSON 200 plain-text responses from Spotify player endpoints without throwing', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('xe5-sNG--I', {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const api = new SpotifyApiClient(() => 'tok', async () => null);
    await expect(api.setShuffle(true, 'dev-1')).resolves.toBeUndefined();
  });

  it('getPlaybackState returns null on 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 })));
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    await expect(api.getPlaybackState()).resolves.toBeNull();
  });

  it('getPlaybackState maps a playing track snapshot', async () => {
    const body = {
      device: { id: 'phone', name: 'Telefon' },
      is_playing: true,
      progress_ms: 12345,
      shuffle_state: true,
      repeat_state: 'track',
      context: { uri: 'spotify:playlist:abc' },
      item: {
        id: 't1',
        uri: 'spotify:track:t1',
        name: 'Şarkı',
        duration_ms: 200000,
        artists: [{ name: 'A' }, { name: 'B' }],
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
      )
    );
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const snap = await api.getPlaybackState();
    expect(snap?.deviceId).toBe('phone');
    expect(snap?.isPlaying).toBe(true);
    expect(snap?.progressMs).toBe(12345);
    expect(snap?.durationMs).toBe(200000);
    expect(snap?.track?.artist).toBe('A, B');
    expect(snap?.repeatMode).toBe('track');
    expect(snap?.shuffle).toBe(true);
    expect(snap?.contextUri).toBe('spotify:playlist:abc');
  });

  it('retries a GET once after a transient 503', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const res = await api.getUserPlaylists(0, 50);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.items).toEqual([]);
  });

  it('does not retry on 429 with a long Retry-After and reports rateLimitedUntil', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 429, headers: { 'Retry-After': '30' } }));
    vi.stubGlobal('fetch', fetchMock);
    const onRateLimited = vi.fn();
    const api = new SpotifyApiClient(() => 'tok', async () => null, onRateLimited);
    const before = Date.now();
    await expect(api.getUserPlaylists(0, 50)).rejects.toThrow(/hız sınırı/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(api.rateLimitedUntil).toBeGreaterThanOrEqual(before + 30_000);
    expect(onRateLimited).toHaveBeenCalledWith(api.rateLimitedUntil);
  });

  it('does not show the playlist-only 403 message for player endpoints', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { status: 403, message: 'Player command failed: Premium required', reason: 'PREMIUM_REQUIRED' } }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const err = await api.play('dev-1', { uris: ['spotify:track:x'] }).catch((e: Error) => e);
    expect((err as Error).message).not.toMatch(/Geliştirici Modu/);
    expect((err as Error).message).toContain('Premium required');
  });

  it('maps a rejected fetch (TypeError) to a Turkish SpotifyTransientError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const err = await api.setShuffle(true, 'dev-1').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SpotifyTransientError);
    expect((err as Error).message).toBe("İnternet bağlantısı yok ya da Spotify'a ulaşılamıyor.");
  });

  it('shows a write-permission message for 403 on playlist write requests', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const err = await api.addTrackToPlaylist('pl1', 'spotify:track:x').catch((e: Error) => e);
    expect((err as Error).message).toBe('Bu listeyi değiştirme iznin yok.');
    expect((err as Error).message).not.toMatch(/Geliştirici Modu/);
  });

  it('does not retry non-GET requests on 503', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    await expect(api.setShuffle(true, 'dev-1')).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('görsel eşleme', () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

  it('pickImageUrl 300px civarına en yakın görseli seçer, boyutsuzsa ilkini, yoksa null', () => {
    expect(pickImageUrl([
      { url: 'https://i/640', width: 640, height: 640 },
      { url: 'https://i/300', width: 300, height: 300 },
      { url: 'https://i/64', width: 64, height: 64 },
    ])).toBe('https://i/300');
    expect(pickImageUrl([{ url: 'https://i/a', width: null }, { url: 'https://i/b' }])).toBe('https://i/a');
    expect(pickImageUrl([])).toBeNull();
    expect(pickImageUrl(null)).toBeNull();
    expect(pickImageUrl([{ url: 'javascript:alert(1)', width: 300 }])).toBeNull();
  });

  it('liste ve parça eşlemesi imageUrl taşır', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ items: [
        { id: 'a', uri: 'spotify:playlist:a', name: 'A', collaborative: false, owner: { id: 'me' }, tracks: { total: 1 }, images: [{ url: 'https://i/big', width: 640 }, { url: 'https://i/mid', width: 320 }] },
        { id: 'b', uri: 'spotify:playlist:b', name: 'B', collaborative: false, owner: { id: 'me' }, tracks: { total: 0 }, images: null },
      ], total: 2 }))
      .mockResolvedValueOnce(json({ items: [{ item: { id: 't', uri: 'spotify:track:t', name: 'T', duration_ms: 1, artists: [{ name: 'X' }], album: { images: [{ url: 'https://i/al', width: 300 }] } } }], total: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = new SpotifyApiClient(() => 'tok', async () => null);
    const pls = await api.getUserPlaylists();
    expect(pls.items[0].imageUrl).toBe('https://i/mid');
    expect(pls.items[1].imageUrl).toBeNull();
    const tr = await api.getPlaylistTracks('a');
    expect(tr.items[0].imageUrl).toBe('https://i/al');
  });
});
