import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDown, ArrowUp, ListOrdered, ListPlus, Pin, PinOff, RefreshCw, Trash2, X } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { playFromHistory, queueFromHistory, useHistoryStore } from '../../store/historyStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { formatRelativeTime } from '../../lib/relativeTime';
import { formatDuration } from '../library/TrackList';

interface QueueDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QueueDrawer({ open, onOpenChange }: QueueDrawerProps) {
  const mode = usePlayerStore((s) => s.mode);
  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const queueTracks = usePlayerStore((s) => s.queueTracks);
  const spotifyQueue = usePlayerStore((s) => s.spotifyQueue);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const refreshSpotifyQueue = usePlayerStore((s) => s.refreshSpotifyQueue);
  const pinnedQueuePanel = useUiPreferencesStore((s) => s.pinnedQueuePanel);
  const setPinnedQueuePanel = useUiPreferencesStore((s) => s.setPinnedQueuePanel);

  const hasLocalTracks = usePlayerStore((s) => s.localTracks.length > 0);
  const localRadio = useUiPreferencesStore((s) => s.localRadio);
  const setLocalRadio = useUiPreferencesStore((s) => s.setLocalRadio);

  const historyEntries = useHistoryStore((s) => s.entries);
  const clearHistory = useHistoryStore((s) => s.clear);
  const [tab, setTab] = useState<'queue' | 'history'>('queue');

  const moveBtnRefs = useRef(new Map<string, HTMLButtonElement | null>());
  const [pendingFocus, setPendingFocus] = useState<{ index: number; dir: 'up' | 'down' } | null>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement | null>());

  const hasSpotify = sessionMode === 'spotify' || mode === 'spotify';

  useEffect(() => {
    if (open && hasSpotify) {
      void refreshSpotifyQueue();
    }
  }, [open, hasSpotify, currentTrack?.id, refreshSpotifyQueue]);

  useEffect(() => {
    if (!pendingFocus) return;
    const { index, dir } = pendingFocus;
    const map = moveBtnRefs.current;
    // Aynı yöndeki düğme kenarda yoksa karşı yöndekine düş.
    const target = map.get(`${index}-${dir}`) ?? map.get(`${index}-${dir === 'down' ? 'up' : 'down'}`);
    target?.focus();
    setPendingFocus(null);
  }, [pendingFocus, queueTracks]);

  const moveTrack = (from: number, dir: 'up' | 'down') => {
    const to = dir === 'up' ? from - 1 : from + 1;
    reorderQueue(from, to);
    setPendingFocus({ index: to, dir });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, current: 'queue' | 'history') => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const order = ['queue', 'history'] as const;
    const i = order.indexOf(current);
    const next = order[(i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length];
    setTab(next);
    tabRefs.current.get(next)?.focus();
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className={`deck-panel fixed right-4 z-40 flex w-[320px] max-w-[90vw] flex-col overflow-hidden shadow-2xl outline-none ${
            pinnedQueuePanel ? 'top-4 bottom-4' : 'top-16 bottom-24'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
            <div className="flex items-center gap-2">
              <ListOrdered className="h-4 w-4 text-[var(--color-accent)]" />
              <Dialog.Title className="text-sm font-semibold text-[var(--color-text)]">
                {tab === 'queue' ? 'Sıradaki Parçalar' : 'Çalma Geçmişi'}
              </Dialog.Title>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPinnedQueuePanel(!pinnedQueuePanel)}
                aria-label={pinnedQueuePanel ? 'Sabitlemeyi kaldır' : 'Yan panele sabitle'}
                title={pinnedQueuePanel ? 'Çekmece moduna dön' : 'Geniş ekranda yan panele sabitle'}
                className={`hidden rounded p-1 xl:inline-flex ${
                  pinnedQueuePanel
                    ? 'text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {pinnedQueuePanel ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
              </button>
              {tab === 'queue' && hasSpotify && (
                <button
                  type="button"
                  onClick={() => void refreshSpotifyQueue()}
                  title="Spotify sırasını yenile"
                  className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              )}
              {tab === 'queue' && queueTracks.length > 0 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  title="Sırayı temizle"
                  className="rounded p-1 text-[var(--color-muted)] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              {tab === 'history' && historyEntries.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  title="Geçmişi temizle"
                  aria-label="Geçmişi temizle"
                  className="rounded p-1 text-[var(--color-muted)] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Kuyruğu kapat"
                  className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <div role="tablist" aria-label="Sıra veya geçmiş" className="flex gap-1 border-b border-[var(--color-border)] px-3 py-1.5 text-[11px]">
            {([
              ['queue', 'Sıra'],
              ['history', 'Geçmiş'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`queue-tab-${value}`}
                aria-controls={`queue-panel-${value}`}
                aria-selected={tab === value}
                tabIndex={tab === value ? 0 : -1}
                ref={(el) => {
                  tabRefs.current.set(value, el);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, value)}
                onClick={() => setTab(value)}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  tab === value
                    ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Dialog.Description className="sr-only">
            Sıraya eklenen parçaların isim listesi
          </Dialog.Description>

          {tab === 'history' ? (
            <div
              role="tabpanel"
              id="queue-panel-history"
              aria-labelledby="queue-tab-history"
              className="min-h-0 flex-1 overflow-y-auto p-3"
            >
              {historyEntries.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                  Henüz çalınan parça yok.
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {historyEntries.map((entry) => (
                    <li
                      key={`${entry.track.id}-${entry.playedAt}`}
                      className="group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-[var(--color-surface-elevated)]"
                    >
                      <button
                        type="button"
                        onClick={() => playFromHistory(entry)}
                        className="min-w-0 flex-1 text-left text-xs"
                      >
                        <div className="truncate text-[var(--color-text)]">{entry.track.name}</div>
                        <div className="truncate text-[10px] text-[var(--color-muted)]">
                          {entry.track.artist} · {formatRelativeTime(entry.playedAt)}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label="Sıraya ekle"
                        title="Sıraya ekle"
                        onClick={() => queueFromHistory(entry)}
                        className="shrink-0 rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-accent)]"
                      >
                        <ListPlus className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
          <div
            role="tabpanel"
            id="queue-panel-queue"
            aria-labelledby="queue-tab-queue"
            className="min-h-0 flex-1 overflow-y-auto p-3"
          >
            {hasLocalTracks && (
              <label className="mb-3 flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs">
                <input
                  type="checkbox"
                  role="switch"
                  checked={localRadio}
                  onChange={(e) => setLocalRadio(e.target.checked)}
                  className="mt-0.5 accent-[var(--color-accent)]"
                />
                <span className="min-w-0">
                  <span className="block font-medium text-[var(--color-text)]">Radyo</span>
                  <span className="block text-[10px] text-[var(--color-muted)]">
                    Yerel liste bitince benzer parçalarla devam et
                  </span>
                </span>
              </label>
            )}
            {currentTrack && (
              <div className="mb-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-3 py-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-[var(--color-accent)]">
                  Şu An Çalıyor
                </div>
                <div className="truncate text-xs font-medium text-[var(--color-text)]">
                  {currentTrack.name}
                </div>
                <div className="truncate text-[11px] text-[var(--color-muted)]">
                  {currentTrack.artist}
                </div>
              </div>
            )}

            {hasSpotify && spotifyQueue.length > 0 && (
              <div className="mb-4">
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-accent)]">
                  Spotify&apos;da Sıradakiler
                </div>
                <ul className="flex flex-col gap-1">
                  {spotifyQueue.slice(0, 20).map((t, idx) => (
                    <li key={`sp-${t.id}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => void playTrack(t)}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-surface-elevated)]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[var(--color-text)]">{t.name}</div>
                          <div className="truncate text-[10px] text-[var(--color-muted)]">{t.artist}</div>
                        </div>
                        <span className="tabular-nums shrink-0 text-[10px] text-[var(--color-muted)]">
                          {formatDuration(t.durationMs)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
              Yerel Sıra Taslağı
            </div>
            {queueTracks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--color-muted)]">
                Taslağa eklenmiş parça yok. Herhangi bir parçanın yanındaki +Sıra ikonuna tıkla.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {queueTracks.map((t, idx) => (
                  <li
                    key={`${t.id}-${idx}`}
                    className="group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-[var(--color-surface-elevated)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        // Yerel parça: başarıyla çalınca kuyruktan çıkar ki iki kez çalmasın. Spotify parçası kuyrukta kalır.
                        if (!t.localUrl) {
                          void playTrack(t);
                          return;
                        }
                        const before = usePlayerStore.getState().sessionTracksPlayed;
                        void (async () => {
                          await playTrack(t);
                          const s = usePlayerStore.getState();
                          if (s.sessionTracksPlayed > before && s.playback.currentTrack?.id === t.id) {
                            // Çalma sırasında kuyruk değişmiş olabilir; güncel indeksi bul.
                            const cur = s.queueTracks.findIndex((q) => q.id === t.id);
                            if (cur >= 0) removeFromQueue(cur);
                          }
                        })();
                      }}
                      className="min-w-0 flex-1 text-left text-xs"
                    >
                      <div className="truncate text-[var(--color-text)]">{t.name}</div>
                      <div className="truncate text-[10px] text-[var(--color-muted)]">
                        {t.artist}
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {idx > 0 && (
                        <button
                          type="button"
                          aria-label="Yukarı taşı"
                          ref={(el) => {
                            moveBtnRefs.current.set(`${idx}-up`, el);
                          }}
                          onClick={() => moveTrack(idx, 'up')}
                          className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                      )}
                      {idx < queueTracks.length - 1 && (
                        <button
                          type="button"
                          aria-label="Aşağı taşı"
                          ref={(el) => {
                            moveBtnRefs.current.set(`${idx}-down`, el);
                          }}
                          onClick={() => moveTrack(idx, 'down')}
                          className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Sıradan çıkar"
                        onClick={() => removeFromQueue(idx)}
                        className="rounded p-1 text-[var(--color-muted)] hover:text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
