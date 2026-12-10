import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Command,
  Disc3,
  Eye,
  LayoutGrid,
  ListMusic,
  Moon,
  Palette,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
  Workflow,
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
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import type { Track } from '../../types/spotify';
import { SpeechBubble } from '../comic';
import '../../styles/comic-modals.css';
import '../../styles/comic-studio.css';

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
  icon:
    | 'track'
    | 'playlist'
    | 'theme'
    | 'action'
    | 'timer'
    | 'layout'
    | 'zen'
    | 'studio'
    | 'sound-on'
    | 'sound-off'
    | 'visualizer'
    | 'workflow'
    | 'background';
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
  const [narrow, setNarrow] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 600px)').matches
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 600px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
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
  const tactileSound = useUiPreferencesStore((s) => s.tactileSound);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);
  const setTactileSound = useUiPreferencesStore((s) => s.setTactileSound);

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
        icon: 'zen',
        run: () => onToggleZen(),
      },
      {
        id: 'act-studio',
        group: 'Hızlı Eylemler',
        label: 'Özelleştirme Stüdyosunu Aç / Kapat',
        sub: 'C',
        icon: 'studio',
        run: () => onToggleStudio(),
      },
      {
        id: 'act-tactile',
        group: 'Hızlı Eylemler',
        label: tactileSound ? 'Tuş Seslerini Kapat' : 'Tuş Seslerini Aç',
        icon: tactileSound ? 'sound-off' : 'sound-on',
        run: () => setTactileSound(!tactileSound),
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
        icon: 'visualizer',
        run: () => setLayout({ visualizerStyle: 'sculpture3d' }),
      },
      {
        id: 'act-bg-speed',
        group: 'Arka Plan',
        label: 'Arka Plan: Hız Çizgileri',
        icon: 'background',
        run: () => setSurface({ backgroundMode: 'speedLines' }),
      },
      {
        id: 'act-bg-kraft',
        group: 'Arka Plan',
        label: 'Arka Plan: Kraft Karton',
        icon: 'background',
        run: () => setSurface({ backgroundMode: 'kraft' }),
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
        icon: 'workflow',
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
    setTactileSound,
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
    const p = { className: 'tm-pal__icon', strokeWidth: 2.5, size: 16 } as const;
    switch (icon) {
      case 'playlist':
        return <ListMusic {...p} />;
      case 'track':
        return <Play {...p} />;
      case 'theme':
        return <Palette {...p} />;
      case 'timer':
        return <Moon {...p} />;
      case 'layout':
        return <LayoutGrid {...p} />;
      case 'zen':
        return <Eye {...p} />;
      case 'studio':
        return <SlidersHorizontal {...p} />;
      case 'sound-on':
        return <Volume2 {...p} />;
      case 'sound-off':
        return <VolumeX {...p} />;
      case 'visualizer':
        return <Waves {...p} />;
      case 'workflow':
        return <Workflow {...p} />;
      case 'background':
      default:
        return <Sparkles {...p} />;
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="tm-overlay tm-overlay--pal fixed inset-0 z-50" />
        <Dialog.Content
          aria-modal="true"
          aria-label="Hızlı Komut Paleti"
          className="tm-modal tm-palette fixed z-50 outline-none"
        >
          <Dialog.Title className="sr-only">Hızlı Komut Paleti</Dialog.Title>
          <Dialog.Description className="sr-only">
            Parça, çalma listesi, tema veya eylem ara
          </Dialog.Description>

          <div className="tm-pal__bar">
            <span className="tm-pal__mark" aria-hidden="true"><Command strokeWidth={3} /></span>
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
              placeholder={narrow ? 'Komut ara…' : 'Parça, liste, tema veya komut ara…'}
              className="tm-pal__input"
            />
            <kbd className="tm-kbd hidden sm:inline-flex">
              ESC
            </kbd>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Komut paletini kapat"
                className="tm-close"
              >
                <X strokeWidth={3} />
              </button>
            </Dialog.Close>
          </div>

          <div className="tm-pal__list">
            {filtered.length === 0 && remoteSearching ? (
              <div className="tm-pal__note">aranıyor…</div>
            ) : filtered.length === 0 ? (
              <div className="tm-pal__empty">
                <SpeechBubble seed="palette-empty" tail="bottom">
                  <span className="tm-pal__empty-text">
                    Eşleşen komut veya içerik bulunamadı.
                    <span className="tm-pal__empty-sub">Başka bir kelime dene!</span>
                  </span>
                </SpeechBubble>
              </div>
            ) : (
              <div id={listId} role="listbox" aria-label="Sonuçlar" className="flex flex-col gap-1">
                {groups.map((group, gIdx) => {
                  const headerId = `${uid}-grp-${gIdx}`;
                  return (
                    <div key={`${group.name}-${gIdx}`} role="group" aria-labelledby={headerId}>
                      <div
                        id={headerId}
                        className="tm-pal__group"
                      >
                        <span className="comic-kicker">{group.name}</span>
                        {group.name === 'Spotify Arama' && remoteSearching && (
                          <span className="tm-pal__searching">aranıyor…</span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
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
                            className="tm-pal__item"
                          >
                            <span className="tm-pal__label">
                              {renderIcon(item.icon)}
                              <span className="tm-pal__text">{item.label}</span>
                            </span>
                            {item.sub &&
                              (item.sub.length <= 2 ? (
                                <kbd className="tm-kbd">{item.sub}</kbd>
                              ) : (
                                <span className="tm-pal__sub">{item.sub}</span>
                              ))}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="tm-pal__foot">
            <span className="tm-pal__hints">
              <Disc3 className="h-3 w-3" />
              <span>↑↓ gezin · Enter uygula · Shift+Enter sıraya ekle</span>
            </span>
            <span className="tm-pal__hints">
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
