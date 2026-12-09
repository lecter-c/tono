import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

const exchange = vi.hoisted(() =>
  vi.fn(async () => ({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 3600_000 }))
);

vi.mock('./lib/spotify-auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/spotify-auth')>();
  return {
    ...actual,
    getSavedClientId: () => 'client-id',
    exchangeCodeForToken: exchange,
  };
});

// Non-owner window: the lock callback reports isOwner=false.
vi.mock('./lib/tabCoordinator', () => ({
  acquirePlaybackOwnerLock: (cb: (isOwner: boolean) => void) => {
    cb(false);
    return () => {};
  },
}));

vi.mock('./components/deck3d/Transport3DCanvas', () => ({ Transport3DCanvas: () => null }));
vi.mock('./components/layout/Ambient3DCanvas', () => ({ Ambient3DCanvas: () => null }));
vi.mock('./components/layout/ShaderBackground', () => ({ ShaderBackground: () => null }));

import App from './App';

describe('App OAuth return', () => {
  it('exchanges ?code= even in a non-owner window', async () => {
    window.history.replaceState({}, '', '/callback?code=abc123');
    render(<App />);
    await waitFor(() => expect(exchange).toHaveBeenCalledWith('client-id', 'abc123'));
    expect(window.location.search).toBe('');
  });
});
