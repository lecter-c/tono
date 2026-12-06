import { render, screen, fireEvent, act } from '@testing-library/react';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { SpatialPlaylistBar } from './SpatialPlaylistBar';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { DEMO_PLAYLISTS } from '../../data/demoData';

describe('SpatialPlaylistBar (3D Circular Carousel)', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('spins infinitely via mouse wheel without opening the playlist until clicked', () => {
    const { container } = render(<SpatialPlaylistBar />);
    const carousel = screen.getByTestId('spatial-playlist-carousel');

    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[0].id);
    expect(usePlayerStore.getState().activeView).toBe('liked');

    // Wheel forward -> moves focus to playlist 2 without changing activeView
    fireEvent.wheel(carousel, { deltaY: 120 });
    expect(carousel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    expect(usePlayerStore.getState().activeView).toBe('liked');

    // Wheel backward twice -> wraps infinitely to the last playlist ("SON")
    fireEvent.wheel(carousel, { deltaY: -120 });
    fireEvent.wheel(carousel, { deltaY: -120 });
    expect(carousel).toHaveAttribute(
      'data-focused-id',
      DEMO_PLAYLISTS[DEMO_PLAYLISTS.length - 1].id
    );
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('opens the focused playlist with transition when clicked', async () => {
    const user = userEvent.setup();
    render(<SpatialPlaylistBar />);
    const carousel = screen.getByTestId('spatial-playlist-carousel');

    fireEvent.wheel(carousel, { deltaY: 120 });
    const centerCard = screen.getByTestId('carousel-card-center');
    await user.click(centerCard);

    expect(usePlayerStore.getState().activeView).toBe('playlist');
    expect(usePlayerStore.getState().selectedPlaylistId).toBe(DEMO_PLAYLISTS[1].id);
  });

  it('shows local lists in the same wheel and opens them without changing playback source', () => {
    usePlayerStore.setState({ activeView: 'local', localPlaylists: [
      { id: 'local-pl-one', name: 'Yerel Gece', folderId: null, trackIds: [], createdAt: 1, updatedAt: 1 },
    ] });
    render(<SpatialPlaylistBar />);
    expect(screen.queryByRole('button', { name: DEMO_PLAYLISTS[0].name })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yerel Gece' }));
    expect(usePlayerStore.getState().selectedLocalPlaylistId).toBe('local-pl-one');
    expect(usePlayerStore.getState().localCatalogFilter).toBe('playlist');
    expect(usePlayerStore.getState().playbackSource).toBe('demo');
  });

  it('preserves each source focus and handles an empty search without a stale focused card', () => {
    render(<SpatialPlaylistBar />);
    const wheel = screen.getByTestId('spatial-playlist-carousel');
    fireEvent.wheel(wheel, { deltaY: 120 });
    act(() => usePlayerStore.getState().setActiveView('local'));
    expect(wheel).toHaveAttribute('data-source', 'local');
    expect(screen.getByRole('button', { name: 'Tüm Parçalar' })).toBeInTheDocument();
    act(() => usePlayerStore.getState().setActiveView('liked'));
    expect(wheel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
    fireEvent.click(screen.getByRole('button', { name: 'Çalma listesi bul' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Çalma listesi ara' }), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText('Eşleşen liste bulunamadı.')).toBeInTheDocument();
    expect(screen.queryByTestId('carousel-card-center')).not.toBeInTheDocument();
  });

  it('accumulates trackpad movement without racing through every tiny wheel event', () => {
    render(<SpatialPlaylistBar />);
    const wheel = screen.getByTestId('spatial-playlist-carousel');
    for (let i = 0; i < 3; i++) fireEvent.wheel(wheel, { deltaY: 10 });
    expect(wheel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[0].id);
    fireEvent.wheel(wheel, { deltaY: 10 });
    expect(wheel).toHaveAttribute('data-focused-id', DEMO_PLAYLISTS[1].id);
  });

  it('uses perspective in both side orientations and keeps text cards upright', () => {
    const { rerender } = render(<SpatialPlaylistBar layout="leftFlow" />);
    const card = screen.getByTestId('carousel-card-center');
    expect(card.style.transform).toContain('translate3d');
    expect(card.style.transform).not.toContain('rotateZ(90');
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-axis', 'left');
    rerender(<SpatialPlaylistBar layout="rightFlow" />);
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-axis', 'right');
    expect(screen.getByTestId('carousel-card-center')).toBe(card);
  });

  it('keeps card arrows from changing the playing track and uses a responsive ring window', () => {
    const playlists = Array.from({ length: 24 }, (_, i) => ({ ...DEMO_PLAYLISTS[0], id: `many-${i}`, name: `Liste ${i}` }));
    usePlayerStore.setState({ playlists });
    useUiPreferencesStore.getState().setPlaylistBarMode('ring');
    const { container } = render(<SpatialPlaylistBar />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Liste 0' }), { key: 'ArrowRight' });
    expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-focused-id', 'many-1');
    expect(container.querySelectorAll('.tono-playlist-card').length).toBeGreaterThan(8);
    expect(container.querySelectorAll('.tono-playlist-card').length).toBeLessThanOrEqual(16);
    act(() => usePlayerStore.setState({ playlists: [] }));
    expect(screen.getByText('Henüz çalma listesi yok.')).toBeInTheDocument();
  });

  it('supports all layout choices without changing the selected library', () => {
    render(<SpatialPlaylistBar />);
    for (const mode of ['leftFlow', 'rightFlow', 'ring', 'compact', 'showcase']) {
      fireEvent.change(screen.getByRole('combobox', { name: 'Liste yerleşimi' }), { target: { value: mode } });
      expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute('data-bar-mode', mode);
      expect(usePlayerStore.getState().activeView).toBe('liked');
    }
  });

  it('supports switching across all 5 3D carousel animations', () => {
    const modes = ['cascade', 'coverflow', 'orbit', 'flip', 'fan'] as const;
    const { rerender } = render(<SpatialPlaylistBar />);
    for (const mode of modes) {
      act(() => useThemeStore.getState().setLayout({ carouselAnimation: mode }));
      rerender(<SpatialPlaylistBar />);
      expect(screen.getByTestId('spatial-playlist-carousel')).toHaveAttribute(
        'data-animation',
        mode
      );
    }
  });
});
