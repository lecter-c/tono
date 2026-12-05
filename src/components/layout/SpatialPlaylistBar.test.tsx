import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { SpatialPlaylistBar } from './SpatialPlaylistBar';
import { usePlayerStore } from '../../store/playerStore';
import { DEMO_PLAYLISTS } from '../../data/demoData';

describe('SpatialPlaylistBar (3D Circular Carousel)', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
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
});
