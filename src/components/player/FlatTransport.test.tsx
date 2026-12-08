import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from '../../store/playerStore';
import { FlatTransport } from './FlatTransport';

describe('FlatTransport', () => {
  const actions = {
    togglePlay: vi.fn(),
    prevTrack: vi.fn(),
    nextTrack: vi.fn(),
    toggleShuffle: vi.fn(),
    cycleRepeat: vi.fn(),
  };

  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    Object.values(actions).forEach((f) => f.mockClear());
    usePlayerStore.setState(actions);
  });

  it('her buton doğru store aksiyonunu çağırır', async () => {
    const user = userEvent.setup();
    render(<FlatTransport />);
    await user.click(screen.getByRole('button', { name: 'Karıştır' }));
    await user.click(screen.getByRole('button', { name: 'Önceki' }));
    await user.click(screen.getByRole('button', { name: 'Oynat' }));
    await user.click(screen.getByRole('button', { name: 'Sonraki' }));
    await user.click(screen.getByRole('button', { name: /Tekrar:/ }));
    expect(actions.toggleShuffle).toHaveBeenCalledTimes(1);
    expect(actions.prevTrack).toHaveBeenCalledTimes(1);
    expect(actions.togglePlay).toHaveBeenCalledTimes(1);
    expect(actions.nextTrack).toHaveBeenCalledTimes(1);
    expect(actions.cycleRepeat).toHaveBeenCalledTimes(1);
  });

  it('oynat etiketi isPlaying durumuna göre değişir', () => {
    render(<FlatTransport />);
    expect(screen.getByRole('button', { name: 'Oynat' })).toBeInTheDocument();
    act(() => {
      usePlayerStore.setState((s) => ({ playback: { ...s.playback, isPlaying: true } }));
    });
    expect(screen.getByRole('button', { name: 'Duraklat' })).toBeInTheDocument();
  });

  it('tekrar etiketi ve pressed repeatMode a göre değişir', () => {
    render(<FlatTransport />);
    const set = (repeatMode: 'off' | 'context' | 'track') =>
      act(() => {
        usePlayerStore.setState((s) => ({ playback: { ...s.playback, repeatMode } }));
      });
    set('off');
    expect(screen.getByRole('button', { name: 'Tekrar: kapalı' })).toHaveAttribute('aria-pressed', 'false');
    set('context');
    expect(screen.getByRole('button', { name: 'Tekrar: liste' })).toHaveAttribute('aria-pressed', 'true');
    set('track');
    expect(screen.getByRole('button', { name: 'Tekrar: parça' })).toHaveAttribute('aria-pressed', 'true');
  });
});
