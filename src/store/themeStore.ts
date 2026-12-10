import { create } from 'zustand';
import { BUILT_IN_PRESETS, COMIC_CONVERTED_PRESET_IDS, DEFAULT_PRESET_ID, DEFAULT_THEME } from '../data/presets';
import { applyDesign } from '../lib/designSystem';
import { applyThemeToDocument, normalizeThemeConfig, parseThemeJson, sanitizeCustomCss } from '../lib/theme-css';
import type {
  AutoThemeConfig,
  ColorsConfig,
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

/**
 * Tasarım çağı. Kayıtlı durumda hiç yoksa aktif tema bir kez 'zine-gazete' hazır temasına geçirilir;
 * 'comic-1' ise eski kimlikli aktif hazır tema çizgi roman karşılığıyla bir kez yeniden uygulanır.
 */
export const CURRENT_DESIGN_ERA = 'comic-2';

export type AutoThemeSlot = 'day' | 'night';

/** Saat gündüz diliminde mi? Gece yarısını saran aralıkları destekler. */
export function isDayHour(hour: number, dayStart: number, nightStart: number): boolean {
  if (dayStart === nightStart) return true;
  if (dayStart < nightStart) return hour >= dayStart && hour < nightStart;
  return hour >= dayStart || hour < nightStart;
}

function clampHour(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(23, Math.max(0, Math.trunc(value)));
}

function sanitizeAutoTheme(raw: Partial<AutoThemeConfig> | null | undefined): AutoThemeConfig {
  const src = raw ?? {};
  return {
    enabled: Boolean(src.enabled),
    dayPresetId:
      typeof src.dayPresetId === 'string' && src.dayPresetId
        ? src.dayPresetId
        : DEFAULT_AUTO_THEME.dayPresetId,
    nightPresetId:
      typeof src.nightPresetId === 'string' && src.nightPresetId
        ? src.nightPresetId
        : DEFAULT_AUTO_THEME.nightPresetId,
    dayStartHour: clampHour(src.dayStartHour, DEFAULT_AUTO_THEME.dayStartHour),
    nightStartHour: clampHour(src.nightStartHour, DEFAULT_AUTO_THEME.nightStartHour),
  };
}

const DEFAULT_AUTO_THEME: AutoThemeConfig = {
  enabled: false,
  dayPresetId: 'zine-gazete',
  nightPresetId: 'zine-gece',
  dayStartHour: 7,
  nightStartHour: 19,
};

interface PersistedThemeState {
  theme: ThemeConfig;
  activePresetId: string | null;
  /** Tema bir hazır temadan sonra elle değiştirildiyse o hazır temanın kimliği; yoksa null. */
  basePresetId: string | null;
  customPresets: ThemePreset[];
  autoTheme: AutoThemeConfig;
  favoritePresetIds: string[];
  recentPresetIds: string[];
  preserveLayoutOnPreset: boolean;
  /** Otomatik temanın en son uygulandığı dilim; null = bir sonraki tikte uygula. */
  lastAutoSlot: AutoThemeSlot | null;
  /** Tek seferlik tasarım geçişi işareti (bkz. CURRENT_DESIGN_ERA). */
  designEra: string;
}

function applyBuiltInTheme(
  state: PersistedThemeState,
  presetId: string
): { state: PersistedThemeState; previousTheme: ThemeConfig } {
  const preset = BUILT_IN_PRESETS.find((p) => p.id === presetId);
  const next = structuredClone(preset?.theme ?? DEFAULT_THEME);
  if (state.preserveLayoutOnPreset) {
    next.layout = { ...next.layout, ...pickPreservedLayout(state.theme.layout) };
  }
  return {
    state: { ...state, theme: next, activePresetId: preset ? preset.id : DEFAULT_PRESET_ID, basePresetId: null, designEra: CURRENT_DESIGN_ERA },
    previousTheme: state.theme,
  };
}

/**
 * Tasarım çağı geçişleri (tek seferlik):
 * - çağ yok: varsayılan zine temasına geçer (özel temalar korunur);
 * - 'comic-1': aktif hazır tema eski kimlikliyse çizgi roman karşılığıyla yeniden uygulanır;
 *   elle özelleştirilmiş (aktif hazır tema yok) ya da özel tema kullanan kullanıcıya dokunulmaz.
 * Her durumda bilinmeyen aktif kimlik varsayılan zine temasına düşer.
 */
function migrateToComicEra(state: PersistedThemeState): {
  state: PersistedThemeState;
  previousTheme: ThemeConfig | null;
  changed: boolean;
} {
  const knownBuiltIn = new Set(BUILT_IN_PRESETS.map((p) => p.id));
  const knownCustom = new Set(state.customPresets.map((p) => p.id));
  const active = state.activePresetId;
  const unknownActive = Boolean(active) && !knownBuiltIn.has(active as string) && !knownCustom.has(active as string);

  let result: { state: PersistedThemeState; previousTheme: ThemeConfig | null } = { state, previousTheme: null };
  if (state.designEra === '') {
    result = applyBuiltInTheme(state, DEFAULT_PRESET_ID);
  } else if (state.designEra !== CURRENT_DESIGN_ERA) {
    if (active && COMIC_CONVERTED_PRESET_IDS.includes(active)) {
      result = applyBuiltInTheme(state, active);
    } else if (unknownActive) {
      result = applyBuiltInTheme(state, DEFAULT_PRESET_ID);
    } else {
      result = { state: { ...state, designEra: CURRENT_DESIGN_ERA }, previousTheme: null };
    }
  } else if (unknownActive) {
    // Güncel çağda bile bilinmeyen kimlik: geçerli varsayılana düş.
    result = applyBuiltInTheme(state, DEFAULT_PRESET_ID);
  }

  // Ölü kimlik temizliği: favoriler, son kullanılanlar ve otomatik tema.
  const valid = (id: string) => knownBuiltIn.has(id) || knownCustom.has(id);
  const cleaned: PersistedThemeState = {
    ...result.state,
    basePresetId:
      result.state.basePresetId && valid(result.state.basePresetId) && result.state.activePresetId === null
        ? result.state.basePresetId
        : null,
    favoritePresetIds: result.state.favoritePresetIds.filter(valid),
    recentPresetIds: result.state.recentPresetIds.filter(valid),
    autoTheme: {
      ...result.state.autoTheme,
      dayPresetId: valid(result.state.autoTheme.dayPresetId) ? result.state.autoTheme.dayPresetId : DEFAULT_AUTO_THEME.dayPresetId,
      nightPresetId: valid(result.state.autoTheme.nightPresetId) ? result.state.autoTheme.nightPresetId : DEFAULT_AUTO_THEME.nightPresetId,
    },
  };
  const changed =
    result.state !== state ||
    cleaned.favoritePresetIds.length !== state.favoritePresetIds.length ||
    cleaned.recentPresetIds.length !== state.recentPresetIds.length ||
    cleaned.basePresetId !== state.basePresetId ||
    cleaned.autoTheme.dayPresetId !== state.autoTheme.dayPresetId ||
    cleaned.autoTheme.nightPresetId !== state.autoTheme.nightPresetId;
  return { state: cleaned, previousTheme: result.previousTheme, changed };
}

function pickPreservedLayout(l: LayoutConfig): Partial<LayoutConfig> {
  return {
    listDockPosition: l.listDockPosition,
    sidebarPosition: l.sidebarPosition,
    sidebarWidth: l.sidebarWidth,
    floatingDock: l.floatingDock,
    showTopBar: l.showTopBar,
    showRowIndex: l.showRowIndex,
    showArtist: l.showArtist,
    showDuration: l.showDuration,
    showFilterBar: l.showFilterBar,
    showShortcutGuide: l.showShortcutGuide,
    zenScale: l.zenScale,
  };
}

function freshState(): PersistedThemeState {
  return {
    theme: structuredClone(DEFAULT_THEME),
    activePresetId: DEFAULT_PRESET_ID,
    basePresetId: null,
    customPresets: [],
    autoTheme: { ...DEFAULT_AUTO_THEME },
    favoritePresetIds: [],
    recentPresetIds: [],
    preserveLayoutOnPreset: true,
    lastAutoSlot: null,
    designEra: CURRENT_DESIGN_ERA,
  };
}

function readPersisted(rawOverride?: string): PersistedThemeState {
  try {
    const raw =
      rawOverride ??
      (typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null);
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
            basePresetId: null,
            customPresets,
            autoTheme: { ...DEFAULT_AUTO_THEME },
            favoritePresetIds: [],
            recentPresetIds: [],
            preserveLayoutOnPreset: true,
            lastAutoSlot: null,
            designEra: '',
          };
        }
      }
    }
    if (!raw) return freshState();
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
      ? sanitizeAutoTheme(parsed.autoTheme)
      : { ...DEFAULT_AUTO_THEME };
    const lastAutoSlot: AutoThemeSlot | null =
      parsed.lastAutoSlot === 'day' || parsed.lastAutoSlot === 'night' ? parsed.lastAutoSlot : null;
    return {
      theme,
      activePresetId: typeof parsed.activePresetId === 'string' ? parsed.activePresetId : null,
      basePresetId: typeof parsed.basePresetId === 'string' ? parsed.basePresetId : null,
      customPresets,
      autoTheme,
      favoritePresetIds,
      recentPresetIds,
      preserveLayoutOnPreset,
      lastAutoSlot,
      designEra: typeof parsed.designEra === 'string' ? parsed.designEra : '',
    };
  } catch {
    return freshState();
  }
}

function loadPersistedWithMigration(rawOverride?: string): {
  state: PersistedThemeState;
  previousTheme: ThemeConfig | null;
  changed: boolean;
} {
  return migrateToComicEra(readPersisted(rawOverride));
}

function loadPersisted(rawOverride?: string): PersistedThemeState {
  return loadPersistedWithMigration(rawOverride).state;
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
  basePresetId: string | null;
  customPresets: ThemePreset[];
  autoTheme: AutoThemeConfig;
  favoritePresetIds: string[];
  recentPresetIds: string[];
  preserveLayoutOnPreset: boolean;
  lastAutoSlot: AutoThemeSlot | null;
  designEra: string;
  pastThemes: ThemeConfig[];
  futureThemes: ThemeConfig[];
  setDesign: (patch: Partial<DesignConfig>) => void;
  setColor: <K extends keyof ColorsConfig>(key: K, value: ColorsConfig[K]) => void;
  setGlow: (patch: Partial<GlowConfig>) => void;
  setTypography: (patch: Partial<TypographyConfig>) => void;
  setLayout: (patch: Partial<LayoutConfig>) => void;
  setSurface: (patch: Partial<SurfaceConfig>) => void;
  setCustomCss: (css: string) => void;
  setAutoTheme: (patch: Partial<AutoThemeConfig>) => void;
  applyAutoThemeForHour: (hour: number) => void;
  applyPreset: (presetId: string) => void;
  /** Elle değiştirilmiş temayı türediği hazır temanın birebir kendisine döndürür. */
  revertToBasePreset: () => void;
  toggleFavoritePreset: (presetId: string) => void;
  setPreserveLayoutOnPreset: (preserve: boolean) => void;
  undoTheme: () => void;
  redoTheme: () => void;
  resetThemeSection: (section: 'colors' | 'glow' | 'typography' | 'layout' | 'surface') => void;
  saveCustomPreset: (name: string) => ThemePreset;
  deleteCustomPreset: (presetId: string) => void;
  importThemeJson: (raw: string) => { ok: boolean; error?: string; warning?: string };
  exportThemeJson: () => string;
  resetTheme: () => void;
}

const { state: initial, previousTheme: migratedFromTheme, changed: migrationChanged } = loadPersistedWithMigration();
applyThemeToDocument(initial.theme);
// Geçiş yapıldıysa yeni durumu kalıcılaştır (eski tema geri alma geçmişine girer).
if (migrationChanged) persistState(initial);

export const useThemeStore = create<ThemeStoreState>((set, get) => {
  let lastHistoryPushAt = 0;

  const commit = (
    partial: Partial<PersistedThemeState> & {
      pastThemes?: ThemeConfig[];
      futureThemes?: ThemeConfig[];
    },
    recordHistory: boolean | 'force' = false
  ) => {
    const cur = get();
    let nextPast = partial.pastThemes ?? cur.pastThemes;
    let nextFuture = partial.futureThemes ?? cur.futureThemes;

    const unchangedForce =
      recordHistory === 'force' &&
      !!partial.theme &&
      JSON.stringify(partial.theme) === JSON.stringify(cur.theme);

    if (recordHistory && partial.theme && !unchangedForce) {
      const now = Date.now();
      if (recordHistory === 'force') {
        nextPast = [...cur.pastThemes, structuredClone(cur.theme)].slice(-25);
        lastHistoryPushAt = 0; // sonraki ayar değişikliği kendi kaydını açabilsin
      } else {
        if (now - lastHistoryPushAt > 350 || nextPast.length === 0) {
          nextPast = [...cur.pastThemes, structuredClone(cur.theme)].slice(-25);
        }
        lastHistoryPushAt = now;
      }
      nextFuture = [];
    }

    // Hazır tema elle bozulunca (activePresetId -> null) türediği hazır temayı hatırla.
    const nextActive = partial.activePresetId !== undefined ? partial.activePresetId : cur.activePresetId;
    let nextBase: string | null;
    if (partial.basePresetId !== undefined) nextBase = partial.basePresetId;
    else if (nextActive !== null) nextBase = null;
    else nextBase = cur.basePresetId ?? cur.activePresetId;

    const nextPersisted: PersistedThemeState = {
      theme: partial.theme ?? cur.theme,
      activePresetId:
        partial.activePresetId !== undefined ? partial.activePresetId : cur.activePresetId,
      basePresetId: nextBase,
      customPresets: partial.customPresets ?? cur.customPresets,
      autoTheme: partial.autoTheme ?? cur.autoTheme,
      favoritePresetIds: partial.favoritePresetIds ?? cur.favoritePresetIds,
      recentPresetIds: partial.recentPresetIds ?? cur.recentPresetIds,
      preserveLayoutOnPreset:
        partial.preserveLayoutOnPreset !== undefined
          ? partial.preserveLayoutOnPreset
          : cur.preserveLayoutOnPreset,
      lastAutoSlot: partial.lastAutoSlot !== undefined ? partial.lastAutoSlot : cur.lastAutoSlot,
      designEra: partial.designEra ?? cur.designEra,
    };
    applyThemeToDocument(nextPersisted.theme);
    persistState(nextPersisted);
    set({
      ...nextPersisted,
      pastThemes: nextPast,
      futureThemes: nextFuture,
    });
  };

  const applyPresetInternal = (presetId: string, recordHistory: boolean) => {
    const { customPresets, theme: curTheme, preserveLayoutOnPreset, recentPresetIds } = get();
    const preset = [...BUILT_IN_PRESETS, ...customPresets].find((p) => p.id === presetId);
    if (!preset) return;
    const nextTheme = structuredClone(preset.theme);
    if (preserveLayoutOnPreset) {
      nextTheme.layout = { ...nextTheme.layout, ...pickPreservedLayout(curTheme.layout) };
    }
    const nextRecents = [preset.id, ...recentPresetIds.filter((id) => id !== preset.id)].slice(0, 6);
    commit(
      {
        theme: nextTheme,
        activePresetId: preset.id,
        customPresets,
        recentPresetIds: nextRecents,
      },
      recordHistory ? 'force' : false
    );
  };

  return {
    ...initial,
    pastThemes: migratedFromTheme ? [migratedFromTheme] : [],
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
      const prevAuto = get().autoTheme;
      const nextAuto = sanitizeAutoTheme({ ...prevAuto, ...patch });
      const changed = (Object.keys(nextAuto) as (keyof AutoThemeConfig)[]).some(
        (k) => nextAuto[k] !== prevAuto[k]
      );
      if (!nextAuto.enabled) {
        commit({ autoTheme: nextAuto, ...(changed ? { lastAutoSlot: null } : {}) });
        return;
      }
      if (!changed) {
        commit({ autoTheme: nextAuto });
        get().applyAutoThemeForHour(new Date().getHours());
        return;
      }
      // Ayar değişti: preset'i yalnızca açılışta, dilim değiştiğinde ya da dilimin preset'i değiştiğinde uygula;
      // aksi halde kullanıcının o dilimdeki elle ayarlarını ezme.
      const hour = new Date().getHours();
      const slot: AutoThemeSlot = isDayHour(hour, nextAuto.dayStartHour, nextAuto.nightStartHour)
        ? 'day'
        : 'night';
      const prevSlot: AutoThemeSlot = isDayHour(hour, prevAuto.dayStartHour, prevAuto.nightStartHour)
        ? 'day'
        : 'night';
      const targetId = slot === 'day' ? nextAuto.dayPresetId : nextAuto.nightPresetId;
      const prevTargetId = slot === 'day' ? prevAuto.dayPresetId : prevAuto.nightPresetId;
      // Zamanlayıcı henüz uygulamamışken sınır geçilmiş olabilir: kayıtlı dilim varsa onunla kıyasla.
      const lastSlot = get().lastAutoSlot;
      const slotChanged = lastSlot !== null ? lastSlot !== slot : prevSlot !== slot;
      const shouldApply = !prevAuto.enabled || slotChanged || targetId !== prevTargetId;
      // autoTheme + lastAutoSlot tek commit ile yazılır.
      commit({ autoTheme: nextAuto, lastAutoSlot: slot });
      if (shouldApply && targetId) applyPresetInternal(targetId, false);
    },

    applyAutoThemeForHour: (hour) => {
      const { autoTheme, lastAutoSlot } = get();
      if (!autoTheme.enabled) return;
      const slot = isDayHour(hour, autoTheme.dayStartHour, autoTheme.nightStartHour) ? 'day' : 'night';
      if (slot === lastAutoSlot) return;
      // Kayıt yok (eski kayıt / yükseltme / geri yükleme): mevcut temayı ezme, yalnızca dilimi kaydet.
      if (lastAutoSlot === null) {
        commit({ lastAutoSlot: slot });
        return;
      }
      // Dilim değişti: uygula.
      const targetId = slot === 'day' ? autoTheme.dayPresetId : autoTheme.nightPresetId;
      if (targetId) applyPresetInternal(targetId, false);
      commit({ lastAutoSlot: slot });
    },

    applyPreset: (presetId) => {
      applyPresetInternal(presetId, true);
    },

    revertToBasePreset: () => {
      const { basePresetId, customPresets } = get();
      if (!basePresetId) return;
      const preset = [...BUILT_IN_PRESETS, ...customPresets].find((p) => p.id === basePresetId);
      if (!preset) return;
      commit({ theme: structuredClone(preset.theme), activePresetId: preset.id, basePresetId: null, customPresets }, 'force');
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
        ...(activePresetId === presetId || get().basePresetId === presetId ? { basePresetId: null } : {}),
        customPresets: nextPresets,
      });
    },

    importThemeJson: (raw) => {
      const parsed = parseThemeJson(raw);
      if (!parsed) {
        return { ok: false, error: 'Geçersiz tema JSON formatı.' };
      }
      const { customPresets } = get();
      commit({ theme: parsed, activePresetId: null, basePresetId: null, customPresets }, 'force');
      let warning: string | undefined;
      try {
        const rawCss = (JSON.parse(raw) as { customCss?: unknown }).customCss;
        if (typeof rawCss === 'string' && sanitizeCustomCss(rawCss).removed.length > 0) {
          warning = 'Temadaki dış bağlantılar güvenlik için kaldırıldı';
        }
      } catch {
        /* parseThemeJson already validated */
      }
      return warning ? { ok: true, warning } : { ok: true };
    },

    exportThemeJson: () => JSON.stringify(get().theme, null, 2),

    resetTheme: () => {
      const { customPresets } = get();
      commit({
        theme: structuredClone(DEFAULT_THEME),
        activePresetId: DEFAULT_PRESET_ID,
        customPresets,
      }, 'force');
    },
  };
});

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  // Başka pencere temayı değiştirdiğinde yeniden yükle (tekrar yazmadan, geçmişe kayıt olmadan).
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY || e.newValue === null) return;
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(e.newValue);
    } catch {
      return;
    }
    if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) return;
    const next = loadPersisted(e.newValue);
    applyThemeToDocument(next.theme);
    useThemeStore.setState(next);
  });
}
