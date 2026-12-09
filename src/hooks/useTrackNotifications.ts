import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../store/playerStore';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';

let permissionToastShown = false;

/** Test yardımcısı: oturum başına bir kez gösterilen izin uyarısını sıfırlar. */
export function resetNotificationPermissionToast(): void {
  permissionToastShown = false;
}

export function useTrackNotifications(): void {
  const enabled = useUiPreferencesStore((s) => s.trackNotifications);
  const lastNotifiedId = useRef<string | null>(null);
  const lastNotification = useRef<Notification | null>(null);

  useEffect(() => {
    if (!enabled || typeof Notification === 'undefined') return;
    lastNotifiedId.current = usePlayerStore.getState().playback.currentTrack?.id ?? null;

    const unsubscribe = usePlayerStore.subscribe((st) => {
      const track = st.playback.currentTrack;
      if (!track || track.id === lastNotifiedId.current) return;
      lastNotifiedId.current = track.id;
      if (Notification.permission !== 'granted') {
        if (!permissionToastShown) {
          permissionToastShown = true;
          st.pushToast('Bildirim izni kapalı; tarayıcı/sistem ayarlarından izin ver.', 'info');
        }
        return;
      }
      if (document.visibilityState !== 'hidden' && document.hasFocus()) return;
      try {
        lastNotification.current?.close();
        const notification = new Notification(track.name, {
          body: track.artist,
          silent: true,
        });
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
        lastNotification.current = notification;
      } catch {
        // some environments throw on construction; ignore
      }
    });

    return () => {
      unsubscribe();
      try {
        lastNotification.current?.close();
      } catch {
        // ignore
      }
      lastNotification.current = null;
    };
  }, [enabled]);
}
