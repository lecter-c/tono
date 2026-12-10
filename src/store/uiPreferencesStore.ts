import { create } from 'zustand';
import type { RenderQuality } from '../lib/renderQuality';
import { moveId } from '../lib/playlistOrder';

export const UI_PREFS_STORAGE_KEY = 'tono.ui.prefs.v1';

export type WorkspaceDensity = 'balanced' | 'wide';
export type PlaylistBarMode = 'showcase' | 'compact' | 'leftFlow' | 'rightFlow' | 'ring';
export const PLAYLIST_LAYOUT_OPTIONS: Array<{ value: PlaylistBarMode; label: string }> = [
  { value: 'showcase', label: 'Raf' },
  { value: 'compact', label: 'Küçük raf' },
  { value: 'leftFlow', label: 'Kenar · Sol' },
  { value: 'rightFlow', label: 'Kenar · Sağ' },
  { value: 'ring', label: 'Sahne' },
];
export type MotionPreference = 'system' | 'reduced' | 'full';
export type StudioMode = 'simple' | 'advanced';
export type PerformanceGuardReason = 'fps' | 'battery';
export type LocalSortBy = 'default' | 'name' | 'duration';
export type LibrarySortBy = 'default' | 'name' | 'artist' | 'duration';
export type SortDir = 'asc' | 'desc';
export type PlaylistGlyphId = 'none' | 'disc' | 'wave' | 'diamond' | 'spark';

export interface PlaylistBadge {
  glyph: PlaylistGlyphId;
  accent?: string;
}

export type PlaylistOrderSource = 'local' | 'spotify';
export type PlaylistOrderMap = Partial<Record<PlaylistOrderSource, string[]>>;

function sanitizeOrder(raw: unknown): PlaylistOrderMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: PlaylistOrderMap = {};
  for (const key of ['local', 'spotify'] as const) {
    const v = (raw as Record<string, unknown>)[key];
    if (Array.isArray(v)) out[key] = Array.from(new Set(v.filter((id): id is string => typeof id === 'string')));
  }
  return out;
}

// Record keyed by the type keeps this list in sync with PlaylistGlyphId at compile time.
const GLYPH_IDS: Record<PlaylistGlyphId, true> = {
  none: true,
  disc: true,
  wave: true,
  diamond: true,
  spark: true,
};
const ACCENT_RE = /^#[0-9a-f]{6}$/i;

function sanitizeBadge(raw: unknown): PlaylistBadge | null {
  if (!raw || typeof raw !== 'object') return null;
  const { glyph, accent } = raw as { glyph?: unknown; accent?: unknown };
  if (typeof glyph !== 'string' || !Object.prototype.hasOwnProperty.call(GLYPH_IDS, glyph)) return null;
  const out: PlaylistBadge = { glyph: glyph as PlaylistGlyphId };
  if (accent !== undefined) {
    if (typeof accent !== 'string' || !ACCENT_RE.test(accent)) return null;
    out.accent = accent;
  }
  return out;
}

function sanitizeBadges(raw: unknown): Record<string, PlaylistBadge> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, PlaylistBadge> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const badge = sanitizeBadge(value);
    if (badge) out[id] = badge;
  }
  return out;
}

export interface UiPreferencesData {
  renderQuality: RenderQuality;
  workspaceDensity: WorkspaceDensity;
  sideSplitRatio: number;
  /** Sahne/raf düzeninde parça listesinin üst-alt bölünmedeki payı. */
  stageSplitRatio: number;
  playlistBarMode: PlaylistBarMode;
  pinnedPlaylistIds: string[];
  playlistBadges: Record<string, PlaylistBadge>;
  playlistOrder: PlaylistOrderMap;
  pinnedQueuePanel: boolean;
  showRemainingTime: boolean;
  showLocalWaveform: boolean;
  motionPreference: MotionPreference;
  performanceGuardEnabled: boolean;
  studioMode: StudioMode;
  onboardingDismissed: boolean;
  trackNotifications: boolean;
  localRadio: boolean;
  localSortBy: LocalSortBy;
  librarySortBy: LibrarySortBy;
  librarySortDir: SortDir;
  /** Tuş sesi (eskiden tema `controls3D` içindeydi). */
  tactileSound: boolean;
  tactileVolume: number; // 0.05 .. 1
}

export const DEFAULT_STAGE_SPLIT = 0.44;

function defaultData(): UiPreferencesData {
  return {
    renderQuality: 'auto',
    workspaceDensity: 'balanced',
    sideSplitRatio: 0.62,
    stageSplitRatio: DEFAULT_STAGE_SPLIT,
    playlistBarMode: 'showcase',
    pinnedPlaylistIds: [],
    playlistBadges: {},
    playlistOrder: {},
    pinnedQueuePanel: false,
    showRemainingTime: false,
    showLocalWaveform: true,
    motionPreference: 'system',
    performanceGuardEnabled: true,
    studioMode: 'simple',
    onboardingDismissed: false,
    trackNotifications: false,
    localRadio: false,
    localSortBy: 'default',
    librarySortBy: 'default',
    librarySortDir: 'asc',
    tactileSound: true,
    tactileVolume: 0.35,
  };
}

function clampTactileVolume(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0.05, v)) : 0.35;
}

/**
 * Tek seferlik geçiş: 3B tuşlar kaldırılmadan önce `tactileSound`/`tactileVolume` tema içindeki
 * `controls3D` bölümünde saklanıyordu. Tercih kaydında bu alanlar yoksa eski tema kaydından kopyalanır.
 */
export function readLegacyTactile(rawTheme: string | null): { tactileSound?: boolean; tactileVolume?: number } {
  if (!rawTheme) return {};
  try {
    const parsed = JSON.parse(rawTheme) as { theme?: { controls3D?: Record<string, unknown> } } | null;
    const c = parsed?.theme?.controls3D;
    if (!c || typeof c !== 'object') return {};
    const out: { tactileSound?: boolean; tactileVolume?: number } = {};
    if (typeof c.tactileSound === 'boolean') out.tactileSound = c.tactileSound;
    if (typeof c.tactileVolume === 'number') out.tactileVolume = clampTactileVolume(c.tactileVolume);
    return out;
  } catch {
    return {};
  }
}

function legacyTactileFromStorage(): { tactileSound?: boolean; tactileVolume?: number } {
  try {
    if (typeof localStorage === 'undefined') return {};
    return readLegacyTactile(localStorage.getItem('deck.theme.v2'));
  } catch {
    return {};
  }
}

function clampSplit(v: number): number {
  if (!Number.isFinite(v)) return 0.62;
  return Math.min(0.74, Math.max(0.46, Math.round(v * 100) / 100));
}

function clampStageSplit(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_STAGE_SPLIT;
  return Math.min(0.8, Math.max(0.2, Math.round(v * 100) / 100));
}

// Keys other Tono stores write only after real use; any of them means this is not a first run.
const PRIOR_USE_STORAGE_KEYS = [
  'deck.theme.v2',
  'deck.theme.v1',
  'deck.spotify.tokens.v1',
  'deck.spotify.client_id',
  'tono.history.v1',
];

function hasPriorUse(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return PRIOR_USE_STORAGE_KEYS.some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

function loadPersisted(): UiPreferencesData {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(UI_PREFS_STORAGE_KEY) : null;
    if (!raw) {
      return hasPriorUse()
        ? { ...defaultData(), ...legacyTactileFromStorage(), studioMode: 'advanced', onboardingDismissed: true }
        : defaultData();
    }
    const parsed = JSON.parse(raw) as Partial<UiPreferencesData> | null;
    if (!parsed || typeof parsed !== 'object') return defaultData();
    const legacy =
      typeof parsed.tactileSound === 'boolean' && typeof parsed.tactileVolume === 'number'
        ? {}
        : legacyTactileFromStorage();
    return {
      workspaceDensity: parsed.workspaceDensity === 'wide' ? 'wide' : 'balanced',
      sideSplitRatio:
        typeof parsed.sideSplitRatio === 'number' ? clampSplit(parsed.sideSplitRatio) : 0.62,
      stageSplitRatio:
        typeof parsed.stageSplitRatio === 'number' ? clampStageSplit(parsed.stageSplitRatio) : DEFAULT_STAGE_SPLIT,
      renderQuality: parsed.renderQuality === 'sharp' || parsed.renderQuality === 'performance' ? parsed.renderQuality : 'auto',
      playlistBarMode: PLAYLIST_LAYOUT_OPTIONS.some((o) => o.value === parsed.playlistBarMode) ? parsed.playlistBarMode! : 'showcase',
      pinnedPlaylistIds: Array.isArray(parsed.pinnedPlaylistIds)
        ? parsed.pinnedPlaylistIds.filter((id): id is string => typeof id === 'string')
        : [],
      playlistBadges: sanitizeBadges(parsed.playlistBadges),
      playlistOrder: sanitizeOrder(parsed.playlistOrder),
      pinnedQueuePanel: Boolean(parsed.pinnedQueuePanel),
      showRemainingTime: Boolean(parsed.showRemainingTime),
      showLocalWaveform:
        typeof parsed.showLocalWaveform === 'boolean' ? parsed.showLocalWaveform : true,
      motionPreference:
        parsed.motionPreference === 'reduced' || parsed.motionPreference === 'full'
          ? parsed.motionPreference
          : 'system',
      performanceGuardEnabled:
        typeof parsed.performanceGuardEnabled === 'boolean' ? parsed.performanceGuardEnabled : true,
      // Existing users (saved record without these fields) keep the full studio and skip onboarding.
      studioMode:
        parsed.studioMode === 'simple' || parsed.studioMode === 'advanced'
          ? parsed.studioMode
          : 'advanced',
      onboardingDismissed:
        typeof parsed.onboardingDismissed === 'boolean' ? parsed.onboardingDismissed : true,
      trackNotifications: parsed.trackNotifications === true,
      localRadio: parsed.localRadio === true,
      localSortBy:
        parsed.localSortBy === 'name' || parsed.localSortBy === 'duration' ? parsed.localSortBy : 'default',
      librarySortBy:
        parsed.librarySortBy === 'name' ||
        parsed.librarySortBy === 'artist' ||
        parsed.librarySortBy === 'duration'
          ? parsed.librarySortBy
          : 'default',
      librarySortDir: parsed.librarySortDir === 'desc' ? 'desc' : 'asc',
      tactileSound:
        typeof parsed.tactileSound === 'boolean'
          ? parsed.tactileSound
          : (legacy.tactileSound ?? true),
      tactileVolume:
        typeof parsed.tactileVolume === 'number'
          ? clampTactileVolume(parsed.tactileVolume)
          : clampTactileVolume(legacy.tactileVolume),
    };
  } catch {
    return defaultData();
  }
}

function persist(data: UiPreferencesData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface UiPreferencesStore extends UiPreferencesData {
  setRenderQuality: (quality: RenderQuality) => void;
  setWorkspaceDensity: (density: WorkspaceDensity) => void;
  setSideSplitRatio: (ratio: number, save?: boolean) => void;
  setStageSplitRatio: (ratio: number, save?: boolean) => void;
  setPlaylistBarMode: (mode: PlaylistBarMode) => void;
  togglePinPlaylist: (playlistId: string) => void;
  setPlaylistBadge: (playlistId: string, badge: PlaylistBadge) => void;
  /** `currentIds`: şu an görünen tam sıra; verilmezse kayıtlı sıra temel alınır. */
  movePlaylist: (source: PlaylistOrderSource, id: string, toIndex: number, currentIds?: string[]) => void;
  resetPlaylistOrder: (source: PlaylistOrderSource) => void;
  setPinnedQueuePanel: (pinned: boolean) => void;
  toggleShowRemainingTime: () => void;
  setShowLocalWaveform: (show: boolean) => void;
  setStudioMode: (mode: StudioMode) => void;
  dismissOnboarding: () => void;
  setMotionPreference: (pref: MotionPreference) => void;
  setPerformanceGuardEnabled: (enabled: boolean) => void;
  setTrackNotifications: (enabled: boolean) => void;
  setLocalRadio: (enabled: boolean) => void;
  setTactileSound: (enabled: boolean) => void;
  setTactileVolume: (volume: number) => void;
  setLocalSortBy: (sortBy: LocalSortBy) => void;
  setLibrarySort: (sortBy: LibrarySortBy, dir?: SortDir) => void;
  activatePerformanceGuard: (reason: PerformanceGuardReason) => void;
  clearPerformanceGuard: () => void;
  resetUiPreferences: () => void;
}

/** Session-only state; never written to localStorage. */
export interface PerformanceGuardSession {
  performanceGuardActive: boolean;
  performanceGuardReason: PerformanceGuardReason | null;
  performanceGuardDismissed: boolean;
}

export type UiPreferencesState = UiPreferencesStore & PerformanceGuardSession;

const initial = loadPersisted();

export const useUiPreferencesStore = create<UiPreferencesState>((set, get) => {
  const commit = (patch: Partial<UiPreferencesData>, save = true) => {
    const cur = get();
    const next: UiPreferencesData = {
      renderQuality: patch.renderQuality ?? cur.renderQuality,
      workspaceDensity: patch.workspaceDensity ?? cur.workspaceDensity,
      sideSplitRatio: patch.sideSplitRatio ?? cur.sideSplitRatio,
      stageSplitRatio: patch.stageSplitRatio ?? cur.stageSplitRatio,
      playlistBarMode: patch.playlistBarMode ?? cur.playlistBarMode,
      pinnedPlaylistIds: patch.pinnedPlaylistIds ?? cur.pinnedPlaylistIds,
      playlistBadges: patch.playlistBadges ?? cur.playlistBadges,
      playlistOrder: patch.playlistOrder ?? cur.playlistOrder,
      pinnedQueuePanel:
        patch.pinnedQueuePanel !== undefined ? patch.pinnedQueuePanel : cur.pinnedQueuePanel,
      showRemainingTime:
        patch.showRemainingTime !== undefined ? patch.showRemainingTime : cur.showRemainingTime,
      showLocalWaveform:
        patch.showLocalWaveform !== undefined ? patch.showLocalWaveform : cur.showLocalWaveform,
      motionPreference: patch.motionPreference ?? cur.motionPreference,
      performanceGuardEnabled:
        patch.performanceGuardEnabled !== undefined
          ? patch.performanceGuardEnabled
          : cur.performanceGuardEnabled,
      studioMode: patch.studioMode ?? cur.studioMode,
      onboardingDismissed:
        patch.onboardingDismissed !== undefined ? patch.onboardingDismissed : cur.onboardingDismissed,
      trackNotifications:
        patch.trackNotifications !== undefined ? patch.trackNotifications : cur.trackNotifications,
      localRadio: patch.localRadio !== undefined ? patch.localRadio : cur.localRadio,
      localSortBy: patch.localSortBy ?? cur.localSortBy,
      librarySortBy: patch.librarySortBy ?? cur.librarySortBy,
      librarySortDir: patch.librarySortDir ?? cur.librarySortDir,
      tactileSound: patch.tactileSound !== undefined ? patch.tactileSound : cur.tactileSound,
      tactileVolume: patch.tactileVolume !== undefined ? clampTactileVolume(patch.tactileVolume) : cur.tactileVolume,
    };
    set(next);
    if (save) persist(next);
  };

  return {
    ...initial,
    performanceGuardActive: false,
    performanceGuardReason: null,
    performanceGuardDismissed: false,
    setRenderQuality: (renderQuality) => commit({ renderQuality }),
    setWorkspaceDensity: (workspaceDensity) => commit({ workspaceDensity }),
    setSideSplitRatio: (ratio, save = true) => commit({ sideSplitRatio: clampSplit(ratio) }, save),
    setStageSplitRatio: (ratio, save = true) => commit({ stageSplitRatio: clampStageSplit(ratio) }, save),
    setPlaylistBarMode: (playlistBarMode) => commit({ playlistBarMode }),
    togglePinPlaylist: (playlistId) => {
      const cur = get().pinnedPlaylistIds;
      const exists = cur.includes(playlistId);
      commit({
        pinnedPlaylistIds: exists ? cur.filter((id) => id !== playlistId) : [playlistId, ...cur],
      });
    },
    setPlaylistBadge: (playlistId, badge) => {
      const clean = sanitizeBadge(badge);
      if (!clean) return;
      commit({
        playlistBadges: {
          ...get().playlistBadges,
          [playlistId]: clean,
        },
      });
    },
    movePlaylist: (source, id, toIndex, currentIds) => {
      const cur = get().playlistOrder;
      const base = currentIds ?? cur[source] ?? [];
      const withId = base.includes(id) ? base : [...base, id];
      commit({ playlistOrder: { ...cur, [source]: moveId(withId, id, toIndex) } });
    },
    resetPlaylistOrder: (source) => {
      const next = { ...get().playlistOrder };
      delete next[source];
      commit({ playlistOrder: next });
    },
    setPinnedQueuePanel: (pinnedQueuePanel) => commit({ pinnedQueuePanel }),
    toggleShowRemainingTime: () => commit({ showRemainingTime: !get().showRemainingTime }),
    setShowLocalWaveform: (showLocalWaveform) => commit({ showLocalWaveform }),
    setStudioMode: (studioMode) => commit({ studioMode }),
    dismissOnboarding: () => commit({ onboardingDismissed: true }),
    setMotionPreference: (motionPreference) => commit({ motionPreference }),
    setPerformanceGuardEnabled: (performanceGuardEnabled) => commit({ performanceGuardEnabled }),
    setTrackNotifications: (trackNotifications) => commit({ trackNotifications }),
    setLocalRadio: (localRadio) => commit({ localRadio }),
    setTactileSound: (tactileSound) => commit({ tactileSound }),
    setTactileVolume: (tactileVolume) => commit({ tactileVolume }),
    setLocalSortBy: (localSortBy) => commit({ localSortBy }),
    setLibrarySort: (librarySortBy, librarySortDir) =>
      commit(librarySortDir ? { librarySortBy, librarySortDir } : { librarySortBy }),
    activatePerformanceGuard: (reason) =>
      set({ performanceGuardActive: true, performanceGuardReason: reason }),
    clearPerformanceGuard: () =>
      set({
        performanceGuardActive: false,
        performanceGuardReason: null,
        performanceGuardDismissed: true,
      }),
    resetUiPreferences: () => {
      const fresh = defaultData();
      set(fresh);
      persist(fresh);
    },
  };
});

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  // Başka pencere tercihleri değiştirdiğinde yeniden yükle (tekrar yazmadan);
  // böylece bu pencerenin eski durumu diğerinin değişikliğini ezmez.
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== UI_PREFS_STORAGE_KEY || e.newValue === null) return;
    useUiPreferencesStore.setState(loadPersisted());
  });
}
