import { render, screen, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { FocusTimerWidget } from './FocusTimerWidget';
import { usePlayerStore } from '../../store/playerStore';

describe('FocusTimerWidget', () => {
  it('shows HENÜZ PARÇA YOK when no track has been played', () => {
    act(() => usePlayerStore.setState({ sessionTracksPlayed: 0 }));
    render(<FocusTimerWidget />);
    expect(screen.getByText('HENÜZ PARÇA YOK')).toBeInTheDocument();
  });

  it('shows the count once tracks were played', () => {
    act(() => usePlayerStore.setState({ sessionTracksPlayed: 3 }));
    render(<FocusTimerWidget />);
    expect(screen.getByText(/3 parça/)).toBeInTheDocument();
    expect(screen.queryByText('HENÜZ PARÇA YOK')).not.toBeInTheDocument();
  });
});
