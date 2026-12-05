import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SpotifyApiClient } from '../lib/spotify-api';
import { usePlayerStore } from './playerStore';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { createSocketGeometry } from '../components/deck3d/buttonGeometries';
import { DEMO_LIKED_TRACKS } from '../data/demoData';

describe('Final review TDD fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    usePlayerStore.getState().resetToDemo();
  });

  it('sends the refreshed nextToken on 401 retry even if getToken closure is unchanged', async () => {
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

    const api = new SpotifyApiClient(
      () => 'expired-token',
      async () => 'fresh-token-123'
    );
    await api.getUserPlaylists(0, 50);

    const secondInit = fetchMock.mock.calls[1][1] as RequestInit;
    const headers = secondInit.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer fresh-token-123');
  });

  it('preserves session-expired error toast and sets needsReconnect on SpotifyAuthError', async () => {
    const track = DEMO_LIKED_TRACKS[0];
    const { SpotifyAuthError } = await import('../lib/spotify-api');
    const failingApi = {
      removeTrack: vi.fn().mockRejectedValue(new SpotifyAuthError()),
      saveTrack: vi.fn().mockRejectedValue(new SpotifyAuthError()),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: failingApi });

    await usePlayerStore.getState().toggleLike(track);

    const state = usePlayerStore.getState();
    expect(state.mode).toBe('demo');
    expect(state.needsReconnect).toBe(true);
    expect(state.toasts.some((t) => t.tone === 'error' && /oturumu sona erdi/i.test(t.message))).toBe(true);
  });

  it('rolls back only the failed track in overlapping toggleLike calls without clobbering a succeeded call', async () => {
    const t1 = DEMO_LIKED_TRACKS[0];
    const t2 = DEMO_LIKED_TRACKS[1];
    let rejectFirst!: (err: Error) => void;
    const firstPromise = new Promise<void>((_, rej) => {
      rejectFirst = rej;
    });
    const api = {
      removeTrack: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockResolvedValueOnce(undefined),
      saveTrack: vi.fn().mockResolvedValue(undefined),
    } as any;
    usePlayerStore.setState({ mode: 'spotify', apiClient: api });

    const p1 = usePlayerStore.getState().toggleLike(t1);
    const p2 = usePlayerStore.getState().toggleLike(t2);
    await p2; // t2 succeeded in being removed
    rejectFirst(new Error('fail t1'));
    await p1; // t1 failed and should roll back, while t2 stays removed

    expect(usePlayerStore.getState().savedTrackIds.has(t1.id)).toBe(true);
    expect(usePlayerStore.getState().savedTrackIds.has(t2.id)).toBe(false);
  });

  it('ignores keyboard shortcuts on Radix sliders and when a modal dialog is open', () => {
    const onToggleStudio = vi.fn();
    function TestUI() {
      useKeyboardShortcuts({ onToggleStudio });
      return (
        <div>
          <div role="slider" tabIndex={0} aria-label="slider" />
          <div role="dialog" aria-modal="true" />
        </div>
      );
    }

    const { getByLabelText } = render(<TestUI />);
    const slider = getByLabelText('slider');
    slider.focus();
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'c' });
    expect(onToggleStudio).not.toHaveBeenCalled();
  });

  it('slices contextTracks starting from clicked track index when playing track #55+', async () => {
    const tracks = Array.from({ length: 65 }, (_, i) => ({
      id: `t-${i}`,
      uri: `spotify:track:t-${i}`,
      name: `Track ${i}`,
      artist: 'Artist',
      durationMs: 180000,
    }));
    const playMock = vi.fn().mockResolvedValue(undefined);
    usePlayerStore.setState({
      mode: 'spotify',
      deviceId: 'dev-1',
      apiClient: { play: playMock } as any,
    });

    await usePlayerStore.getState().playTrack(tracks[55], tracks, null);
    const body = playMock.mock.calls[0][1] as { uris: string[]; offset?: { uri: string } };
    expect(body.uris[0]).toBe('spotify:track:t-55');
    expect(body.uris).toContain('spotify:track:t-56');
  });

  it('creates a hollow recessed socket cavity with open center', () => {
    const geo = createSocketGeometry('keycap', false);
    const pos = geo.attributes.position;
    let centerVertexCount = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.hypot(pos.getX(i), pos.getY(i)) < 0.25) centerVertexCount++;
    }
    expect(centerVertexCount).toBe(0);
    geo.dispose();
  });
});
