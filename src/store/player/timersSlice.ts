import { runtime } from './runtime';
import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, TimersSlice } from './types';

export function createTimersSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): TimersSlice {
  const { pushToast } = helpers;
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
      const ms = minutes * 60_000;
      set({ sleepTimerEndsAt: Date.now() + ms });
      pushToast(`Uyku zamanlayıcısı: ${minutes} dakika ayarlandı.`, 'success');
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
        set({ focusTimer: { ...ft, running: false, endsAt: null, pausedRemainingSec: rem } });
      } else {
        const sec = ft.pausedRemainingSec && ft.pausedRemainingSec > 0 ? ft.pausedRemainingSec : ft.presetMin * 60;
        set({ focusTimer: { ...ft, running: true, endsAt: Date.now() + sec * 1000, pausedRemainingSec: null } });
      }
    },

    cycleFocusPreset: () => {
      const ft = get().focusTimer;
      const nextPreset: 25 | 50 = ft.presetMin === 25 ? 50 : 25;
      set({
        focusTimer: { presetMin: nextPreset, endsAt: null, pausedRemainingSec: null, running: false },
      });
    },

    resetFocusTimer: () => {
    const ft = get().focusTimer;
    set({
      focusTimer: { ...ft, endsAt: null, pausedRemainingSec: null, running: false },
    });
  },
  };
}
