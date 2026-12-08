import { useEffect } from 'react';
import { startFrameMonitor } from '../lib/frameMonitor';
import { usePlayerStore } from '../store/playerStore';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';

interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  level: number;
}

export function usePerformanceGuard(): void {
  const renderQuality = useUiPreferencesStore((s) => s.renderQuality);
  const enabled = useUiPreferencesStore((s) => s.performanceGuardEnabled);
  const active = useUiPreferencesStore((s) => s.performanceGuardActive);
  const dismissed = useUiPreferencesStore((s) => s.performanceGuardDismissed);

  const shouldMonitor = renderQuality === 'auto' && enabled && !active && !dismissed;

  useEffect(() => {
    if (!shouldMonitor) return;
    return startFrameMonitor({
      onLow: () => {
        useUiPreferencesStore.getState().activatePerformanceGuard('fps');
        usePlayerStore
          .getState()
          .pushToast("Görüntü takıldığı için efektler azaltıldı · Stüdyo → Düzen'den değiştirebilirsin.", 'info');
      },
    });
  }, [shouldMonitor]);

  useEffect(() => {
    if (!shouldMonitor) return;
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') return;
    let cancelled = false;
    let battery: BatteryManagerLike | null = null;

    const check = () => {
      if (cancelled || !battery) return;
      if (!battery.charging && battery.level <= 0.2) {
        const st = useUiPreferencesStore.getState();
        if (st.performanceGuardActive) return;
        st.activatePerformanceGuard('battery');
        usePlayerStore.getState().pushToast('Pil azaldığı için efektler azaltıldı.', 'info');
      }
    };

    void nav
      .getBattery()
      .then((b) => {
        if (cancelled) return;
        battery = b;
        b.addEventListener('chargingchange', check);
        b.addEventListener('levelchange', check);
        check();
      })
      .catch(() => {
        // Battery API unavailable or denied; ignore silently.
      });

    return () => {
      cancelled = true;
      battery?.removeEventListener('chargingchange', check);
      battery?.removeEventListener('levelchange', check);
    };
  }, [shouldMonitor]);
}
