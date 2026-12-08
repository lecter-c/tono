import { create } from 'zustand';
import type { ZenScale } from '../types/theme';

export const ZEN_PREFS_STORAGE_KEY = 'tono.zen.prefs.v1';
export const MIN_ZEN_SCALE = 0.65;
export const MAX_ZEN_SCALE = 1.75;
export const ZEN_SCALE_STEP = 0.05;

export interface ZenPreferencesData {
  scaleByMode: Record<ZenScale, number>;
  balanceBackground: boolean;
  lyricsEnabled: boolean;
}

const DEFAULT_SCALE_BY_MODE: Record<ZenScale, number> = {
  compact: 1,
  stage: 1,
  panoramic: 1,
};

export function clampZenScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(MAX_ZEN_SCALE, Math.max(MIN_ZEN_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

function defaultData(): ZenPreferencesData {
  return {
    scaleByMode: { ...DEFAULT_SCALE_BY_MODE },
    balanceBackground: true,
    lyricsEnabled: false,
  };
}

function loadPersistedZenPrefs(): ZenPreferencesData {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(ZEN_PREFS_STORAGE_KEY) : null;
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw) as Partial<ZenPreferencesData> | null;
    if (!parsed || typeof parsed !== 'object') return defaultData();
    const s = parsed.scaleByMode as Partial<Record<ZenScale, unknown>> | undefined;
    return {
      scaleByMode: {
        compact: typeof s?.compact === 'number' ? clampZenScale(s.compact) : 1,
        stage: typeof s?.stage === 'number' ? clampZenScale(s.stage) : 1,
        panoramic: typeof s?.panoramic === 'number' ? clampZenScale(s.panoramic) : 1,
      },
      balanceBackground:
        typeof parsed.balanceBackground === 'boolean' ? parsed.balanceBackground : true,
      lyricsEnabled: parsed.lyricsEnabled === true,
    };
  } catch {
    return defaultData();
  }
}

function persistZenPrefs(data: ZenPreferencesData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ZEN_PREFS_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export interface ZenPreferencesStore extends ZenPreferencesData {
  setScaleForMode: (mode: ZenScale, scale: number, persist?: boolean) => void;
  resetScaleForMode: (mode: ZenScale) => void;
  setBalanceBackground: (enabled: boolean) => void;
  setLyricsEnabled: (enabled: boolean) => void;
  reloadFromStorage: () => void;
  resetPreferences: () => void;
}

const initial = loadPersistedZenPrefs();

export const useZenPreferencesStore = create<ZenPreferencesStore>((set, get) => ({
  ...initial,

  setScaleForMode: (mode, scale, persist = true) => {
    const nextScale = clampZenScale(scale);
    const nextData: ZenPreferencesData = {
      scaleByMode: {
        ...get().scaleByMode,
        [mode]: nextScale,
      },
      balanceBackground: get().balanceBackground,
      lyricsEnabled: get().lyricsEnabled,
    };
    set(nextData);
    if (persist) {
      persistZenPrefs(nextData);
    }
  },

  resetScaleForMode: (mode) => {
    const nextData: ZenPreferencesData = {
      scaleByMode: {
        ...get().scaleByMode,
        [mode]: 1,
      },
      balanceBackground: get().balanceBackground,
      lyricsEnabled: get().lyricsEnabled,
    };
    set(nextData);
    persistZenPrefs(nextData);
  },

  setBalanceBackground: (enabled) => {
    const nextData: ZenPreferencesData = {
      scaleByMode: { ...get().scaleByMode },
      balanceBackground: Boolean(enabled),
      lyricsEnabled: get().lyricsEnabled,
    };
    set(nextData);
    persistZenPrefs(nextData);
  },

  setLyricsEnabled: (enabled) => {
    const nextData: ZenPreferencesData = {
      scaleByMode: { ...get().scaleByMode },
      balanceBackground: get().balanceBackground,
      lyricsEnabled: enabled === true,
    };
    set(nextData);
    persistZenPrefs(nextData);
  },

  reloadFromStorage: () => {
    set(loadPersistedZenPrefs());
  },

  resetPreferences: () => {
    const fresh = defaultData();
    set(fresh);
    persistZenPrefs(fresh);
  },
}));
