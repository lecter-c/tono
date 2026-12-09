import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HISTORY_LIMIT, HISTORY_STORAGE_KEY, playFromHistory, useHistoryStore } from './historyStore';
import { usePlayerStore } from './playerStore';
import type { Track } from '../types/spotify';

const mk = (id: string, extra: Partial<Track> = {}): Track => ({
  id,
  uri: `spotify:track:${id}`,
  name: `Parça ${id}`,
  artist: 'Sanatçı',
  durationMs: 1000,
  ...extra,
});

describe('historyStore', () => {
  beforeEach(() => {
    useHistoryStore.getState().clear();
  });

  it('records newest first', () => {
    useHistoryStore.getState().record(mk('a'));
    useHistoryStore.getState().record(mk('b'));
    expect(useHistoryStore.getState().entries.map((e) => e.track.id)).toEqual(['b', 'a']);
  });

  it('dedupes consecutive same id and updates playedAt', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    useHistoryStore.getState().record(mk('a'));
    vi.setSystemTime(5000);
    useHistoryStore.getState().record(mk('a'));
    vi.useRealTimers();
    const entries = useHistoryStore.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0].playedAt).toBe(5000);
  });

  it('strips localUrl', () => {
    useHistoryStore.getState().record(mk('a', { localUrl: 'blob:x', isLocal: true }));
    expect(useHistoryStore.getState().entries[0].track.localUrl).toBeUndefined();
    expect(useHistoryStore.getState().entries[0].track.isLocal).toBe(true);
  });

  it('trims to HISTORY_LIMIT', () => {
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) useHistoryStore.getState().record(mk(`t${i}`));
    const entries = useHistoryStore.getState().entries;
    expect(entries).toHaveLength(HISTORY_LIMIT);
    expect(entries[0].track.id).toBe(`t${HISTORY_LIMIT + 9}`);
  });

  it('clears', () => {
    useHistoryStore.getState().record(mk('a'));
    useHistoryStore.getState().clear();
    expect(useHistoryStore.getState().entries).toEqual([]);
  });

  it('reloads entries from another window via storage event without rewriting', () => {
    const entries = [{ track: mk('x'), playedAt: 42 }, { bad: true }];
    const setSpy = vi.spyOn(Storage.prototype, 'setItem');
    const raw = JSON.stringify(entries);
    localStorage.setItem(HISTORY_STORAGE_KEY, raw);
    setSpy.mockClear();
    window.dispatchEvent(new StorageEvent('storage', { key: HISTORY_STORAGE_KEY, newValue: raw }));
    expect(useHistoryStore.getState().entries.map((e) => e.track.id)).toEqual(['x']);
    expect(setSpy).not.toHaveBeenCalled();
    setSpy.mockRestore();
  });

  it('ignores storage events for other keys', () => {
    useHistoryStore.getState().record(mk('a'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '[]' }));
    expect(useHistoryStore.getState().entries).toHaveLength(1);
  });

  it('toasts when a local file is no longer in the library', () => {
    const pushToast = vi.fn();
    usePlayerStore.setState({ localTracks: [], pushToast });
    playFromHistory({ track: mk('gone', { isLocal: true }), playedAt: 1 });
    expect(pushToast).toHaveBeenCalledWith('Bu yerel dosya artık kütüphanede değil.', 'info');
  });
});
