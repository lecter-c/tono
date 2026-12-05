import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LibraryView } from './LibraryView';
import { TransportDock } from '../player/TransportDock';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

describe('Photo-free LibraryView & TransportDock', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('renders liked songs by name with zero <img> elements', () => {
    const { container } = render(<LibraryView />);
    expect(screen.getByText(/Beğendiklerim/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('shows 2D shuffle and repeat buttons in TransportDock when secondaryControlMode is 2d', async () => {
    useThemeStore.getState().setControls3D({ secondaryControlMode: '2d' });
    const user = userEvent.setup();
    render(<TransportDock />);
    const shuffleBtn = screen.getByRole('button', { name: /Karıştır/i });
    const repeatBtn = screen.getByRole('button', { name: /Tekrarla/i });
    await user.click(shuffleBtn);
    expect(usePlayerStore.getState().playback.shuffle).toBe(true);
    await user.click(repeatBtn);
    expect(usePlayerStore.getState().playback.repeatMode).toBe('context');
  });
});
