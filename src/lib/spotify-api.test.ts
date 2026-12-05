import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getRedirectUri, SPOTIFY_SCOPES, generateCodeVerifier, generateCodeChallenge } from './spotify-auth';
import { SpotifyApiClient } from './spotify-api';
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
});
