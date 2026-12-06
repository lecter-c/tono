import { create } from 'zustand';

export const UI_PREFS_STORAGE_KEY = 'tono.ui.prefs.v1';

export type WorkspaceDensity = 'balanced' | 'wide';
export type PlaylistBarMode = 'showcase' | 'compact';
export type PlaylistGlyphId = 'none' | 'disc' | 'wave' | 'diamond' | 'spark';

export interface PlaylistBadge {
  glyph: PlaylistGlyphId;
  accent?: string;
}

export interface UiPreferencesData {
  workspaceDensity: WorkspaceDensity;
  sideSplitRatio: number;
  playlistBarMode: PlaylistBarMode;
  pinnedPlaylistIds: string[];
  playlistBadges: Record<string, PlaylistBadge>;
  pinnedQueuePanel: boolean;
  showRemainingTime: boolean;
  showLocalWaveform: boolean;
}

function defaultData(): UiPreferencesData {
  return {
    workspaceDensity: 'balanced',
    sideSplitRatio: 0.62,
    playlistBarMode: 'showcase',
    pinnedPlaylistIds: [],
    playlistBadges: {},
    pinnedQueuePanel: false,
    showRemainingTime: false,
    showLocalWaveform: true,
  };
}

function clampSplit(v: number): number {
  if (!Number.isFinite(v)) return 0.62;
  return Math.min(0.74, Math.max(0.46, Math.round(v * 100) / 100));
}

function loadPersisted(): UiPreferencesData {
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(UI_PREFS_STORAGE_KEY) : null;
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw) as Partial<UiPreferencesData> | null;
    if (!parsed || typeof parsed !== 'object') return defaultData();
    return {
      workspaceDensity: parsed.workspaceDensity === 'wide' ? 'wide' : 'balanced',
      sideSplitRatio:
        typeof parsed.sideSplitRatio === 'number' ? clampSplit(parsed.sideSplitRatio) : 0.62,
      playlistBarMode: parsed.playlistBarMode === 'compact' ? 'compact' : 'showcase',
      pinnedPlaylistIds: Array.isArray(parsed.pinnedPlaylistIds)
        ? parsed.pinnedPlaylistIds.filter((id): id is string => typeof id === 'string')
        : [],
      playlistBadges:
        parsed.playlistBadges && typeof parsed.playlistBadges === 'object'
          ? (parsed.playlistBadges as Record<string, PlaylistBadge>)
          : {},
      pinnedQueuePanel: Boolean(parsed.pinnedQueuePanel),
      showRemainingTime: Boolean(parsed.showRemainingTime),
      showLocalWaveform:
        typeof parsed.showLocalWaveform === 'boolean' ? parsed.showLocalWaveform : true,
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
  setWorkspaceDensity: (density: WorkspaceDensity) => void;
  setSideSplitRatio: (ratio: number, save?: boolean) => void;
  setPlaylistBarMode: (mode: PlaylistBarMode) => void;
  togglePinPlaylist: (playlistId: string) => void;
  setPlaylistBadge: (playlistId: string, badge: PlaylistBadge) => void;
  setPinnedQueuePanel: (pinned: boolean) => void;
  toggleShowRemainingTime: () => void;
  setShowLocalWaveform: (show: boolean) => void;
  resetUiPreferences: () => void;
}

const initial = loadPersisted();

export const useUiPreferencesStore = create<UiPreferencesStore>((set, get) => {
  const commit = (patch: Partial<UiPreferencesData>, save = true) => {
    const cur = get();
    const next: UiPreferencesData = {
      workspaceDensity: patch.workspaceDensity ?? cur.workspaceDensity,
      sideSplitRatio: patch.sideSplitRatio ?? cur.sideSplitRatio,
      playlistBarMode: patch.playlistBarMode ?? cur.playlistBarMode,
      pinnedPlaylistIds: patch.pinnedPlaylistIds ?? cur.pinnedPlaylistIds,
      playlistBadges: patch.playlistBadges ?? cur.playlistBadges,
      pinnedQueuePanel:
        patch.pinnedQueuePanel !== undefined ? patch.pinnedQueuePanel : cur.pinnedQueuePanel,
      showRemainingTime:
        patch.showRemainingTime !== undefined ? patch.showRemainingTime : cur.showRemainingTime,
      showLocalWaveform:
        patch.showLocalWaveform !== undefined ? patch.showLocalWaveform : cur.showLocalWaveform,
    };
    set(next);
    if (save) persist(next);
  };

  return {
    ...initial,
    setWorkspaceDensity: (workspaceDensity) => commit({ workspaceDensity }),
    setSideSplitRatio: (ratio, save = true) => commit({ sideSplitRatio: clampSplit(ratio) }, save),
    setPlaylistBarMode: (playlistBarMode) => commit({ playlistBarMode }),
    togglePinPlaylist: (playlistId) => {
      const cur = get().pinnedPlaylistIds;
      const exists = cur.includes(playlistId);
      commit({
        pinnedPlaylistIds: exists ? cur.filter((id) => id !== playlistId) : [playlistId, ...cur],
      });
    },
    setPlaylistBadge: (playlistId, badge) => {
      commit({
        playlistBadges: {
          ...get().playlistBadges,
          [playlistId]: badge,
        },
      });
    },
    setPinnedQueuePanel: (pinnedQueuePanel) => commit({ pinnedQueuePanel }),
    toggleShowRemainingTime: () => commit({ showRemainingTime: !get().showRemainingTime }),
    setShowLocalWaveform: (showLocalWaveform) => commit({ showLocalWaveform }),
    resetUiPreferences: () => {
      const fresh = defaultData();
      set(fresh);
      persist(fresh);
    },
  };
});
