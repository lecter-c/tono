import { useThemeStore } from '../store/themeStore';
import {
  useUiPreferencesStore,
  type PlaylistBarMode,
  type WorkspaceDensity,
} from '../store/uiPreferencesStore';
import type { LayoutConfig } from '../types/theme';

export type LayoutPresetId = 'classic' | 'library' | 'focus' | 'stage' | 'minimal';

export interface LayoutPreset {
  id: LayoutPresetId;
  label: string;
  description: string;
  layout: Partial<LayoutConfig>;
  ui: { workspaceDensity?: WorkspaceDensity; playlistBarMode?: PlaylistBarMode };
}

export const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    id: 'classic',
    label: 'Klasik',
    description: 'Solda kenar çubuğu, üstte vitrin ve liste, sabit alt dock.',
    layout: { sidebarPosition: 'left', listDockPosition: 'top', showTopBar: true, floatingDock: false },
    ui: { workspaceDensity: 'balanced', playlistBarMode: 'showcase' },
  },
  {
    id: 'library',
    label: 'Kütüphane',
    description: 'MusicBee gibi: yanda liste, yanında oynatıcı; geniş çalışma alanı.',
    layout: { sidebarPosition: 'left', listDockPosition: 'left' },
    ui: { workspaceDensity: 'wide', playlistBarMode: 'compact' },
  },
  {
    id: 'focus',
    label: 'Odak',
    description: 'Kenar çubuğu gizli, kompakt raf ve yüzen dock.',
    layout: { sidebarPosition: 'hidden', listDockPosition: 'top', floatingDock: true, showShortcutGuide: true },
    ui: { playlistBarMode: 'compact' },
  },
  {
    id: 'stage',
    label: 'Sahne',
    description: 'Halka sahne ile gösterişli, kenar çubuğu gizli düzen.',
    layout: { sidebarPosition: 'hidden' },
    ui: { playlistBarMode: 'ring' },
  },
  {
    id: 'minimal',
    label: 'Sade',
    description: 'Kenar çubuğu ve kısayol rehberi gizli, yüzen dock.',
    layout: {
      sidebarPosition: 'hidden',
      listDockPosition: 'top',
      showTopBar: true,
      floatingDock: true,
      showShortcutGuide: false,
    },
    ui: { playlistBarMode: 'compact' },
  },
];

export function applyLayoutPreset(id: LayoutPresetId): void {
  const preset = LAYOUT_PRESETS.find((p) => p.id === id);
  if (!preset) return;
  useThemeStore.getState().setLayout({ ...preset.layout });
  const ui = useUiPreferencesStore.getState();
  if (preset.ui.workspaceDensity) ui.setWorkspaceDensity(preset.ui.workspaceDensity);
  if (preset.ui.playlistBarMode) ui.setPlaylistBarMode(preset.ui.playlistBarMode);
}

function constraintCount(p: LayoutPreset): number {
  return Object.keys(p.layout).length + Object.keys(p.ui).length;
}

/** Tüm belirtilen alanları eşleşen şablonlardan en özgün olanı döner; yoksa null. */
export function matchLayoutPreset(
  layout: Partial<LayoutConfig>,
  ui: { workspaceDensity?: WorkspaceDensity; playlistBarMode?: PlaylistBarMode }
): LayoutPresetId | null {
  let best: LayoutPreset | null = null;
  for (const p of LAYOUT_PRESETS) {
    const layoutOk = (Object.keys(p.layout) as Array<keyof LayoutConfig>).every((k) => layout[k] === p.layout[k]);
    const uiOk = (Object.keys(p.ui) as Array<keyof LayoutPreset['ui']>).every((k) => ui[k] === p.ui[k]);
    if (layoutOk && uiOk && (!best || constraintCount(p) > constraintCount(best))) best = p;
  }
  return best ? best.id : null;
}
