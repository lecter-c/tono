import { useMemo } from 'react';
import { usePlayerStore } from '../../store/playerStore';

export interface PlaylistCardItem {
  id: string;
  name: string;
  trackCount: number;
  uri: string;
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
  const source = activeView === 'local' ? 'local' : 'spotify';
  const items: PlaylistCardItem[] = useMemo(() => {
    if (source === 'local') return [
      { id: 'local:all', name: 'Tüm Parçalar', trackCount: localTracks.length, uri: 'local:files', opened: filter === 'all', open: () => setLocalFilter('all') },
      { id: 'local:liked', name: 'Yerel Beğenilenler', trackCount: localTracks.filter((t) => likedIds.has(t.id)).length, uri: 'local:liked', opened: filter === 'liked', open: () => setLocalFilter('liked') },
      ...localPlaylists.map((p) => ({ id: p.id, name: p.name, trackCount: p.trackIds.length, uri: `local:playlist:${p.id}`, opened: filter === 'playlist' && localSelected === p.id, open: () => setLocalFilter('playlist', p.id) })),
    ];
    return playlists.map((p) => ({ ...p, opened: activeView === 'playlist' && selectedPlaylistId === p.id, open: () => { void selectPlaylist(p.id); } }));
  }, [source, playlists, selectedPlaylistId, activeView, localPlaylists, localTracks, likedIds, filter, localSelected, selectPlaylist, setLocalFilter]);
  return { source, items };
}
