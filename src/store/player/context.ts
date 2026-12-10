import { probeDurationMs, readAudioTags } from '../../lib/audioTags';
import { isNativeTrack, openRemoteBlob } from '../../lib/nativeLibrary';
import { loadLocalCatalogStateStrict, saveLocalCatalogState, saveLocalTrackRecords } from '../../lib/localCatalogDb';
import { SpotifyAuthError } from '../../lib/spotify-api';
import type { PlaybackState, ToastItem, Track } from '../../types/spotify';
import {
  CATALOG_MSG_NO_IDB,
  CATALOG_MSG_READ_FAIL,
  CATALOG_RETRY_MS,
  CATALOG_TOAST_REPEAT_MS,
  ENRICH_CONCURRENCY,
  ENRICH_FLUSH_MS,
  mergeCatalogIntoState,
  runtime,
} from './runtime';
import type { PlayerSet, PlayerGet } from './types';
import { defaultToastDuration } from '../../lib/toastPolicy';

interface ToastTimer {
  remaining: number;
  startedAt: number;
  timer: ReturnType<typeof setTimeout> | null;
  fire?: () => void;
}
const toastTimers = new Map<string, ToastTimer>();

export function createStoreHelpers(set: PlayerSet, get: PlayerGet) {
  const pushToast = (message: string, tone: ToastItem['tone'] = 'info', opts?: { duration?: number }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
    const duration = opts?.duration ?? defaultToastDuration(message, tone);
    const entry: ToastTimer = { remaining: duration, startedAt: Date.now(), timer: null };
    const fire = () => {
      toastTimers.delete(id);
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    };
    entry.timer = setTimeout(fire, duration);
    entry.fire = fire;
    toastTimers.set(id, entry);
  };

  /** Fare/odak toast üzerindeyken geri sayımı durdurur. */
  const pauseToast = (id: string) => {
    const e = toastTimers.get(id);
    if (!e || e.timer === null) return;
    clearTimeout(e.timer);
    e.timer = null;
    e.remaining = Math.max(0, e.remaining - (Date.now() - e.startedAt));
  };

  /** Geri sayımı kalan süreyle sürdürür. */
  const resumeToast = (id: string) => {
    const e = toastTimers.get(id);
    if (!e || e.timer !== null || !e.fire) return;
    e.startedAt = Date.now();
    e.timer = setTimeout(e.fire, e.remaining);
  };

  const handleApiError = (err: unknown, fallbackMessage: string) => {
    if (err instanceof SpotifyAuthError) {
      get().disconnectSpotify({ message: err.message, tone: 'error' }, true);
      return;
    }
    const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
    pushToast(msg, 'error');
  };

  /** Katalog okuma hatasını kaydeder; ilk hatada ve sonra her 5 dakikada bir toast gösterir. */
  const markCatalogLoadFailed = (err: unknown) => {
    runtime.catalogLoadFailed = true;
    runtime.catalogLoadFailedReason =
      err instanceof Error && err.message.includes('IndexedDB kullanılamıyor')
        ? 'idb-missing'
        : 'other';
    runtime.catalogRetryAt = Date.now();
    notifyCatalogLoadFailed();
  };

  const notifyCatalogLoadFailed = () => {
    const now = Date.now();
    if (runtime.catalogLoadFailedToastAt !== 0 && now - runtime.catalogLoadFailedToastAt < CATALOG_TOAST_REPEAT_MS) return;
    runtime.catalogLoadFailedToastAt = now;
    pushToast(runtime.catalogLoadFailedReason === 'idb-missing' ? CATALOG_MSG_NO_IDB : CATALOG_MSG_READ_FAIL, 'error');
  };

  const persistLocalCatalog = () => {
    // Another window restored a backup: writing our stale state would overwrite it.
    if (runtime.restorePending) return;
    if (runtime.catalogLoadFailed) {
      notifyCatalogLoadFailed();
      const now = Date.now();
      if (!runtime.catalogRetryInFlight && now - runtime.catalogRetryAt >= CATALOG_RETRY_MS) {
        runtime.catalogRetryAt = now;
        runtime.catalogRetryInFlight = true;
        loadLocalCatalogStateStrict()
          .then((catalog) => {
            runtime.catalogRetryInFlight = false;
            if (!runtime.catalogLoadFailed) return;
            set((s) => {
              const m = mergeCatalogIntoState(s, catalog, { unionLiked: true });
              const known = new Set(s.localFolders.map((f) => f.id));
              const diskFolders = (catalog?.folders ?? []).filter((f) => !known.has(f.id));
              return { ...m, localFolders: [...diskFolders, ...s.localFolders] };
            });
            runtime.catalogLoadFailed = false;
            runtime.catalogLoadFailedToastAt = 0;
            persistLocalCatalog();
          })
          .catch(() => {
            runtime.catalogRetryInFlight = false;
          });
      }
      return;
    }
    const st = get();
    void saveLocalCatalogState({
      folders: st.localFolders,
      playlists: st.localPlaylists,
      likedIds: Array.from(st.localLikedIds),
    }).then((ok) => {
      if (ok === false && !runtime.catalogSaveFailedToasted) {
        runtime.catalogSaveFailedToasted = true;
        pushToast('Yerel katalog kaydedilemedi.', 'error');
      }
    });
  };

  const enrichLocalTracksInBackground = async (
    tracks: Track[],
    opts?: { persistRecords?: boolean }
  ): Promise<void> => {
    const queue = tracks.filter((t) => t.tagsResolved !== true && Boolean(t.localUrl));
    if (queue.length === 0) return;
    const pending = new Map<string, { patch: Partial<Track>; blob: Blob | null; src: Track; memoryOnly?: boolean }>();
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
          .filter((e) => !e.memoryOnly && (e.blob || isNativeTrack(e.src)))
          .map((e) => {
            const merged = { ...e.src, ...e.patch };
            return {
              id: merged.id,
              name: merged.name,
              artist: merged.artist,
              album: merged.album,
              durationMs: merged.durationMs,
              folderId: merged.folderId ?? null,
              relativePath: merged.relativePath,
              tagsResolved: merged.tagsResolved === true,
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
        // Read failed: mark in memory only (no retry this session), never persist so the next launch retries.
        pending.set(track.id, { src: track, blob: null, patch: { tagsResolved: true }, memoryOnly: true });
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
    pauseToast,
    resumeToast,
    handleApiError,
    persistLocalCatalog,
    markCatalogLoadFailed,
    enrichLocalTracksInBackground,
    getCurrentDemoPosition,
  };
}

export type StoreHelpers = ReturnType<typeof createStoreHelpers>;
