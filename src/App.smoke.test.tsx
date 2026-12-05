import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('App smoke test', () => {
  it('renders the Deck shell without images', () => {
    const { container } = render(<App />);
    expect(screen.getByText(/DECK/i)).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });
});
