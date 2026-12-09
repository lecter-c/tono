import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

const blobs = new Map<string, Blob>();
vi.mock('../../lib/coverImage', () => ({
  newCoverBlobId: () => 'up1',
  putCoverBlob: vi.fn(async (id: string, b: Blob) => { blobs.set(id, b); }),
  getCoverBlob: vi.fn(async (id: string) => blobs.get(id) ?? null),
  deleteCoverBlob: vi.fn(async () => undefined),
}));

import { usePlaylistCoverStore } from '../../store/playlistCoverStore';
import { useResolvedCover } from './useResolvedCover';

beforeEach(() => {
  blobs.clear();
  usePlaylistCoverStore.setState({ prefs: {}, urls: {} });
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:fake/1');
  URL.revokeObjectURL = vi.fn();
});

describe('useResolvedCover önceliği', () => {
  const pl = { imageUrl: 'https://i/list' };

  it('fallback: tercih yok ve görsel yok → null', () => {
    expect(renderHook(() => useResolvedCover('spotify:a', { imageUrl: null })).result.current).toBeNull();
    expect(renderHook(() => useResolvedCover('spotify:a')).result.current).toBeNull();
  });

  it('auto → playlist.imageUrl', () => {
    expect(renderHook(() => useResolvedCover('spotify:a', pl)).result.current).toBe('https://i/list');
  });

  it('spotify seçimi > playlist.imageUrl', () => {
    usePlaylistCoverStore.getState().setSpotifyCover('spotify:a', 'https://i/chosen');
    expect(renderHook(() => useResolvedCover('spotify:a', pl)).result.current).toBe('https://i/chosen');
  });

  it('upload > spotify seçimi; bellekte yoksa IndexedDB\'den yükler', async () => {
    usePlaylistCoverStore.setState({ prefs: { 'spotify:a': { kind: 'upload', blobId: 'up1', updatedAt: 1 } } });
    blobs.set('up1', new Blob(['x']));
    const { result } = renderHook(() => useResolvedCover('spotify:a', pl));
    expect(result.current).toBe('https://i/list'); // yüklenirken liste görseli
    await waitFor(() => expect(result.current).toBe('blob:fake/1'));
    act(() => usePlaylistCoverStore.getState().setSpotifyCover('spotify:a', 'https://i/chosen'));
    expect(result.current).toBe('https://i/chosen');
  });
});
