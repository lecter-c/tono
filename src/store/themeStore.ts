import { create } from 'zustand';
import { BUILT_IN_PRESETS, DEFAULT_THEME } from '../data/presets';
import { applyThemeToDocument, normalizeThemeConfig, parseThemeJson } from '../lib/theme-css';
import type {
  ColorsConfig,
  Controls3DConfig,
  GlowConfig,
  LayoutConfig,
  SurfaceConfig,
  ThemeConfig,
  ThemePreset,
  TypographyConfig,
} from '../types/theme';

const STORAGE_KEY = 'deck.theme.v2';
const LEGACY_STORAGE_KEY = 'deck.theme.v1';

interface PersistedThemeState {
  theme: ThemeConfig;
  activePresetId: string | null;
  customPresets: ThemePreset[];
}

function loadPersisted(): PersistedThemeState {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (!raw && typeof localStorage !== 'undefined') {
      // One-time Spatial UI migration from v1: preserve user colors/fonts/glow/3D & customPresets,
      // while upgrading layout/surface to the new Spatial UI defaults.
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<PersistedThemeState>;
        const norm = normalizeThemeConfig(legacy.theme);
        if (norm) {
          const migrated: ThemeConfig = {
            ...norm,
            layout: {
              ...norm.layout,
              gap: Math.max(10, norm.layout.gap),
              radius: Math.max(14, norm.layout.radius),
              sidebarPosition: 'hidden',
              floatingDock: true,
            },
            surface: {
              ...norm.surface,
              panelBlur: Math.max(14, norm.surface.panelBlur),
              panelOpacity: Math.min(0.84, norm.surface.panelOpacity),
            },
          };
          const customPresets = Array.isArray(legacy.customPresets)
            ? legacy.customPresets
                .map((p) => {
                  if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return null;
                  const pNorm = normalizeThemeConfig(p.theme);
                  return pNorm ? { id: p.id, name: p.name, builtIn: false, theme: pNorm } : null;
                })
                .filter((p): p is ThemePreset => p !== null)
            : [];
          return {
            theme: migrated,
            activePresetId: typeof legacy.activePresetId === 'string' ? legacy.activePresetId : null,
            customPresets,
          };
        }
      }
    }
    if (!raw) {
      return {
        theme: structuredClone(DEFAULT_THEME),
        activePresetId: BUILT_IN_PRESETS[0].id,
        customPresets: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedThemeState>;
    const normalized = normalizeThemeConfig(parsed.theme);
    const theme = normalized ?? structuredClone(DEFAULT_THEME);
    const customPresets = Array.isArray(parsed.customPresets)
      ? parsed.customPresets
          .map((p) => {
            if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return null;
            const norm = normalizeThemeConfig(p.theme);
            return norm ? { id: p.id, name: p.name, builtIn: false, theme: norm } : null;
          })
          .filter((p): p is ThemePreset => p !== null)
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
  setLayout: (patch: Partial<LayoutConfig>) => void;
  setSurface: (patch: Partial<SurfaceConfig>) => void;
  setCustomCss: (css: string) => void;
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
      commit({
        theme: { ...theme, colors: { ...theme.colors, [key]: value } },
        activePresetId: null,
        customPresets,
      });
    },

    setGlow: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, glow: { ...theme.glow, ...patch } },
        activePresetId: null,
        customPresets,
      });
    },

    setTypography: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, typography: { ...theme.typography, ...patch } },
        activePresetId: null,
        customPresets,
      });
    },

    setControls3D: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, controls3D: { ...theme.controls3D, ...patch } },
        activePresetId: null,
        customPresets,
      });
    },

    setLayout: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, layout: { ...theme.layout, ...patch } },
        activePresetId: null,
        customPresets,
      });
    },

    setSurface: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, surface: { ...theme.surface, ...patch } },
        activePresetId: null,
        customPresets,
      });
    },

    setCustomCss: (customCss) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, customCss },
        activePresetId: null,
        customPresets,
      });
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
