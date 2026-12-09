import { useMemo } from 'react';
import { usePlayerStore } from '../../store/playerStore';

export interface PlaylistCardItem {
  id: string;
  name: string;
  trackCount: number;
  /** Yalnızca yerel listelerde bilinir. */
  durationMs?: number;
  kind: 'local' | 'spotify' | 'smart';
  uri: string;
  /** Spotify liste görseli (yalnızca Spotify listeleri). */
  imageUrl?: string | null;
  opened: boolean;
  open: () => void;
}

export function usePlaylistSource() {
  const activeView = usePlayerStore((s) => s.activeView);
  const playlists = usePlayerStore((s) => s.playlists);
  const selectedPlaylistId = usePlayerStore((s) => s.selectedPlaylistId);
  const localPlaylists = usePlayerStore((s) => s.localPlaylists);
  const localTracks = usePlayerStore((s) => s.localTracks);
  const likedIds = usePlayerStore((s) => s.localLikedIds);
  const filter = usePlayerStore((s) => s.localCatalogFilter);
  const localSelected = usePlayerStore((s) => s.selectedLocalPlaylistId);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const setLocalFilter = usePlayerStore((s) => s.setLocalCatalogFilter);
  const source: 'local' | 'spotify' = activeView === 'local' ? 'local' : 'spotify';
  const items: PlaylistCardItem[] = useMemo(() => {
    if (source === 'local') {
      const durations = new Map(localTracks.map((t) => [t.id, t.durationMs || 0]));
      const sum = (ids: Iterable<string>) => { let total = 0; for (const id of ids) total += durations.get(id) ?? 0; return total; };
      const liked = localTracks.filter((t) => likedIds.has(t.id));
      return [
        { id: 'local:all', kind: 'smart' as const, name: 'Tüm Parçalar', trackCount: localTracks.length, durationMs: sum(durations.keys()), uri: 'local:files', opened: filter === 'all', open: () => setLocalFilter('all') },
        { id: 'local:liked', kind: 'smart' as const, name: 'Yerel Beğenilenler', trackCount: liked.length, durationMs: sum(liked.map((t) => t.id)), uri: 'local:liked', opened: filter === 'liked', open: () => setLocalFilter('liked') },
        ...localPlaylists.map((p) => ({ id: p.id, kind: 'local' as const, name: p.name, trackCount: p.trackIds.length, durationMs: sum(p.trackIds), uri: `local:playlist:${p.id}`, opened: filter === 'playlist' && localSelected === p.id, open: () => setLocalFilter('playlist', p.id) })),
      ];
    }
    return playlists.map((p) => ({ ...p, kind: 'spotify' as const, opened: activeView === 'playlist' && selectedPlaylistId === p.id, open: () => { void selectPlaylist(p.id); } }));
  }, [source, playlists, selectedPlaylistId, activeView, localPlaylists, localTracks, likedIds, filter, localSelected, selectPlaylist, setLocalFilter]);
  return { source, items };
}
