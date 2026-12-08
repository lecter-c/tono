import { probeDurationMs, readAudioTags } from '../../lib/audioTags';
import { isNativeTrack, openRemoteBlob } from '../../lib/nativeLibrary';
import { saveLocalCatalogState, saveLocalTrackRecords } from '../../lib/localCatalogDb';
import { SpotifyAuthError } from '../../lib/spotify-api';
import type { PlaybackState, ToastItem, Track } from '../../types/spotify';
import { ENRICH_CONCURRENCY, ENRICH_FLUSH_MS } from './runtime';
import type { PlayerSet, PlayerGet } from './types';

export function createStoreHelpers(set: PlayerSet, get: PlayerGet) {
  const pushToast = (message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  };

  const handleApiError = (err: unknown, fallbackMessage: string) => {
    if (err instanceof SpotifyAuthError) {
      get().disconnectSpotify({ message: err.message, tone: 'error' }, true);
      return;
    }
    const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
    pushToast(msg, 'error');
  };

  const persistLocalCatalog = () => {
    const st = get();
    void saveLocalCatalogState({
      folders: st.localFolders,
      playlists: st.localPlaylists,
      likedIds: Array.from(st.localLikedIds),
    });
  };

  const enrichLocalTracksInBackground = async (
    tracks: Track[],
    opts?: { persistRecords?: boolean }
  ): Promise<void> => {
    const queue = tracks.filter((t) => t.tagsResolved !== true && Boolean(t.localUrl));
    if (queue.length === 0) return;
    const pending = new Map<string, { patch: Partial<Track>; blob: Blob | null; src: Track }>();
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (pending.size === 0) return;
      const batch = new Map(pending);
      pending.clear();
      const patchOf = (t: Track): Track => {
        const entry = batch.get(t.id);
        return entry ? { ...t, ...entry.patch } : t;
      };
      set((s) => {
        const cur = s.playback.currentTrack;
        const curEntry = cur ? batch.get(cur.id) : undefined;
        let nextPlayback = s.playback;
        if (cur && curEntry) {
          const { durationMs: patchedDuration, ...rest } = curEntry.patch;
          nextPlayback = {
            ...s.playback,
            currentTrack: { ...cur, ...rest, durationMs: patchedDuration ?? cur.durationMs },
            durationMs: s.playback.durationMs === 0 && patchedDuration ? patchedDuration : s.playback.durationMs,
          };
        }
        return {
          localTracks: s.localTracks.map(patchOf),
          localPlaybackTracks: s.localPlaybackTracks.map(patchOf),
          playback: nextPlayback,
        };
      });
      if (opts?.persistRecords) {
        const records = Array.from(batch.values())
          .filter((e) => e.blob || isNativeTrack(e.src))
          .map((e) => {
            const merged = { ...e.src, ...e.patch };
            return {
              id: merged.id,
              name: merged.name,
              artist: merged.artist,
              durationMs: merged.durationMs,
              folderId: merged.folderId ?? null,
              relativePath: merged.relativePath,
              // Native-folder tracks stream from disk: metadata only, never the file.
              file: isNativeTrack(e.src) ? undefined : (e.blob as Blob),
            };
          });
        if (records.length > 0) void saveLocalTrackRecords(records).catch(() => {});
      }
    };

    const schedule = () => {
      if (!flushTimer) flushTimer = setTimeout(flush, ENRICH_FLUSH_MS);
    };

    const processOne = async (track: Track) => {
      try {
        const native = isNativeTrack(track);
        // Native tracks: first 256 KB (+ tail on demand) via Range instead of the whole file.
        const blob = native
          ? await openRemoteBlob(track.localUrl as string)
          : await (await fetch(track.localUrl as string)).blob();
        const tags = await readAudioTags(blob, track.relativePath ?? track.name);
        const probed = track.durationMs > 0 ? 0 : await probeDurationMs(track.localUrl as string);
        pending.set(track.id, {
          src: track,
          blob: native ? null : blob,
          patch: {
            name: tags.title || track.name,
            artist: tags.artist || track.artist,
            album: tags.album,
            durationMs: probed > 0 ? probed : track.durationMs,
            tagsResolved: true,
          },
        });
      } catch {
        pending.set(track.id, { src: track, blob: null, patch: { tagsResolved: true } });
      }
      schedule();
    };

    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const t = queue[cursor++];
        await processOne(t);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(ENRICH_CONCURRENCY, queue.length) }, () => worker())
    );
    flush();
  };

  const getCurrentDemoPosition = (pb: PlaybackState): number => {
    if (!pb.isPlaying) return pb.positionMs;
    const elapsed = Date.now() - pb.positionUpdatedAt;
    return Math.min(pb.durationMs, pb.positionMs + elapsed);
  };

  return {
    pushToast,
    handleApiError,
    persistLocalCatalog,
    enrichLocalTracksInBackground,
    getCurrentDemoPosition,
  };
}

export type StoreHelpers = ReturnType<typeof createStoreHelpers>;
