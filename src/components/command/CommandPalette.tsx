import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Command,
  Disc3,
  LayoutGrid,
  ListMusic,
  Maximize2,
  Moon,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import {
  playFromHistory,
  queueFromHistory,
  useHistoryStore,
} from '../../store/historyStore';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { Track } from '../../types/spotify';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleZen: () => void;
  onToggleStudio: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  sub?: string;
  icon: 'track' | 'playlist' | 'theme' | 'action' | 'timer' | 'layout';
  run: () => void | Promise<void>;
  alt?: () => void | Promise<void>;
}

export function CommandPalette({
  open,
  onOpenChange,
  onToggleZen,
  onToggleStudio,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [remoteResults, setRemoteResults] = useState<Track[]>([]);
  const [remoteSearching, setRemoteSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);
  const activatedByKeyboard = useRef(false);
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (idx: number) => `${uid}-opt-${idx}`;

  const playlists = usePlayerStore((s) => s.playlists);
  const likedTracks = usePlayerStore((s) => s.likedTracks);
  const activePlaylistTracks = usePlayerStore((s) => s.activePlaylistTracks);
  const selectPlaylist = usePlayerStore((s) => s.selectPlaylist);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const localTracks = usePlayerStore((s) => s.localTracks);
  const apiClient = usePlayerStore((s) => s.apiClient);
  const historyEntries = useHistoryStore((s) => s.entries);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const customPresets = useThemeStore((s) => s.customPresets);
  const macros = useEqAndMacroStore((s) => s.macros);
  const tactileSound = useThemeStore((s) => s.theme.controls3D.tactileSound);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);
  const setControls3D = useThemeStore((s) => s.setControls3D);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!open || !apiClient || q.length < 2) {
      setRemoteResults([]);
      setRemoteSearching(false);
      return;
    }
    const controller = new AbortController();
    setRemoteSearching(true);
    const timer = setTimeout(() => {
      apiClient
        .searchTracks(q, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setRemoteResults(res);
          setRemoteSearching(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setRemoteResults([]);
          setRemoteSearching(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, apiClient]);

  const baseItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      {
        id: 'act-zen',
        group: 'Hızlı Eylemler',
        label: 'Zen Sahne Modunu Aç / Kapat',
        sub: 'Z',
        icon: 'action',
        run: () => onToggleZen(),
      },
      {
        id: 'act-studio',
        group: 'Hızlı Eylemler',
        label: 'Özelleştirme Stüdyosunu Aç / Kapat',
        sub: 'C',
        icon: 'action',
        run: () => onToggleStudio(),
      },
      {
        id: 'act-tactile',
        group: 'Hızlı Eylemler',
        label: tactileSound ? 'Mekanik 3D Tuş Seslerini Kapat' : 'Mekanik 3D Tuş Seslerini Aç',
        icon: 'action',
        run: () => setControls3D({ tactileSound: !tactileSound }),
      },
      {
        id: 'act-dock-left',
        group: 'Düzen',
        label: 'Liste Solda · Oynatıcı Sağda (Yan Yana)',
        icon: 'layout',
        run: () => setLayout({ listDockPosition: 'left' }),
      },
      {
        id: 'act-dock-right',
        group: 'Düzen',
        label: 'Liste Sağda · Oynatıcı Solda (Yan Yana)',
        icon: 'layout',
        run: () => setLayout({ listDockPosition: 'right' }),
      },
      {
        id: 'act-dock-top',
        group: 'Düzen',
        label: 'Liste Üstte · Oynatıcı Altta',
        icon: 'layout',
        run: () => setLayout({ listDockPosition: 'top' }),
      },
      {
        id: 'act-viz-sculpture',
        group: 'Zen Modu',
        label: 'Zen Görselleştirici: 3D Ses Heykeli',
        icon: 'action',
        run: () => setLayout({ visualizerStyle: 'sculpture3d' }),
      },
      {
        id: 'act-bg-threads',
        group: 'Arka Plan',
        label: 'Arka Plan: İplik Dalgaları (Mouse Etkileşimli)',
        icon: 'theme',
        run: () => setSurface({ backgroundMode: 'threads' }),
      },
      {
        id: 'act-bg-magnet',
        group: 'Arka Plan',
        label: 'Arka Plan: Manyetik Alan (Mouse Etkileşimli)',
        icon: 'theme',
        run: () => setSurface({ backgroundMode: 'magnetGrid' }),
      },
      {
        id: 'timer-15',
        group: 'Uyku Zamanlayıcısı',
        label: 'Uyku Zamanlayıcısı: 15 Dakika',
        icon: 'timer',
        run: () => setSleepTimer(15),
      },
      {
        id: 'timer-30',
        group: 'Uyku Zamanlayıcısı',
        label: 'Uyku Zamanlayıcısı: 30 Dakika',
        icon: 'timer',
        run: () => setSleepTimer(30),
      },
      {
        id: 'timer-60',
        group: 'Uyku Zamanlayıcısı',
        label: 'Uyku Zamanlayıcısı: 60 Dakika',
        icon: 'timer',
        run: () => setSleepTimer(60),
      },
      {
        id: 'timer-off',
        group: 'Uyku Zamanlayıcısı',
        label: 'Uyku Zamanlayıcısını İptal Et',
        icon: 'timer',
        run: () => setSleepTimer(null),
      },
    ];

    for (const macro of macros) {
      items.push({
        id: macro.id,
        group: 'Kişisel İş Akışları',
        label: `İş Akışı: ${macro.name}`,
        icon: 'action',
        run: async () => {
          let failed = false;
          const step = async (fn: () => unknown) => {
            try {
              await fn();
            } catch {
              failed = true;
            }
          };
          if (macro.zenScale) {
            const zenScale = macro.zenScale;
            await step(() => setLayout({ zenScale }));
          }
          if (typeof macro.volume === 'number') {
            const volume = macro.volume;
            await step(() => usePlayerStore.getState().setVolume(volume));
          }
          if (typeof macro.sleepMinutes === 'number') {
            const minutes = macro.sleepMinutes;
            await step(() => setSleepTimer(minutes));
          }
          if (macro.startFocusTimer) {
            await step(() => {
              const st = usePlayerStore.getState();
              if (!st.focusTimer.running) st.toggleFocusTimer();
            });
          }
          const toast = usePlayerStore.getState().pushToast;
          if (failed) toast('İş akışı kısmen uygulandı.', 'info');
          else toast(`"${macro.name}" iş akışı uygulandı.`, 'success');
        },
      });
    }

    for (const pl of playlists) {
      items.push({
        id: `pl-${pl.id}`,
        group: 'Çalma Listeleri',
        label: pl.name,
        sub: `${pl.trackCount} parça`,
        icon: 'playlist',
        run: () => void selectPlaylist(pl.id),
      });
    }

    for (const preset of [...BUILT_IN_PRESETS, ...customPresets]) {
      items.push({
        id: `theme-${preset.id}`,
        group: 'Temalar',
        label: `Tema: ${preset.name}`,
        icon: 'theme',
        run: () => applyPreset(preset.id),
      });
    }

    return items;
  }, [
    playlists,
    customPresets,
    macros,
    tactileSound,
    onToggleZen,
    onToggleStudio,
    setLayout,
    setSurface,
    setControls3D,
    setSleepTimer,
    selectPlaylist,
    applyPreset,
  ]);

  const queueTrackAlt = (t: Track) => () => {
    void addToQueue(t);
    usePlayerStore.getState().pushToast('Sıraya eklendi.', 'success');
  };

  const makeTrackItem = (t: Track, prefix: string, group: string): PaletteItem => ({
    id: `${prefix}-${t.id}`,
    group,
    label: t.name,
    sub: t.artist,
    icon: 'track',
    run: () => void playTrack(t),
    alt: queueTrackAlt(t),
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    const matches = (item: PaletteItem) =>
      item.label.toLocaleLowerCase('tr').includes(q) ||
      Boolean(item.sub && item.sub.toLocaleLowerCase('tr').includes(q)) ||
      item.group.toLocaleLowerCase('tr').includes(q);

    if (!q) {
      const recent: PaletteItem[] = historyEntries.slice(0, 5).map((entry) => ({
        id: `hs-${entry.track.id}-${entry.playedAt}`,
        group: 'Son Çalınanlar',
        label: entry.track.name,
        sub: entry.track.artist,
        icon: 'track',
        run: () => playFromHistory(entry),
        alt: () => queueFromHistory(entry),
      }));
      return [...recent, ...baseItems.slice(0, 14 - recent.length)];
    }

    const base = baseItems.filter(matches).slice(0, 8);

    const trackMatches = (t: Track, group: string) =>
      t.name.toLocaleLowerCase('tr').includes(q) ||
      Boolean(t.artist && t.artist.toLocaleLowerCase('tr').includes(q)) ||
      group.toLocaleLowerCase('tr').includes(q);

    const seen = new Set<string>();
    const libraryAll: PaletteItem[] = [];
    for (const t of [...activePlaylistTracks, ...likedTracks]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      if (trackMatches(t, 'Parçalar')) libraryAll.push(makeTrackItem(t, 'tr', 'Parçalar'));
    }
    const localAll: PaletteItem[] = [];
    for (const t of localTracks) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      if (trackMatches(t, 'Yerel Parçalar')) {
        localAll.push(makeTrackItem(t, 'lt', 'Yerel Parçalar'));
      }
    }
    const shownIds = new Set([...libraryAll, ...localAll].map((i) => i.id.slice(3)));
    const remote: PaletteItem[] = [];
    for (const t of remoteResults) {
      if (shownIds.has(t.id)) continue;
      shownIds.add(t.id);
      remote.push(makeTrackItem(t, 'rs', 'Spotify Arama'));
    }

    return [
      ...base,
      ...libraryAll.slice(0, 8),
      ...localAll.slice(0, 8),
      ...remote.slice(0, 8),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    baseItems,
    query,
    historyEntries,
    activePlaylistTracks,
    likedTracks,
    localTracks,
    remoteResults,
    playTrack,
    addToQueue,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    setActiveIdx((i) => Math.min(i, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

  const safeActiveIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  useEffect(() => {
    if (!activatedByKeyboard.current) return;
    activeItemRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [safeActiveIdx, filtered]);

  const groups = useMemo(() => {
    const out: { name: string; entries: { item: PaletteItem; idx: number }[] }[] = [];
    filtered.forEach((item, idx) => {
      const last = out[out.length - 1];
      if (last && last.name === item.group) last.entries.push({ item, idx });
      else out.push({ name: item.group, entries: [{ item, idx }] });
    });
    return out;
  }, [filtered]);

  const execute = (item: PaletteItem | undefined, useAlt = false) => {
    if (!item) return;
    onOpenChange(false);
    const fn = useAlt && item.alt ? item.alt : item.run;
    const onFail = () => usePlayerStore.getState().pushToast('Komut çalıştırılamadı.', 'error');
    try {
      void Promise.resolve(fn()).catch(onFail);
    } catch {
      onFail();
    }
  };

  const renderIcon = (icon: PaletteItem['icon']) => {
    switch (icon) {
      case 'playlist':
        return <ListMusic className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
      case 'track':
        return <Play className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
      case 'theme':
        return <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
      case 'timer':
        return <Moon className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
      case 'layout':
        return <LayoutGrid className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
      default:
        return <Maximize2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />;
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
        <Dialog.Content
          aria-modal="true"
          aria-label="Hızlı Komut Paleti"
          className="deck-panel deck-glow-border fixed top-[14%] left-1/2 z-50 w-[92vw] max-w-xl -translate-x-1/2 overflow-hidden shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">Hızlı Komut Paleti</Dialog.Title>
          <Dialog.Description className="sr-only">
            Parça, çalma listesi, tema veya eylem ara
          </Dialog.Description>

          <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg)]/45 px-4 py-3">
            <Command className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={filtered.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={filtered.length > 0 ? optionId(safeActiveIdx) : undefined}
              value={query}
              onChange={(e) => {
                activatedByKeyboard.current = true;
                setQuery(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  activatedByKeyboard.current = true;
                  setActiveIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  activatedByKeyboard.current = true;
                  setActiveIdx((i) =>
                    filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
                  );
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  execute(filtered[safeActiveIdx], e.shiftKey);
                }
              }}
              placeholder="Parça, liste, tema veya komut ara…"
              className="flex-1 bg-transparent text-sm text-[var(--color-text)] placeholder-[var(--color-muted)] outline-none"
            />
            <kbd className="hidden rounded bg-[var(--color-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-muted)] sm:inline">
              ESC
            </kbd>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Komut paletini kapat"
                className="rounded-md p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="max-h-[54vh] overflow-y-auto p-2">
            {filtered.length === 0 && remoteSearching ? (
              <div className="py-8 text-center text-xs text-[var(--color-muted)]">aranıyor…</div>
            ) : filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--color-muted)]">
                Eşleşen komut veya içerik bulunamadı.
              </div>
            ) : (
              <div id={listId} role="listbox" aria-label="Sonuçlar" className="flex flex-col gap-0.5">
                {groups.map((group, gIdx) => {
                  const headerId = `${uid}-grp-${gIdx}`;
                  return (
                    <div key={`${group.name}-${gIdx}`} role="group" aria-labelledby={headerId}>
                      <div
                        id={headerId}
                        className="px-3 pt-2 pb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]"
                      >
                        {group.name}
                        {group.name === 'Spotify Arama' && remoteSearching && (
                          <span className="ml-2 normal-case tracking-normal">aranıyor…</span>
                        )}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {group.entries.map(({ item, idx }) => (
                          <button
                            key={item.id}
                            ref={idx === safeActiveIdx ? activeItemRef : undefined}
                            type="button"
                            id={optionId(idx)}
                            role="option"
                            tabIndex={-1}
                            aria-selected={idx === safeActiveIdx}
                            onMouseEnter={() => {
                              activatedByKeyboard.current = false;
                              setActiveIdx(idx);
                            }}
                            onClick={(e) => execute(item, e.shiftKey)}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg border-l-2 px-3 py-2 text-left text-xs transition-colors ${
                              idx === safeActiveIdx
                                ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)] text-[var(--color-text)]'
                                : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-text)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              {renderIcon(item.icon)}
                              <span className="truncate font-medium">{item.label}</span>
                            </span>
                            {item.sub && (
                              <span className="shrink-0 font-mono text-[10px] text-[var(--color-muted)]">
                                {item.sub}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-bg)]/60 px-4 py-1.5 text-[10px] text-[var(--color-muted)]">
            <span className="flex items-center gap-2">
              <Disc3 className="h-3 w-3 text-[var(--color-accent)]" />
              <span>↑↓ gezin · Enter uygula · Shift+Enter sıraya ekle</span>
            </span>
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-3 w-3" />
              <Volume2 className="h-3 w-3" />
              <span>Ctrl + K</span>
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
