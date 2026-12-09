import { useEffect } from 'react';
import { usePlaylistCoverStore } from '../../store/playlistCoverStore';

/** Öncelik: yüklenen görsel > seçilen Spotify görseli > listenin kendi görseli > null (çizgi roman kapak). */
export function useResolvedCover(coverKey: string, playlist?: { imageUrl?: string | null } | null): string | null {
  const pref = usePlaylistCoverStore((s) => s.prefs[coverKey]);
  const uploadUrl = usePlaylistCoverStore((s) => (pref?.kind === 'upload' ? s.urls[pref.blobId] : undefined));
  const ensureUrl = usePlaylistCoverStore((s) => s.ensureUrl);
  const blobId = pref?.kind === 'upload' ? pref.blobId : null;
  useEffect(() => {
    if (blobId && !uploadUrl) void ensureUrl(blobId);
  }, [blobId, uploadUrl, ensureUrl]);

  if (pref?.kind === 'upload' && uploadUrl) return uploadUrl;
  if (pref?.kind === 'spotify') return pref.url;
  return playlist?.imageUrl ?? null;
}
