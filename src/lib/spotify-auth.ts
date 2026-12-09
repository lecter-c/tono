import type { SpotifyTokenSet } from '../types/spotify';
import { SpotifyAuthError, SpotifyTransientError } from './spotify-api';

export const SPOTIFY_SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-library-read',
  'user-library-modify',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
];

const PKCE_VERIFIER_KEY = 'deck.spotify.pkce_verifier';
const PKCE_CLIENT_KEY = 'deck.spotify.client_id';
export const TOKENS_STORAGE_KEY = 'deck.spotify.tokens.v1';

export function getRedirectUri(): string {
  return `${window.location.origin}/callback`;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateCodeVerifier(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const random = new Uint8Array(length);
  crypto.getRandomValues(random);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[random[i] % chars.length];
  }
  return out;
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

export async function buildAuthorizeUrl(clientId: string): Promise<string> {
  const verifier = generateCodeVerifier();
  const challenge = await generateCodeChallenge(verifier);
  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  localStorage.setItem(PKCE_CLIENT_KEY, clientId.trim());

  const params = new URLSearchParams({
    client_id: clientId.trim(),
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SPOTIFY_SCOPES.join(' '),
  });

  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export function getSavedClientId(): string {
  return localStorage.getItem(PKCE_CLIENT_KEY) ?? '';
}

export function saveTokens(tokens: SpotifyTokenSet): void {
  localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(tokens));
}

export function loadSavedTokens(): SpotifyTokenSet | null {
  try {
    const raw = localStorage.getItem(TOKENS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SpotifyTokenSet>;
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.clientId) return null;
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: typeof parsed.expiresAt === 'number' ? parsed.expiresAt : 0,
      clientId: parsed.clientId,
    };
  } catch {
    return null;
  }
}

export function clearSavedTokens(): void {
  localStorage.removeItem(TOKENS_STORAGE_KEY);
  sessionStorage.removeItem(PKCE_VERIFIER_KEY);
}

export async function exchangeCodeForToken(clientId: string, code: string): Promise<SpotifyTokenSet> {
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
  if (!verifier) {
    throw new Error('PKCE doğrulama anahtarı bulunamadı. Lütfen tekrar bağlanın.');
  }

  const body = new URLSearchParams({
    client_id: clientId.trim(),
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    throw new Error(`Spotify oturum değişimi başarısız (${res.status}).`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  const tokens: SpotifyTokenSet = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000 - 30_000,
    clientId: clientId.trim(),
  };
  saveTokens(tokens);
  return tokens;
}

export async function refreshAccessToken(
  clientId: string,
  refreshToken: string
): Promise<SpotifyTokenSet> {
  const body = new URLSearchParams({
    client_id: clientId.trim(),
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  let res: Response;
  try {
    res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  } catch {
    throw new SpotifyTransientError('Spotify oturumu yenilenemedi (bağlantı yok). Biraz sonra tekrar denenecek.');
  }

  if (!res.ok) {
    let errorCode: string | undefined;
    try {
      errorCode = ((await res.json()) as { error?: string }).error;
    } catch {
      // gövde okunamadı
    }
    if (res.status === 400 || res.status === 401 || errorCode === 'invalid_grant') {
      throw new SpotifyAuthError();
    }
    throw new SpotifyTransientError(`Spotify oturum yenileme geçici olarak başarısız (${res.status}).`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  const tokens: SpotifyTokenSet = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresAt: Date.now() + data.expires_in * 1000 - 30_000,
    clientId: clientId.trim(),
  };
  saveTokens(tokens);
  return tokens;
}
