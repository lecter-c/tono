import { runtime } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, TimersSlice } from './types';

/** setTimeout üst sınırı (2^31-1 ms); daha uzun beklemeler parçalanır. */
const MAX_TIMEOUT_MS = 2_147_483_647;
/** Uyku zamanlayıcısı üst sınırı (dakika). */
const MAX_SLEEP_MINUTES = 1440;

function clearFocusTimerHandle() {
  if (runtime.focusTimerHandle) {
    clearTimeout(runtime.focusTimerHandle);
    runtime.focusTimerHandle = null;
  }
}

export function createTimersSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): TimersSlice {
  const { pushToast } = helpers;

  const completeFocusTimer = (presetMin: number) => {
    get().resetFocusTimer();
    pushToast(`Odak seansı tamamlandı (${presetMin} dk)!`, 'success');
  };

  /** Bitiş zamanına göre zamanlayıcı kurar; widget mount olmasa da çalışır. */
  const scheduleFocusTimer = (endsAt: number) => {
    clearFocusTimerHandle();
    const tick = () => {
      runtime.focusTimerHandle = null;
      const ft = get().focusTimer;
      if (!ft.running || ft.endsAt !== endsAt) return;
      const remaining = endsAt - Date.now();
      if (remaining <= 0) {
        completeFocusTimer(ft.presetMin);
        return;
      }
      runtime.focusTimerHandle = setTimeout(tick, Math.min(remaining, MAX_TIMEOUT_MS));
    };
    runtime.focusTimerHandle = setTimeout(tick, Math.max(0, Math.min(endsAt - Date.now(), MAX_TIMEOUT_MS)));
  };

  // Kalıcı/önceden kurulmuş çalışan sayaç varsa yeniden kur ya da geçmişse hemen tamamla.
  queueMicrotask(() => {
    const ft = get().focusTimer;
    if (ft.running && ft.endsAt) {
      if (ft.endsAt <= Date.now()) completeFocusTimer(ft.presetMin);
      else scheduleFocusTimer(ft.endsAt);
    }
  });

  return {
    setSleepTimer: (minutes) => {
      if (runtime.sleepTimerHandle) {
        clearTimeout(runtime.sleepTimerHandle);
        runtime.sleepTimerHandle = null;
      }
      if (!minutes || minutes <= 0) {
        set({ sleepTimerEndsAt: null });
        pushToast('Uyku zamanlayıcısı kapatıldı.', 'info');
        return;
      }
      const clampedMinutes = Math.min(MAX_SLEEP_MINUTES, minutes);
      const ms = clampedMinutes * 60_000;
      set({ sleepTimerEndsAt: Date.now() + ms });
      pushToast(`Uyku zamanlayıcısı: ${clampedMinutes} dakika ayarlandı.`, 'success');
      runtime.sleepTimerHandle = setTimeout(() => {
        runtime.sleepTimerHandle = null;
        set({ sleepTimerEndsAt: null });
        const st = get();
        if (st.playback.isPlaying) {
          void st.togglePlay();
        }
        pushToast('Uyku zamanlayıcısı doldu · Müzik duraklatıldı.', 'info');
      }, ms);
    },

    toggleFocusTimer: () => {
      const ft = get().focusTimer;
      if (ft.running && ft.endsAt) {
        const rem = Math.max(0, Math.ceil((ft.endsAt - Date.now()) / 1000));
        clearFocusTimerHandle();
        set({ focusTimer: { ...ft, running: false, endsAt: null, pausedRemainingSec: rem } });
      } else {
        const sec = ft.pausedRemainingSec && ft.pausedRemainingSec > 0 ? ft.pausedRemainingSec : ft.presetMin * 60;
        const endsAt = Date.now() + sec * 1000;
        set({ focusTimer: { ...ft, running: true, endsAt, pausedRemainingSec: null } });
        scheduleFocusTimer(endsAt);
      }
    },

    cycleFocusPreset: () => {
      const ft = get().focusTimer;
      const nextPreset: 25 | 50 = ft.presetMin === 25 ? 50 : 25;
      clearFocusTimerHandle();
      set({
        focusTimer: { presetMin: nextPreset, endsAt: null, pausedRemainingSec: null, running: false },
      });
    },

    resetFocusTimer: () => {
      clearFocusTimerHandle();
      const ft = get().focusTimer;
      set({
        focusTimer: { ...ft, endsAt: null, pausedRemainingSec: null, running: false },
      });
    },
  };
}
