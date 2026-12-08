import { render, screen, act } from '@testing-library/react';
import { useUiPreferencesStore } from './store/uiPreferencesStore';
import { describe, it, expect, vi } from 'vitest';
import App from './App';

vi.mock('./components/deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

vi.mock('./components/layout/Ambient3DCanvas', () => ({
  Ambient3DCanvas: () => <div data-testid="ambient-3d-canvas" />,
}));

vi.mock('./components/layout/ShaderBackground', () => ({
  ShaderBackground: () => <div data-testid="shader-background" />,
}));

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
