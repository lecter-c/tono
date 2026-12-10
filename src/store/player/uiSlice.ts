import type { StoreHelpers } from './context';
import type { PlayerSet, PlayerGet, UiSlice } from './types';

export function createUiSlice(
  set: PlayerSet,
  get: PlayerGet,
  helpers: StoreHelpers
): UiSlice {
  const { pushToast, pauseToast, resumeToast } = helpers;
  return {
    pushToast,
    pauseToast,
    resumeToast,
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    setActiveView: (view) => set({ activeView: view }),
  };
}
