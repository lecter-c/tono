import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { LibraryView } from './LibraryView';
import { TransportDock } from '../player/TransportDock';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

const scrollToIndexSpy = vi.fn();

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => ({
    getTotalSize: () => count * estimateSize(),
    scrollToIndex: scrollToIndexSpy,
    getVirtualItems: () =>
      Array.from({ length: Math.min(count, 5) }, (_, index) => ({
        index,
        start: index * estimateSize(),
        size: estimateSize(),
        key: index,
      })),
  }),
}));

describe('Photo-free LibraryView & TransportDock', () => {
  beforeEach(() => {
    scrollToIndexSpy.mockClear();
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('renders liked songs by name with zero <img> elements', () => {
    const { container } = render(<LibraryView />);
    expect(screen.getByText(/Beğendiklerim/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('shows 2D shuffle and repeat buttons in TransportDock when secondaryControlMode is 2d', async () => {
    useThemeStore.getState().setDesign({ material: 'physical' });
    useThemeStore.getState().setControls3D({ secondaryControlMode: '2d' });
    const user = userEvent.setup();
    render(<TransportDock />);
    await screen.findByTestId('transport-3d-canvas');
    const shuffleBtn = screen.getByRole('button', { name: /Karıştır/i });
    const repeatBtn = screen.getByRole('button', { name: /Tekrarla/i });
    await user.click(shuffleBtn);
    expect(usePlayerStore.getState().playback.shuffle).toBe(true);
    await user.click(repeatBtn);
    expect(usePlayerStore.getState().playback.repeatMode).toBe('context');
  });

  it('keeps row actions accessible without triggering track playback when clicking queue button', async () => {
    const user = userEvent.setup();
    render(<LibraryView />);
    const queueBefore = usePlayerStore.getState().queueTracks.length;
    const queueBtns = await screen.findAllByRole('button', { name: /Sıraya ekle/i });
    await user.click(queueBtns[0]);
    expect(usePlayerStore.getState().queueTracks.length).toBe(queueBefore + 1);
    expect(usePlayerStore.getState().playback.isPlaying).toBe(false);
  });

  it('sorts tracks visually via Radix Select while preserving original playback context, and handles jump-to-playing once per click', async () => {
    const user = userEvent.setup();
    const onOpenQueue = vi.fn();
    const playSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack').mockResolvedValue(true);
    render(
      <>
        <LibraryView />
        <TransportDock onOpenQueue={onOpenQueue} />
      </>
    );

    // Open Radix Select sort menu and choose "Parça Adı"
    const sortTrigger = screen.getByRole('combobox', { name: 'Parçaları sırala' });
    await user.click(sortTrigger);
    await user.click(await screen.findByRole('option', { name: 'Parça Adı' }));
    expect(sortTrigger).toHaveTextContent('Parça Adı');

    // First visible row should now be "A Real Hero" (alphabetically first in DEMO_LIKED_TRACKS)
    const rows = screen.getAllByRole('row');
    expect(rows[0]).toHaveTextContent('A Real Hero');

    // Toggle direction to Z -> A
    await user.click(screen.getByRole('button', { name: 'Sıralama yönünü değiştir' }));
    expect(screen.getByRole('button', { name: 'Sıralama yönünü değiştir' })).toHaveTextContent('Z → A');

    // Clicking a sorted row passes the displayed (sorted) list as playback context
    await user.click(screen.getAllByRole('row')[0]);
    expect(playSpy).toHaveBeenCalled();
    const passedContext = playSpy.mock.calls[0][1];
    expect(passedContext?.[0].name).toBe('Veridis Quo');

    // Filter clear button works
    const filterInput = screen.getByLabelText('Liste içinde filtrele');
    await user.type(filterInput, 'Nightcall');
    expect(screen.getByText(/1 eşleşme/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filtreyi temizle' }));
    expect(filterInput).toHaveValue('');

    // Jump to playing button scrolls once and does not re-trigger on subsequent sort changes
    await user.click(screen.getByRole('button', { name: 'Çalan parçaya git' }));
    expect(scrollToIndexSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Sıralama yönünü değiştir' }));
    expect(scrollToIndexSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('transport-queue-btn'));
    expect(onOpenQueue).toHaveBeenCalledTimes(1);
    playSpy.mockRestore();
  });

  describe('persistent sort scope and playback context', () => {
    const setupPlaylist = () => {
      const tracks = [...usePlayerStore.getState().likedTracks];
      usePlayerStore.setState({
        activeView: 'playlist',
        selectedPlaylistId: 'pl-1',
        playlists: [
          { id: 'pl-1', uri: 'spotify:playlist:pl1', name: 'PL', trackCount: tracks.length, ownerId: 'me', isWritable: true },
        ],
        activePlaylistTracks: tracks,
      });
      return tracks;
    };

    afterEach(() => {
      useUiPreferencesStore.setState({ librarySortBy: 'default', librarySortDir: 'asc' });
    });

    it('does not apply the persistent sort in the search view', () => {
      const tracks = [...usePlayerStore.getState().likedTracks];
      usePlayerStore.setState({ activeView: 'search', searchQuery: 'x', searchResults: tracks });
      useUiPreferencesStore.setState({ librarySortBy: 'name', librarySortDir: 'asc' });
      render(<LibraryView />);
      expect(screen.getAllByRole('row')[0]).toHaveTextContent(tracks[0].name);
    });

    it('passes null contextUri to playTrack when the playlist is sorted', async () => {
      const user = userEvent.setup();
      setupPlaylist();
      useUiPreferencesStore.setState({ librarySortBy: 'name', librarySortDir: 'asc' });
      const playSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack').mockResolvedValue(true);
      render(<LibraryView />);
      await user.click(screen.getAllByRole('row')[0]);
      expect(playSpy).toHaveBeenCalled();
      expect(playSpy.mock.calls[0][2]).toBeNull();
      playSpy.mockRestore();
    });

    it('passes the playlist uri when sort is default and the filter is empty', async () => {
      const user = userEvent.setup();
      setupPlaylist();
      const playSpy = vi.spyOn(usePlayerStore.getState(), 'playTrack').mockResolvedValue(true);
      render(<LibraryView />);
      await user.click(screen.getAllByRole('row')[0]);
      expect(playSpy).toHaveBeenCalled();
      expect(playSpy.mock.calls[0][2]).toBe('spotify:playlist:pl1');
      playSpy.mockRestore();
    });
  });

  it('shows playlist actions menu on an empty playlist and deletes it after confirmation', async () => {
    const user = userEvent.setup();
    const created = await usePlayerStore.getState().createPlaylist('sa lo');
    await usePlayerStore.getState().selectPlaylist(created!.id);

    render(<LibraryView />);
    expect(screen.getByText('Bu listede parça bulunmuyor.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Liste işlemleri' }));
    await user.click(await screen.findByRole('button', { name: /Listeyi sil/i }));
    await user.click(await screen.findByRole('button', { name: 'Onayla' }));

    expect(usePlayerStore.getState().playlists.some((p) => p.id === created!.id)).toBe(false);
    expect(usePlayerStore.getState().activeView).toBe('liked');
  });
});
