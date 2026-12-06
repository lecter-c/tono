import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import { usePlayerStore } from '../store/playerStore';

function Harness({
  onToggleStudio,
  onTogglePalette,
}: {
  onToggleStudio: () => void;
  onTogglePalette?: () => void;
}) {
  useKeyboardShortcuts({ onToggleStudio, onTogglePalette });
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

  it('toggles command palette on Ctrl+K once and ignores repeated keydown events', () => {
    const onTogglePalette = vi.fn();
    render(<Harness onToggleStudio={() => {}} onTogglePalette={onTogglePalette} />);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, repeat: false });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, repeat: true });
    expect(onTogglePalette).toHaveBeenCalledTimes(1);
  });

  it('ignores arrow keys inside [data-theme-gallery] so theme browsing does not skip tracks', () => {
    const { container } = render(
      <div>
        <Harness onToggleStudio={() => {}} />
        <div data-theme-gallery="true">
          <button type="button">Kart</button>
        </div>
      </div>
    );
    const btn = container.querySelector('[data-theme-gallery] button') as HTMLButtonElement;
    btn.focus();
    const beforeTrack = usePlayerStore.getState().playback.currentTrack?.id;
    fireEvent.keyDown(btn, { key: 'ArrowRight' });
    expect(usePlayerStore.getState().playback.currentTrack?.id).toBe(beforeTrack);
  });

});
