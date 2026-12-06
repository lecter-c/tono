import type { PlaylistBarMode } from '../../store/uiPreferencesStore';

export function resolvePlaylistLayout(preferred: PlaylistBarMode, width: number, height: number): PlaylistBarMode {
  if (preferred === 'compact' || width < 600 || height < 500) return 'compact';
  if (preferred === 'showcase') return width < 900 && height < 560 ? 'compact' : preferred;
  if (width < (preferred === 'ring' ? 900 : 860)) return 'compact';
  return preferred;
}
