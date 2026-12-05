import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { SpatialPlaylistBar } from './SpatialPlaylistBar';
import { usePlayerStore } from '../../store/playerStore';
import { DEMO_PLAYLISTS } from '../../data/demoData';

describe('SpatialPlaylistBar', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
  });

  it('expands smoothly on mouse hover to reveal playlist names with zero images', () => {
    const { container } = render(<SpatialPlaylistBar />);
    const dock = screen.getByTestId('spatial-playlist-dock');
    expect(dock).toHaveAttribute('data-expanded', 'false');

    fireEvent.mouseEnter(dock);
    expect(dock).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText(DEMO_PLAYLISTS[0].name)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('opens the clicked playlist and collapses the hover shelf cleanly', async () => {
    const user = userEvent.setup();
    render(<SpatialPlaylistBar />);
    const dock = screen.getByTestId('spatial-playlist-dock');

    fireEvent.mouseEnter(dock);
    const target = DEMO_PLAYLISTS[1];
    await user.click(screen.getByRole('button', { name: new RegExp(target.name, 'i') }));

    expect(usePlayerStore.getState().activeView).toBe('playlist');
    expect(usePlayerStore.getState().selectedPlaylistId).toBe(target.id);
    expect(dock).toHaveAttribute('data-expanded', 'false');
  });
});
