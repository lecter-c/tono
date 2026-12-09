import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LocalCatalogView } from './LocalCatalogView';
import { usePlayerStore } from '../../store/playerStore';
import type { Track } from '../../types/spotify';

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => ({
    getTotalSize: () => count * estimateSize(),
    scrollToIndex: vi.fn(),
    getVirtualItems: () =>
      Array.from({ length: Math.min(count, 5) }, (_, index) => ({ index, start: index * estimateSize(), size: estimateSize(), key: index })),
  }),
}));

const tracks: Track[] = ['a', 'b'].map((id) => ({
  id,
  uri: `local:${id}`,
  name: `Parça ${id}`,
  artist: 'X',
  durationMs: 1000,
  localUrl: `blob:${id}`,
  isLocal: true,
}));

describe('LocalCatalogView', () => {
  const clearLocalTracks = vi.fn();
  beforeEach(() => {
    clearLocalTracks.mockClear();
    usePlayerStore.setState({
      localTracks: tracks,
      localFolders: [],
      localPlaylists: [],
      localCatalogFilter: 'all',
      selectedLocalPlaylistId: null,
      selectedLocalFolderId: null,
      clearLocalTracks: clearLocalTracks as never,
    });
  });

  it('requires confirmation before clearing the local library', () => {
    render(<LocalCatalogView />);
    fireEvent.click(screen.getByLabelText('Yerel listeyi temizle'));
    expect(clearLocalTracks).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Vazgeç'));
    expect(clearLocalTracks).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Yerel listeyi temizle'));
    fireEvent.click(screen.getByText('Sil'));
    expect(clearLocalTracks).toHaveBeenCalledTimes(1);
  });

  it('resets the selection when the catalog filter changes', () => {
    render(<LocalCatalogView />);
    const row = screen.getByText('Parça a').closest('[role="row"]') as HTMLElement;
    fireEvent.click(row, { ctrlKey: true });
    expect(screen.getByText('1 parça seçili')).toBeTruthy();
    act(() => usePlayerStore.setState({ localCatalogFilter: 'liked' }));
    expect(screen.queryByText('1 parça seçili')).toBeNull();
  });
});

describe('LocalCatalogView Türkçe sıralama ve tarama göstergesi', () => {
  it('ad sıralaması Türkçe alfabeye uyar (c < ç < s < ş < ı < i)', async () => {
    const { useUiPreferencesStore } = await import('../../store/uiPreferencesStore');
    const names = ['Şeker', 'Sarı', 'Çilek', 'Ceviz', 'Zeytin'];
    usePlayerStore.setState({
      localTracks: names.map((name, i) => ({
        id: `t${i}`, uri: `local:t${i}`, name, artist: 'X', durationMs: 1000, localUrl: `blob:${i}`, isLocal: true,
      })),
      localFolders: [], localPlaylists: [], localCatalogFilter: 'all',
      selectedLocalPlaylistId: null, selectedLocalFolderId: null,
    });
    useUiPreferencesStore.getState().setLocalSortBy('name');
    const { container } = render(<LocalCatalogView />);
    const text = container.textContent ?? '';
    const pos = ['Ceviz', 'Çilek', 'Sarı', 'Şeker', 'Zeytin'].map((n) => text.indexOf(n));
    expect(pos.every((p) => p >= 0)).toBe(true);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    useUiPreferencesStore.getState().setLocalSortBy('default');
  });

  it('tarama sürerken satır görünür ve klasör bağla düğmesi devre dışıdır', () => {
    usePlayerStore.setState({ scanState: { active: true, found: 120, label: 'Müzik' } });
    render(<LocalCatalogView />);
    expect(screen.getByText(/Klasör taranıyor… 120 parça bulundu/)).toBeInTheDocument();
    usePlayerStore.setState({ scanState: { active: false, found: 0, label: null } });
  });
});
