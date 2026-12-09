import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refreshAccessToken } from './spotify-auth';
import { SpotifyAuthError, SpotifyTransientError } from './spotify-api';

describe('refreshAccessToken', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('throws a transient error when the network is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(refreshAccessToken('cid', 'rt')).rejects.toBeInstanceOf(SpotifyTransientError);
  });

  it('treats 400 invalid_grant as an invalid session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'invalid_grant' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    await expect(refreshAccessToken('cid', 'rt')).rejects.toBeInstanceOf(SpotifyAuthError);
  });

  it('treats 503 as transient, not as an invalid session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    const err = await refreshAccessToken('cid', 'rt').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SpotifyTransientError);
    expect(err).not.toBeInstanceOf(SpotifyAuthError);
  });

  it('returns and saves new tokens on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ access_token: 'new', expires_in: 3600 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );
    const t = await refreshAccessToken('cid', 'rt');
    expect(t.accessToken).toBe('new');
    expect(t.refreshToken).toBe('rt');
  });
});
