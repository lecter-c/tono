import { render, screen } from '@testing-library/react';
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
  it('renders the Müzik shell without images', () => {
    const { container } = render(<App />);
    expect(screen.getByText(/Müzik/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });
});
