import { render, screen, act } from '@testing-library/react';
import { useUiPreferencesStore } from './store/uiPreferencesStore';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('App smoke test', () => {
  it('integrates side flows and ring without remounting the playlist navigator', () => {
    const previousWidth = window.innerWidth;
    const previousHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
    const { container } = render(<App />);
    const navigator = screen.getByTestId('spatial-playlist-carousel');
    for (const mode of ['leftFlow', 'rightFlow', 'ring'] as const) {
      act(() => useUiPreferencesStore.getState().setPlaylistBarMode(mode));
      expect(container.querySelector('[data-workspace-layout]')).toHaveAttribute('data-workspace-layout', mode);
      expect(screen.getByTestId('spatial-playlist-carousel')).toBe(navigator);
    }
    act(() => useUiPreferencesStore.getState().resetUiPreferences());
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: previousWidth });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: previousHeight });
  });

  it('renders the Tono shell without images', () => {
    const { container } = render(<App />);
    expect(screen.getAllByText(/Tono/i).length).toBeGreaterThan(0);
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });
});
