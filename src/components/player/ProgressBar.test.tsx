import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

  it('aria-valuenow (saniye) ve aria-valuetext değerlerini günceller', async () => {
    usePlayerStore.setState((s) => ({
      playback: {
        ...s.playback,
        isPlaying: false,
        positionMs: 83_400,
        durationMs: 225_000,
        positionUpdatedAt: Date.now(),
      },
    }));
    render(<ProgressBar />);
    const slider = screen.getByRole('slider', { name: 'Parça Konumu' });
    await waitFor(() => expect(slider).toHaveAttribute('aria-valuenow', '83'));
    expect(slider).toHaveAttribute('aria-valuetext', '1:23 / 3:45');
    expect(slider).toHaveAttribute('aria-valuemax', '225');
  });
});
