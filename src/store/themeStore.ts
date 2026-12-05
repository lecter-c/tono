import { create } from 'zustand';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import { applyThemeToDocument, isValidThemeConfig, parseThemeJson } from '../lib/theme-css';
import type {
  ColorsConfig,
  Controls3DConfig,
  GlowConfig,
  ThemeConfig,
  ThemePreset,
  TypographyConfig,
} from '../types/theme';

const STORAGE_KEY = 'deck.theme.v1';

interface PersistedThemeState {
  theme: ThemeConfig;
  activePresetId: string | null;
  customPresets: ThemePreset[];
}

function loadPersisted(): PersistedThemeState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) {
      return {
        theme: structuredClone(DEFAULT_THEME),
        activePresetId: BUILT_IN_PRESETS[0].id,
        customPresets: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedThemeState>;
    const theme = isValidThemeConfig(parsed.theme)
      ? structuredClone(parsed.theme)
      : structuredClone(DEFAULT_THEME);
    const customPresets = Array.isArray(parsed.customPresets)
      ? parsed.customPresets.filter(
          (p): p is ThemePreset =>
            Boolean(p) &&
            typeof p.id === 'string' &&
            typeof p.name === 'string' &&
            isValidThemeConfig(p.theme)
        )
      : [];
    return {
      theme,
      activePresetId: typeof parsed.activePresetId === 'string' ? parsed.activePresetId : null,
      customPresets,
    };
  } catch {
    return {
      theme: structuredClone(DEFAULT_THEME),
      activePresetId: BUILT_IN_PRESETS[0].id,
      customPresets: [],
    };
  }
}

function persistState(state: PersistedThemeState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export interface ThemeStoreState {
  theme: ThemeConfig;
  activePresetId: string | null;
  customPresets: ThemePreset[];
  setColor: <K extends keyof ColorsConfig>(key: K, value: ColorsConfig[K]) => void;
  setGlow: (patch: Partial<GlowConfig>) => void;
  setTypography: (patch: Partial<TypographyConfig>) => void;
  setControls3D: (patch: Partial<Controls3DConfig>) => void;
  applyPreset: (presetId: string) => void;
  saveCustomPreset: (name: string) => ThemePreset;
  deleteCustomPreset: (presetId: string) => void;
  importThemeJson: (raw: string) => { ok: boolean; error?: string };
  exportThemeJson: () => string;
  resetTheme: () => void;
}

const initial = loadPersisted();
applyThemeToDocument(initial.theme);

export const useThemeStore = create<ThemeStoreState>((set, get) => {
  const commit = (next: PersistedThemeState) => {
    applyThemeToDocument(next.theme);
    persistState(next);
    set(next);
  };

  return {
    ...initial,

    setColor: (key, value) => {
      const { theme, customPresets } = get();
      const nextTheme: ThemeConfig = {
        ...theme,
        colors: { ...theme.colors, [key]: value },
      };
      commit({ theme: nextTheme, activePresetId: null, customPresets });
    },

    setGlow: (patch) => {
      const { theme, customPresets } = get();
      const nextTheme: ThemeConfig = {
        ...theme,
        glow: { ...theme.glow, ...patch },
      };
      commit({ theme: nextTheme, activePresetId: null, customPresets });
    },

    setTypography: (patch) => {
      const { theme, customPresets } = get();
      const nextTheme: ThemeConfig = {
        ...theme,
        typography: { ...theme.typography, ...patch },
      };
      commit({ theme: nextTheme, activePresetId: null, customPresets });
    },

    setControls3D: (patch) => {
      const { theme, customPresets } = get();
      const nextTheme: ThemeConfig = {
        ...theme,
        controls3D: { ...theme.controls3D, ...patch },
      };
      commit({ theme: nextTheme, activePresetId: null, customPresets });
    },

    applyPreset: (presetId) => {
      const { customPresets } = get();
      const preset = [...BUILT_IN_PRESETS, ...customPresets].find((p) => p.id === presetId);
      if (!preset) return;
      commit({
        theme: structuredClone(preset.theme),
        activePresetId: preset.id,
        customPresets,
      });
    },

    saveCustomPreset: (name) => {
      const { theme, customPresets } = get();
      const cleanName = name.trim() || `Özel Tema ${customPresets.length + 1}`;
      const preset: ThemePreset = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        builtIn: false,
        theme: structuredClone(theme),
      };
      const nextPresets = [...customPresets, preset];
      commit({ theme, activePresetId: preset.id, customPresets: nextPresets });
      return preset;
    },

    deleteCustomPreset: (presetId) => {
      const { theme, activePresetId, customPresets } = get();
      const nextPresets = customPresets.filter((p) => p.id !== presetId);
      commit({
        theme,
        activePresetId: activePresetId === presetId ? null : activePresetId,
        customPresets: nextPresets,
      });
    },

    importThemeJson: (raw) => {
      const parsed = parseThemeJson(raw);
      if (!parsed) {
        return { ok: false, error: 'Geçersiz tema JSON formatı.' };
      }
      const { customPresets } = get();
      commit({ theme: parsed, activePresetId: null, customPresets });
      return { ok: true };
    },

    exportThemeJson: () => JSON.stringify(get().theme, null, 2),

    resetTheme: () => {
      const { customPresets } = get();
      commit({
        theme: structuredClone(DEFAULT_THEME),
        activePresetId: BUILT_IN_PRESETS[0].id,
        customPresets,
      });
    },
  };
});
