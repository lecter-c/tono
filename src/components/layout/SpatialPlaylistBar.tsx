import { useMemo, useRef, useState, type CSSProperties, type WheelEvent } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useElementSize } from '../../hooks/useElementSize';
import { playWheelTick } from '../../lib/tactileSound';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { PLAYLIST_LAYOUT_OPTIONS, useUiPreferencesStore, type PlaylistBarMode } from '../../store/uiPreferencesStore';
import { getCircularOffset, getFlowPose, getRingCapacity, getRingPose, poseStyle } from './carouselGeometry';
import { useCarouselMotion } from './useCarouselMotion';
import { PlaylistStageCard } from './PlaylistStageCard';
import { usePlaylistSource } from './usePlaylistSource';

export function SpatialPlaylistBar({ layout }: { layout?: PlaylistBarMode } = {}) {
  const { source, items } = usePlaylistSource();
  const playingContext = usePlayerStore((s) => s.playback.contextUri);
  const carouselAnimation = useThemeStore((s) => s.theme.layout.carouselAnimation);
  const preferred = useUiPreferencesStore((s) => s.playlistBarMode);
  const setMode = useUiPreferencesStore((s) => s.setPlaylistBarMode);
  const pinnedIds = useUiPreferencesStore((s) => s.pinnedPlaylistIds);
  const togglePin = useUiPreferencesStore((s) => s.togglePinPlaylist);
  const mode = layout ?? preferred;
  const compact = mode === 'compact';
  const axis = mode === 'leftFlow' ? 'left' : mode === 'rightFlow' ? 'right' : 'horizontal';
  const stage = useElementSize<HTMLDivElement>(mode.endsWith('Flow') ? 300 : 1200, mode === 'ring' ? 320 : mode.endsWith('Flow') ? 640 : 150);
  const [focusIds, setFocusIds] = useState<Record<string, string>>({});
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const wheelDelta = useRef(0);
  const chipRow = useRef<HTMLDivElement>(null);
  const query = queries[source] ?? '';
  const ordered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    const pins = new Set(pinnedIds);
    const filtered = items.filter((p) => !q || p.name.toLocaleLowerCase('tr').includes(q));
    return [...filtered.filter((p) => pins.has(p.id)), ...filtered.filter((p) => !pins.has(p.id))];
  }, [items, query, pinnedIds]);
  const count = ordered.length;
  const focusedIndex = Math.max(0, ordered.findIndex((p) => p.id === focusIds[source]));
  const focused = ordered[focusedIndex];
  const slots = getRingCapacity(stage.width, count);
  const motionLayer = useCarouselMotion({ key: `${source}:${query}:${mode}`, count, focus: focusedIndex, slots, mode, animation: carouselAnimation, width: stage.width, height: stage.height });
  const step = (delta: number) => {
    if (count <= 1) return;
    const next = ordered[((focusedIndex + delta) % count + count) % count];
    setFocusIds((old) => ({ ...old, [source]: next.id }));
    const { tactileSound, tactileVolume } = useThemeStore.getState().theme.controls3D;
    if (tactileSound) playWheelTick(tactileVolume);
  };
  const onWheel = (e: WheelEvent<HTMLElement>) => {
    if (compact) {
      if (chipRow.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) chipRow.current.scrollLeft += e.deltaY;
      return;
    }
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.sign(wheelDelta.current) !== Math.sign(delta)) wheelDelta.current = 0;
    wheelDelta.current += delta;
    if (Math.abs(wheelDelta.current) < 40) return;
    step(wheelDelta.current > 0 ? 1 : -1);
    wheelDelta.current = 0;
  };

  return (
    <section data-testid="spatial-playlist-carousel" data-source={source}
      data-focused-id={focused?.id ?? ''} data-animation={carouselAnimation} data-bar-mode={mode} data-axis={axis}
      aria-label={source === 'local' ? 'Yerel Çalma Listesi Çarkı' : '3D Çalma Listesi Çarkı'}
      onWheel={onWheel} className={`tono-playlist-stage tono-playlist-${mode}`}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest('input, select')) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
      }}>
      <div className="tono-playlist-toolbar">
        <span className="tono-meta-label truncate">{source === 'local' ? 'Yerel Listeler' : 'Çalma Listeleri'}</span>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <button type="button" aria-label="Çalma listesi bul" title="Liste bul" onClick={() => setFilterOpen((v) => !v)} className="tono-stage-tool"><Search className="h-3.5 w-3.5" /></button>
          <select aria-label="Liste yerleşimi" value={preferred} onChange={(e) => setMode(e.target.value as PlaylistBarMode)} className="tono-stage-select">
            {PLAYLIST_LAYOUT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      </div>
      {filterOpen && <div className="flex items-center gap-1 px-2 pb-1">
        <input aria-label="Çalma listesi ara" placeholder="Liste bul..." value={query} onChange={(e) => setQueries((old) => ({ ...old, [source]: e.target.value }))} className="uiverse-input min-w-0 flex-1 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs outline-none" />
        <button type="button" aria-label="Liste aramasını kapat" className="tono-stage-tool" onClick={() => { setQueries((old) => ({ ...old, [source]: '' })); setFilterOpen(false); }}><X className="h-3.5 w-3.5" /></button>
      </div>}
      <div ref={stage.ref} className={`tono-playlist-cards ${compact ? 'tono-playlist-scroll' : ''}`}>
        {count === 0 ? <p className="m-auto px-4 text-center text-xs text-[var(--color-muted)]">{query ? 'Eşleşen liste bulunamadı.' : 'Henüz çalma listesi yok.'}</p> :
          <div ref={compact ? chipRow : motionLayer} className={compact ? 'tono-playlist-chip-row' : 'tono-playlist-card-layer'}>
            {ordered.map((item, index) => {
              const offset = getCircularOffset(index, focusedIndex, count);
              let style: CSSProperties | undefined;
              if (!compact) {
                // Keep a small overscan window mounted while cards traverse the orbit.
                if (Math.abs(offset) > (mode === 'ring' ? slots / 2 + 2 : 5)) return null;
                const pose = mode === 'ring'
                  ? getRingPose(offset, slots, stage.width, stage.height)
                  : getFlowPose(offset, carouselAnimation, stage.width, stage.height, axis);
                style = { ...poseStyle(pose), left: '50%', top: '50%',
                  visibility: pose.visible ? 'visible' : 'hidden', pointerEvents: pose.visible ? 'auto' : 'none' };
              }
              return <PlaylistStageCard key={`${source}:${item.id}`} item={item} index={index}
                focused={offset === 0} playing={playingContext === item.uri} pinned={pinnedIds.includes(item.id)} compact={compact} style={style}
                onPin={() => togglePin(item.id)} onOpen={() => {
                  setFocusIds((old) => ({ ...old, [source]: item.id }));
                  item.open();
                }} />;
            })}
          </div>}
      </div>
      {!compact && count > 1 && <div className="tono-playlist-navigation">
        <button type="button" aria-label="Önceki çalma listesi" className="tono-stage-tool" onClick={() => step(-1)}><ChevronLeft className="h-3.5 w-3.5" /></button>
        <span className="min-w-0 truncate text-[10px] text-[var(--color-muted)]" aria-live="polite">{focusedIndex + 1} / {count} · {focused?.name}</span>
        <button type="button" aria-label="Sonraki çalma listesi" className="tono-stage-tool" onClick={() => step(1)}><ChevronRight className="h-3.5 w-3.5" /></button>
      </div>}
    </section>
  );
}
