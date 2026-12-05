import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import App from './App';

vi.mock('./components/deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

describe('App smoke test', () => {
  it('renders the Deck shell without images', () => {
    const { container } = render(<App />);
    expect(screen.getByText(/DECK/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });
});
