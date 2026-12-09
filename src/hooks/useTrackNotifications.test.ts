import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayerStore } from '../store/playerStore';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';
import { useTrackNotifications, resetNotificationPermissionToast } from './useTrackNotifications';

const ctor = vi.fn();
const closeSpies: Array<ReturnType<typeof vi.fn>> = [];

function setTrack(id: string) {
  act(() => {
    usePlayerStore.setState({
      playback: {
        ...usePlayerStore.getState().playback,
        currentTrack: { id, name: `Parça ${id}`, artist: `Sanatçı ${id}` } as never,
      },
    });
  });
}

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

describe('useTrackNotifications', () => {
  beforeEach(() => {
    resetNotificationPermissionToast();
    ctor.mockClear();
    closeSpies.length = 0;
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
    class FakeNotification {
      static permission = 'granted';
      onclick: (() => void) | null = null;
      close = vi.fn();
      constructor(title: string, options?: NotificationOptions) {
        ctor(title, options);
        closeSpies.push(this.close);
      }
    }
    vi.stubGlobal('Notification', FakeNotification);
    usePlayerStore.setState({
      playback: { ...usePlayerStore.getState().playback, currentTrack: null },
    });
    setVisibility('hidden');
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    setVisibility('visible');
  });

  it('notifies on track change when hidden, enabled, and permitted', () => {
    useUiPreferencesStore.getState().setTrackNotifications(true);
    renderHook(() => useTrackNotifications());
    setTrack('a');
    expect(ctor).toHaveBeenCalledTimes(1);
    expect(ctor).toHaveBeenCalledWith('Parça a', {
      body: 'Sanatçı a',
      silent: true,
    });
    // same track again does not repeat
    setTrack('a');
    expect(ctor).toHaveBeenCalledTimes(1);
    setTrack('b');
    expect(ctor).toHaveBeenCalledTimes(2);
  });

  it('does not notify while the page is visible and focused', () => {
    useUiPreferencesStore.getState().setTrackNotifications(true);
    setVisibility('visible');
    renderHook(() => useTrackNotifications());
    setTrack('a');
    expect(ctor).not.toHaveBeenCalled();
  });

  it('notifies when the page is visible but not focused', () => {
    useUiPreferencesStore.getState().setTrackNotifications(true);
    setVisibility('visible');
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    renderHook(() => useTrackNotifications());
    setTrack('a');
    expect(ctor).toHaveBeenCalledTimes(1);
  });

  it('closes the previous notification when a new one is shown', () => {
    useUiPreferencesStore.getState().setTrackNotifications(true);
    renderHook(() => useTrackNotifications());
    setTrack('a');
    setTrack('b');
    expect(ctor).toHaveBeenCalledTimes(2);
    expect(closeSpies[0]).toHaveBeenCalledTimes(1);
    expect(closeSpies[1]).not.toHaveBeenCalled();
  });

  it('does not notify when the setting is off', () => {
    renderHook(() => useTrackNotifications());
    setTrack('a');
    expect(ctor).not.toHaveBeenCalled();
  });

  it('does not notify without permission', () => {
    (Notification as unknown as { permission: string }).permission = 'denied';
    useUiPreferencesStore.getState().setTrackNotifications(true);
    renderHook(() => useTrackNotifications());
    setTrack('a');
    expect(ctor).not.toHaveBeenCalled();
  });

  it('shows a one-time info toast when permission is not granted', () => {
    (Notification as unknown as { permission: string }).permission = 'denied';
    const pushToast = vi.fn();
    usePlayerStore.setState({ pushToast });
    useUiPreferencesStore.getState().setTrackNotifications(true);
    renderHook(() => useTrackNotifications());
    setTrack('a');
    setTrack('b');
    expect(pushToast).toHaveBeenCalledTimes(1);
    expect(pushToast).toHaveBeenCalledWith(
      'Bildirim izni kapalı; tarayıcı/sistem ayarlarından izin ver.',
      'info',
    );
    expect(useUiPreferencesStore.getState().trackNotifications).toBe(true);
  });
});
