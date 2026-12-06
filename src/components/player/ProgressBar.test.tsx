import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { ProgressBar } from './ProgressBar';

describe('ProgressBar', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('supports remaining time toggle, keyboard stepping, and ignores seek on zero-duration tracks', async () => {
    const user = userEvent.setup();
    const seekSpy = vi.spyOn(usePlayerStore.getState(), 'seekTo');
    render(<ProgressBar />);

    const slider = screen.getByRole('slider', { name: 'Parça Konumu' });
    slider.focus();
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(seekSpy).toHaveBeenCalled();

    const toggleBtn = screen.getByRole('button', { name: /Kalan süreyi göster/i });
    await user.click(toggleBtn);
    expect(useUiPreferencesStore.getState().showRemainingTime).toBe(true);

    // Zero duration track should not emit seekTo
    seekSpy.mockClear();
    usePlayerStore.setState((s) => ({
      playback: { ...s.playback, durationMs: 0 },
    }));
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(seekSpy).not.toHaveBeenCalled();
  });
});
