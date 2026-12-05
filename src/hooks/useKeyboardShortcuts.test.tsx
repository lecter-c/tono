import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { usePlayerStore } from '../store/playerStore';

function Harness({ onToggleStudio }: { onToggleStudio: () => void }) {
  useKeyboardShortcuts({ onToggleStudio });
  return <input aria-label="search-input" />;
}

describe('useKeyboardShortcuts', () => {
  beforeEach(() => usePlayerStore.getState().resetToDemo());

  it('triggers studio toggle on C when outside inputs, but ignores C and Space inside inputs', () => {
    const onToggleStudio = vi.fn();
    const { getByLabelText } = render(<Harness onToggleStudio={onToggleStudio} />);
    fireEvent.keyDown(window, { key: 'c' });
    expect(onToggleStudio).toHaveBeenCalledTimes(1);

    const input = getByLabelText('search-input');
    input.focus();
    fireEvent.keyDown(input, { key: 'c' });
    fireEvent.keyDown(input, { key: ' ' });
    expect(onToggleStudio).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().playback.isPlaying).toBe(false);
  });
});
