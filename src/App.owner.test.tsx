import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const lock = vi.hoisted(() => ({ cb: null as null | ((isOwner: boolean) => void) }));

vi.mock('./lib/tabCoordinator', () => ({
  acquirePlaybackOwnerLock: (cb: (isOwner: boolean) => void) => {
    lock.cb = cb;
    return () => {};
  },
}));

import App from './App';
import { usePlayerStore } from './store/playerStore';

const MSG = 'başka bir pencerede aktif';
const elsewhere = () => usePlayerStore.getState().toasts.filter((t) => t.message.includes(MSG));

describe('App playback-owner band', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    usePlayerStore.setState({ toasts: [] });
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('late ownership (false then true within grace) never shows the band', () => {
    render(<App />);
    act(() => lock.cb!(false));
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => lock.cb!(true));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(elsewhere()).toHaveLength(0);
  });

  it('shows the band after the grace period and removes it once ownership arrives', () => {
    render(<App />);
    act(() => lock.cb!(false));
    expect(elsewhere()).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(elsewhere()).toHaveLength(1);
    act(() => lock.cb!(true));
    expect(elsewhere()).toHaveLength(0);
  });
});
