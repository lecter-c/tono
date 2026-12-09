import { create } from 'zustand';
import type { Track } from '../types/spotify';
import { usePlayerStore } from './playerStore';

export const HISTORY_STORAGE_KEY = 'tono.history.v1';
export const HISTORY_LIMIT = 200;

export interface HistoryEntry {
  track: Track;
  playedAt: number;
}

interface HistoryState {
  entries: HistoryEntry[];
  record: (track: Track) => void;
  clear: () => void;
}

function isEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const v = value as { track?: unknown; playedAt?: unknown };
  if (typeof v.playedAt !== 'number' || !v.track || typeof v.track !== 'object') return false;
  const t = v.track as { id?: unknown; name?: unknown };
  return typeof t.id === 'string' && typeof t.name === 'string';
}

function loadPersisted(): HistoryEntry[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HISTORY_STORAGE_KEY) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

function persist(entries: HistoryEntry[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  entries: loadPersisted(),
  record: (track) => {
    const { localUrl: _localUrl, ...stored } = track;
    void _localUrl;
    const now = Date.now();
    const cur = get().entries;
    let next: HistoryEntry[];
    if (cur.length > 0 && cur[0].track.id === track.id) {
      next = [{ track: stored, playedAt: now }, ...cur.slice(1)];
    } else {
      next = [{ track: stored, playedAt: now }, ...cur].slice(0, HISTORY_LIMIT);
    }
    set({ entries: next });
    persist(next);
  },
  clear: () => {
    set({ entries: [] });
    persist([]);
  },
}));

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  // Başka pencere geçmişi değiştirdiğinde yeniden yükle (tekrar yazmadan).
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== HISTORY_STORAGE_KEY || e.newValue === null) return;
    useHistoryStore.setState({ entries: loadPersisted() });
  });
}

export function startHistoryRecording(): () => void {
  return usePlayerStore.subscribe((state, prev) => {
    const id = state.playback.currentTrack?.id ?? null;
    const prevId = prev.playback.currentTrack?.id ?? null;
    if (id !== null && id !== prevId && state.playback.currentTrack) {
      useHistoryStore.getState().record(state.playback.currentTrack);
    }
  });
}

function resolveTrack(entry: HistoryEntry): Track | null {
  const st = usePlayerStore.getState();
  if (entry.track.isLocal) {
    const found = st.localTracks.find((t) => t.id === entry.track.id);
    if (!found) {
      st.pushToast('Bu yerel dosya artık kütüphanede değil.', 'info');
      return null;
    }
    return found;
  }
  return entry.track;
}

export function playFromHistory(entry: HistoryEntry): void {
  const track = resolveTrack(entry);
  if (track) void usePlayerStore.getState().playTrack(track);
}

export function queueFromHistory(entry: HistoryEntry): void {
  const track = resolveTrack(entry);
  if (track) void usePlayerStore.getState().addToQueue(track);
}
