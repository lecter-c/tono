import { create } from 'zustand';
import { BUILT_IN_PRESETS, DEFAULT_PRESET_ID, DEFAULT_THEME } from '../data/presets';
import { applyDesign } from '../lib/designSystem';
import { applyThemeToDocument, normalizeThemeConfig, parseThemeJson } from '../lib/theme-css';
import type {
  AutoThemeConfig,
  ColorsConfig,
  Controls3DConfig,
  DesignConfig,
  GlowConfig,
  LayoutConfig,
  SurfaceConfig,
  ThemeConfig,
  ThemePreset,
  TypographyConfig,
} from '../types/theme';

const STORAGE_KEY = 'deck.theme.v2';
const LEGACY_STORAGE_KEY = 'deck.theme.v1';

const DEFAULT_AUTO_THEME: AutoThemeConfig = {
  enabled: false,
  dayPresetId: 'alabaster-clean',
  nightPresetId: 'hyprland-void',
  dayStartHour: 7,
  nightStartHour: 19,
};

interface PersistedThemeState {
  theme: ThemeConfig;
  activePresetId: string | null;
  customPresets: ThemePreset[];
  autoTheme: AutoThemeConfig;
  favoritePresetIds: string[];
  recentPresetIds: string[];
  preserveLayoutOnPreset: boolean;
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
            autoTheme: { ...DEFAULT_AUTO_THEME },
            favoritePresetIds: [],
            recentPresetIds: [],
            preserveLayoutOnPreset: true,
          };
        }
      }
    }
    if (!raw) {
      return {
        theme: structuredClone(DEFAULT_THEME),
        activePresetId: DEFAULT_PRESET_ID,
        customPresets: [],
        autoTheme: { ...DEFAULT_AUTO_THEME },
        favoritePresetIds: [],
        recentPresetIds: [],
        preserveLayoutOnPreset: true,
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
    const favoritePresetIds = Array.isArray(parsed.favoritePresetIds)
      ? parsed.favoritePresetIds.filter((id): id is string => typeof id === 'string')
      : [];
    const recentPresetIds = Array.isArray(parsed.recentPresetIds)
      ? parsed.recentPresetIds.filter((id): id is string => typeof id === 'string').slice(0, 6)
      : [];
    const preserveLayoutOnPreset =
      typeof parsed.preserveLayoutOnPreset === 'boolean' ? parsed.preserveLayoutOnPreset : true;
    const autoTheme: AutoThemeConfig = parsed.autoTheme
      ? {
          enabled: Boolean(parsed.autoTheme.enabled),
          dayPresetId: parsed.autoTheme.dayPresetId || DEFAULT_AUTO_THEME.dayPresetId,
          nightPresetId: parsed.autoTheme.nightPresetId || DEFAULT_AUTO_THEME.nightPresetId,
          dayStartHour:
            typeof parsed.autoTheme.dayStartHour === 'number'
              ? parsed.autoTheme.dayStartHour
              : DEFAULT_AUTO_THEME.dayStartHour,
          nightStartHour:
            typeof parsed.autoTheme.nightStartHour === 'number'
              ? parsed.autoTheme.nightStartHour
              : DEFAULT_AUTO_THEME.nightStartHour,
        }
      : { ...DEFAULT_AUTO_THEME };
    return {
      theme,
      activePresetId: typeof parsed.activePresetId === 'string' ? parsed.activePresetId : null,
      customPresets,
      autoTheme,
      favoritePresetIds,
      recentPresetIds,
      preserveLayoutOnPreset,
    };
  } catch {
    return {
      theme: structuredClone(DEFAULT_THEME),
      activePresetId: DEFAULT_PRESET_ID,
      customPresets: [],
      autoTheme: { ...DEFAULT_AUTO_THEME },
      favoritePresetIds: [],
      recentPresetIds: [],
      preserveLayoutOnPreset: true,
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
  autoTheme: AutoThemeConfig;
  favoritePresetIds: string[];
  recentPresetIds: string[];
  preserveLayoutOnPreset: boolean;
  pastThemes: ThemeConfig[];
  futureThemes: ThemeConfig[];
  setDesign: (patch: Partial<DesignConfig>) => void;
  setColor: <K extends keyof ColorsConfig>(key: K, value: ColorsConfig[K]) => void;
  setGlow: (patch: Partial<GlowConfig>) => void;
  setTypography: (patch: Partial<TypographyConfig>) => void;
  setControls3D: (patch: Partial<Controls3DConfig>) => void;
  setLayout: (patch: Partial<LayoutConfig>) => void;
  setSurface: (patch: Partial<SurfaceConfig>) => void;
  setCustomCss: (css: string) => void;
  setAutoTheme: (patch: Partial<AutoThemeConfig>) => void;
  applyAutoThemeForHour: (hour: number) => void;
  applyPreset: (presetId: string) => void;
  toggleFavoritePreset: (presetId: string) => void;
  setPreserveLayoutOnPreset: (preserve: boolean) => void;
  undoTheme: () => void;
  redoTheme: () => void;
  resetThemeSection: (section: 'colors' | 'glow' | 'typography' | 'controls3D' | 'layout' | 'surface') => void;
  saveCustomPreset: (name: string) => ThemePreset;
  deleteCustomPreset: (presetId: string) => void;
  importThemeJson: (raw: string) => { ok: boolean; error?: string };
  exportThemeJson: () => string;
  resetTheme: () => void;
}

const initial = loadPersisted();
applyThemeToDocument(initial.theme);

export const useThemeStore = create<ThemeStoreState>((set, get) => {
  let lastHistoryPushAt = 0;

  const commit = (
    partial: Partial<PersistedThemeState> & {
      pastThemes?: ThemeConfig[];
      futureThemes?: ThemeConfig[];
    },
    recordHistory = false
  ) => {
    const cur = get();
    let nextPast = partial.pastThemes ?? cur.pastThemes;
    let nextFuture = partial.futureThemes ?? cur.futureThemes;

    if (recordHistory && partial.theme) {
      const now = Date.now();
      if (now - lastHistoryPushAt > 350 || nextPast.length === 0) {
        nextPast = [...cur.pastThemes, structuredClone(cur.theme)].slice(-25);
      }
      lastHistoryPushAt = now;
      nextFuture = [];
    }

    const nextPersisted: PersistedThemeState = {
      theme: partial.theme ?? cur.theme,
      activePresetId:
        partial.activePresetId !== undefined ? partial.activePresetId : cur.activePresetId,
      customPresets: partial.customPresets ?? cur.customPresets,
      autoTheme: partial.autoTheme ?? cur.autoTheme,
      favoritePresetIds: partial.favoritePresetIds ?? cur.favoritePresetIds,
      recentPresetIds: partial.recentPresetIds ?? cur.recentPresetIds,
      preserveLayoutOnPreset:
        partial.preserveLayoutOnPreset !== undefined
          ? partial.preserveLayoutOnPreset
          : cur.preserveLayoutOnPreset,
    };
    applyThemeToDocument(nextPersisted.theme);
    persistState(nextPersisted);
    set({
      ...nextPersisted,
      pastThemes: nextPast,
      futureThemes: nextFuture,
    });
  };

  return {
    ...initial,
    pastThemes: [],
    futureThemes: [],

    setDesign: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: applyDesign(theme, patch),
        activePresetId: null,
        customPresets,
      }, true);
    },

    setColor: (key, value) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, colors: { ...theme.colors, [key]: value } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setGlow: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, glow: { ...theme.glow, ...patch } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setTypography: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, typography: { ...theme.typography, ...patch } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setControls3D: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, controls3D: { ...theme.controls3D, ...patch } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setLayout: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, layout: { ...theme.layout, ...patch } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setSurface: (patch) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, surface: { ...theme.surface, ...patch } },
        activePresetId: null,
        customPresets,
      }, true);
    },

    setCustomCss: (customCss) => {
      const { theme, customPresets } = get();
      commit({
        theme: { ...theme, customCss },
        activePresetId: null,
        customPresets,
      });
    },

    setAutoTheme: (patch) => {
      const nextAuto = { ...get().autoTheme, ...patch };
      commit({ autoTheme: nextAuto });
      if (nextAuto.enabled) {
        get().applyAutoThemeForHour(new Date().getHours());
      }
    },

    applyAutoThemeForHour: (hour) => {
      const { autoTheme, activePresetId } = get();
      if (!autoTheme.enabled) return;
      const isDay = hour >= autoTheme.dayStartHour && hour < autoTheme.nightStartHour;
      const targetId = isDay ? autoTheme.dayPresetId : autoTheme.nightPresetId;
      if (targetId && targetId !== activePresetId) {
        get().applyPreset(targetId);
      }
    },

    applyPreset: (presetId) => {
      const { customPresets, theme: curTheme, preserveLayoutOnPreset, recentPresetIds } = get();
      const preset = [...BUILT_IN_PRESETS, ...customPresets].find((p) => p.id === presetId);
      if (!preset) return;
      const nextTheme = structuredClone(preset.theme);
      if (preserveLayoutOnPreset) {
        nextTheme.layout = {
          ...nextTheme.layout,
          listDockPosition: curTheme.layout.listDockPosition,
          sidebarPosition: curTheme.layout.sidebarPosition,
          sidebarWidth: curTheme.layout.sidebarWidth,
          floatingDock: curTheme.layout.floatingDock,
          showTopBar: curTheme.layout.showTopBar,
          showRowIndex: curTheme.layout.showRowIndex,
          showArtist: curTheme.layout.showArtist,
          showDuration: curTheme.layout.showDuration,
          showFilterBar: curTheme.layout.showFilterBar,
          showShortcutGuide: curTheme.layout.showShortcutGuide,
          zenScale: curTheme.layout.zenScale,
        };
      }
      const nextRecents = [preset.id, ...recentPresetIds.filter((id) => id !== preset.id)].slice(0, 6);
      commit({
        theme: nextTheme,
        activePresetId: preset.id,
        customPresets,
        recentPresetIds: nextRecents,
      });
    },

    toggleFavoritePreset: (presetId) => {
      const { favoritePresetIds } = get();
      const exists = favoritePresetIds.includes(presetId);
      const nextFavs = exists
        ? favoritePresetIds.filter((id) => id !== presetId)
        : [...favoritePresetIds, presetId];
      commit({ favoritePresetIds: nextFavs });
    },

    setPreserveLayoutOnPreset: (preserve) => {
      commit({ preserveLayoutOnPreset: Boolean(preserve) });
    },

    undoTheme: () => {
      const { pastThemes, futureThemes, theme } = get();
      if (pastThemes.length === 0) return;
      const prev = pastThemes[pastThemes.length - 1];
      commit({
        theme: structuredClone(prev),
        activePresetId: null,
        pastThemes: pastThemes.slice(0, -1),
        futureThemes: [structuredClone(theme), ...futureThemes].slice(0, 25),
      });
    },

    redoTheme: () => {
      const { pastThemes, futureThemes, theme } = get();
      if (futureThemes.length === 0) return;
      const next = futureThemes[0];
      commit({
        theme: structuredClone(next),
        activePresetId: null,
        pastThemes: [...pastThemes, structuredClone(theme)].slice(-25),
        futureThemes: futureThemes.slice(1),
      });
    },

    resetThemeSection: (section) => {
      const { theme, customPresets } = get();
      commit({
        theme: {
          ...theme,
          [section]: structuredClone(DEFAULT_THEME[section]),
        },
        activePresetId: null,
        customPresets,
      }, true);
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
        activePresetId: DEFAULT_PRESET_ID,
        customPresets,
      });
    },
  };
});
