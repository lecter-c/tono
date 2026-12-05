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
});
