import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDown, ArrowUp, ListPlus, Pin, PinOff, RefreshCw, Trash2, X } from 'lucide-react';
import '../../styles/comic-library.css';
import { Sticker } from '../comic';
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

  // Çekmece dock'un üstünde bitsin: dock yüksekliği düzene göre değiştiği için ölçülür.
  const [dockBottom, setDockBottom] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!open || pinnedQueuePanel) return;
    const dock = document.querySelector<HTMLElement>('.cp-dock');
    if (!dock) {
      setDockBottom(null);
      return;
    }
    const measure = () => {
      const top = dock.getBoundingClientRect().top;
      setDockBottom(Math.max(16, Math.round(window.innerHeight - top + 12)));
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(dock);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open, pinnedQueuePanel]);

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
          className={`deck-panel cl-drawer fixed z-40 flex flex-col overflow-hidden outline-none ${
            pinnedQueuePanel ? 'top-4 bottom-4' : 'top-16 bottom-24'
          }`}
          style={!pinnedQueuePanel && dockBottom !== null ? { bottom: dockBottom } : undefined}
        >
          <div className="cl-drawer__head">
            <Dialog.Title className="cl-drawer__title comic-title">
              <span>{tab === 'queue' ? 'SIRADA' : 'GEÇMİŞ'}</span>
            </Dialog.Title>
            <div className="cl-drawer__tools flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPinnedQueuePanel(!pinnedQueuePanel)}
                aria-label={pinnedQueuePanel ? 'Sabitlemeyi kaldır' : 'Yan panele sabitle'}
                title={pinnedQueuePanel ? 'Çekmece moduna dön' : 'Geniş ekranda yan panele sabitle'}
                data-on={pinnedQueuePanel ? 'true' : undefined}
                className="cl-act cl-act--always hidden xl:inline-flex"
              >
                {pinnedQueuePanel ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </button>
              {tab === 'queue' && hasSpotify && (
                <button
                  type="button"
                  onClick={() => void refreshSpotifyQueue()}
                  title="Spotify sırasını yenile"
                  aria-label="Spotify sırasını yenile"
                  className="cl-act cl-act--always"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              )}
              {tab === 'queue' && queueTracks.length > 0 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  title="Sırayı temizle"
                  className="cl-act cl-act--always cl-act--danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              {tab === 'history' && historyEntries.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  title="Geçmişi temizle"
                  aria-label="Geçmişi temizle"
                  className="cl-act cl-act--always cl-act--danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Kuyruğu kapat"
                  className="cl-close"
                >
                  <X className="h-5 w-5" strokeWidth={4} />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <div role="tablist" aria-label="Sıra veya geçmiş" className="cl-tabs flex gap-2">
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
                className="cl-tab"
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
              className="cl-drawer__body min-h-0 flex-1 overflow-y-auto"
            >
              {historyEntries.length === 0 ? (
                <p className="cl-sub py-4 text-center text-sm">
                  Henüz çalınan parça yok.
                </p>
              ) : (
                <ul className="cl-q-list flex flex-col">
                  {historyEntries.map((entry) => (
                    <li
                      key={`${entry.track.id}-${entry.playedAt}`}
                      className="cl-q-item group flex items-center justify-between gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => playFromHistory(entry)}
                        className="cl-q-main min-w-0 flex-1 text-left"
                      >
                        <div className="cl-q-name truncate">{entry.track.name}</div>
                        <div className="cl-sub truncate text-xs">
                          {entry.track.artist} · {formatRelativeTime(entry.playedAt)}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label="Sıraya ekle"
                        title="Sıraya ekle"
                        onClick={() => queueFromHistory(entry)}
                        className="cl-act cl-act--always shrink-0"
                      >
                        <ListPlus className="h-4 w-4" />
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
            className="cl-drawer__body min-h-0 flex-1 overflow-y-auto"
          >
            {hasLocalTracks && (
              <label className="cl-box mb-3 flex cursor-pointer items-start gap-2 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  role="switch"
                  checked={localRadio}
                  onChange={(e) => setLocalRadio(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--c-red)]"
                />
                <span className="min-w-0">
                  <span className="cl-q-name block">Radyo</span>
                  <span className="cl-sub block text-xs">
                    Yerel liste bitince benzer parçalarla devam et
                  </span>
                </span>
              </label>
            )}
            {currentTrack && (
              <div className="cl-now mb-4">
                <div className="cl-now__tag">
                  Şu An Çalıyor
                </div>
                <div className="cl-q-name truncate">
                  {currentTrack.name}
                </div>
                <div className="cl-sub truncate text-sm">
                  {currentTrack.artist}
                </div>
              </div>
            )}

            {hasSpotify && spotifyQueue.length > 0 && (
              <div className="mb-4">
                <div className="cl-side__title mb-2">
                  Spotify&apos;da Sıradakiler
                </div>
                <ol className="cl-q-list flex flex-col">
                  {spotifyQueue.slice(0, 20).map((t, idx) => (
                    <li key={`sp-${t.id}-${idx}`} className={`cl-q-item ${idx === 0 ? 'cl-q-item--first' : ''}`}>
                      <span className="cl-q-num" aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
                      <button
                        type="button"
                        onClick={() => void playTrack(t)}
                        className="cl-q-main flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="cl-q-name truncate">{t.name}</div>
                          <div className="cl-sub truncate text-xs">{t.artist}</div>
                        </div>
                        <span className="cl-sub tabular-nums shrink-0 text-xs">
                          {formatDuration(t.durationMs)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="cl-side__title mb-2">
              Yerel Sıra Taslağı
            </div>
            {queueTracks.length === 0 ? (
              <div className="cl-q-empty">
                <Sticker color="yellow" rotate={-3} comic>BOŞ SIRA!</Sticker>
                <p className="cl-q-empty__hint">
                  Taslağa eklenmiş parça yok. Herhangi bir parçanın yanındaki +Sıra ikonuna tıkla.
                </p>
              </div>
            ) : (
              <ol className="cl-q-list flex flex-col">
                {queueTracks.map((t, idx) => (
                  <li
                    key={`${t.id}-${idx}`}
                    className={`cl-q-item group flex items-center justify-between gap-1 ${idx === 0 ? 'cl-q-item--first' : ''}`}
                  >
                    <span className="cl-q-num" aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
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
                      className="cl-q-main min-w-0 flex-1 text-left"
                    >
                      <div className="cl-q-name truncate">{t.name}</div>
                      <div className="cl-sub truncate text-xs">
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
                          className="cl-act cl-act--always cl-act--sm"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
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
                          className="cl-act cl-act--always cl-act--sm"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Sıradan çıkar"
                        onClick={() => removeFromQueue(idx)}
                        className="cl-act cl-act--always cl-act--sm cl-act--danger"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
