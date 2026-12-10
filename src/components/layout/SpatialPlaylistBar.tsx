import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type WheelEvent } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, MoreHorizontal, RotateCcw, Search, X } from 'lucide-react';
import { useElementSize } from '../../hooks/useElementSize';
import { orderPlaylists } from '../../lib/playlistOrder';
import { playWheelTick } from '../../lib/tactileSound';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type PlaylistBarMode } from '../../store/uiPreferencesStore';
import { getCircularOffset, getRingCapacity, getStagePose, poseStyle } from './carouselGeometry';
import { useCarouselMotion } from './useCarouselMotion';
import { PlaylistContextMenu, type PlaylistMenuTarget } from './PlaylistContextMenu';
import { PlaylistLayoutPicker } from './PlaylistLayoutPicker';
import { PlaylistStageCard, type PlaylistCardVariant } from './PlaylistStageCard';
import { usePlaylistSource, type PlaylistCardItem } from './usePlaylistSource';
import { Sticker } from '../comic/Sticker';
import { SpeechBubble } from '../comic/SpeechBubble';
import { CoverPicker, type CoverTarget } from '../covers/CoverPicker';
import { useResolvedCover } from '../covers/useResolvedCover';
import { coverKeyFor } from '../../store/playlistCoverStore';

const VARIANTS: Record<PlaylistBarMode, PlaylistCardVariant> = { showcase: 'shelf', compact: 'small', leftFlow: 'edge', rightFlow: 'edge', ring: 'ring' };

function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.reduceMotion === 'true') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function toCoverTarget(item: PlaylistCardItem): CoverTarget {
  return { coverKey: coverKeyFor(item), name: item.name, imageUrl: item.imageUrl, spotifyId: item.kind === 'spotify' ? item.id : undefined };
}

/** Seçici açıkken kapak önizlemesi için çözümlenmiş mevcut kapak. */
function CoverPickerHost({ target, onClose }: { target: CoverTarget | null; onClose: () => void }) {
  const current = useResolvedCover(target?.coverKey ?? '', target);
  return <CoverPicker target={target} currentSrc={current} onClose={onClose} />;
}

export function SpatialPlaylistBar({ layout }: { layout?: PlaylistBarMode } = {}) {
  const { source, items } = usePlaylistSource();
  const playingContext = usePlayerStore((s) => s.playback.contextUri);
  const localLibraryEmpty = usePlayerStore((s) => s.localTracks.length === 0 && s.localPlaylists.length === 0);
  const carouselAnimation = useThemeStore((s) => s.theme.layout.carouselAnimation);
  const preferred = useUiPreferencesStore((s) => s.playlistBarMode);
  const setMode = useUiPreferencesStore((s) => s.setPlaylistBarMode);
  const pinnedIds = useUiPreferencesStore((s) => s.pinnedPlaylistIds);
  const togglePin = useUiPreferencesStore((s) => s.togglePinPlaylist);
  const orderMap = useUiPreferencesStore((s) => s.playlistOrder);
  const movePlaylist = useUiPreferencesStore((s) => s.movePlaylist);
  const resetPlaylistOrder = useUiPreferencesStore((s) => s.resetPlaylistOrder);
  const badges = useUiPreferencesStore((s) => s.playlistBadges);
  const setBadge = useUiPreferencesStore((s) => s.setPlaylistBadge);
  const mode = layout ?? preferred;
  const variant = VARIANTS[mode];
  const isRing = mode === 'ring';
  const isEdge = variant === 'edge';
  const axis = mode === 'leftFlow' ? 'left' : mode === 'rightFlow' ? 'right' : 'horizontal';
  const stage = useElementSize<HTMLDivElement>(1200, 320);
  const [focusIds, setFocusIds] = useState<Record<string, string>>({});
  const [queries, setQueries] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [menu, setMenu] = useState<PlaylistMenuTarget | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; side: 'before' | 'after' } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [coverTarget, setCoverTarget] = useState<CoverTarget | null>(null);
  const wheelDelta = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const navIntent = useRef<'key' | 'scroll' | null>(null);
  const refocusId = useRef<string | null>(null);
  const query = queries[source] ?? '';
  const savedOrder = orderMap[source];
  const arranged = useMemo(() => orderPlaylists(items, savedOrder ?? [], pinnedIds), [items, savedOrder, pinnedIds]);
  const ordered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    return q ? arranged.filter((p) => p.name.toLocaleLowerCase('tr').includes(q)) : arranged;
  }, [arranged, query]);
  const count = ordered.length;
  const focusedIndex = Math.max(0, ordered.findIndex((p) => p.id === focusIds[source]));
  const focused = ordered[focusedIndex];
  const slots = getRingCapacity(stage.width, count);
  const motionLayer = useCarouselMotion({ key: `${source}:${query}:${mode}`, count, focus: focusedIndex, slots, mode, animation: carouselAnimation, width: stage.width, height: stage.height });
  const canReorder = !isRing && !query;
  const arrangedIds = useMemo(() => arranged.map((p) => p.id), [arranged]);

  const findCard = (id: string | undefined) => (id ? Array.from(listRef.current?.querySelectorAll<HTMLElement>('[data-card-id]') ?? []).find((el) => el.dataset.cardId === id) : undefined);

  // Raf/Kenar: odak değişince kartı görünüme kaydır; klavye ile gelindiyse DOM odağını da taşı.
  useEffect(() => {
    if (isRing) { navIntent.current = null; return; }
    if (!navIntent.current) return;
    const el = findCard(focused?.id);
    if (el) {
      el.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      if (navIntent.current === 'key') el.focus({ preventScroll: true });
    }
    navIntent.current = null;
  }, [focused?.id, isRing]);
  // Açılan liste büyürken kenarda kalmasın: görünür alana getir (büyüme geçişi bitince de).
  const openedId = isRing ? undefined : ordered.find((p) => p.opened)?.id;
  useEffect(() => {
    if (!openedId) return;
    const reveal = () => findCard(openedId)?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    reveal();
    if (prefersReducedMotion()) return;
    const timer = window.setTimeout(reveal, 230);
    return () => window.clearTimeout(timer);
  }, [openedId]);
  // Taşıma sonrası React düğümü yeniden konumlandırabilir; odağı geri ver.
  useEffect(() => {
    if (!refocusId.current) return;
    const el = findCard(refocusId.current);
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
    el?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    refocusId.current = null;
  }, [arranged]);

  const step = (delta: number, how: 'key' | 'scroll' = 'scroll') => {
    if (count <= 1) return;
    const next = ordered[((focusedIndex + delta) % count + count) % count];
    navIntent.current = how;
    setFocusIds((old) => ({ ...old, [source]: next.id }));
    const { tactileSound, tactileVolume } = useUiPreferencesStore.getState();
    if (tactileSound) playWheelTick(tactileVolume);
  };
  const moveTo = (id: string, toIndex: number) => {
    const from = arrangedIds.indexOf(id);
    const to = Math.max(0, Math.min(arrangedIds.length - 1, toIndex));
    if (from < 0 || from === to) return;
    refocusId.current = id;
    movePlaylist(source, id, to, arrangedIds);
    const name = arranged[from]?.name ?? '';
    setAnnouncement(`${name}, ${to + 1}. sıraya taşındı`);
  };
  const onWheel = (e: WheelEvent<HTMLElement>) => {
    if (isEdge) return;
    if (!isRing) {
      if (listRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) listRef.current.scrollLeft += e.deltaY;
      return;
    }
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.sign(wheelDelta.current) !== Math.sign(delta)) wheelDelta.current = 0;
    wheelDelta.current += delta;
    if (Math.abs(wheelDelta.current) < 40) return;
    step(wheelDelta.current > 0 ? 1 : -1);
    wheelDelta.current = 0;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, [role="menu"]')) return;
    const forward = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const backward = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!forward && !backward) return;
    if (e.altKey) {
      const reorderKeys = isEdge ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
      if (!canReorder || !reorderKeys.includes(e.key)) return;
      e.preventDefault();
      const id = target.closest<HTMLElement>('[data-card-id]')?.dataset.cardId ?? focused?.id;
      if (id) moveTo(id, arrangedIds.indexOf(id) + (forward ? 1 : -1));
      return;
    }
    e.preventDefault();
    step(forward ? 1 : -1, isRing ? 'scroll' : 'key');
  };
  const sideFor = (e: DragEvent<HTMLElement>): 'before' | 'after' => {
    const rect = e.currentTarget.getBoundingClientRect();
    return isEdge ? (e.clientY > rect.top + rect.height / 2 ? 'after' : 'before') : (e.clientX > rect.left + rect.width / 2 ? 'after' : 'before');
  };
  const clearDrag = () => { setDragId(null); setDrop(null); };
  const dropOn = (overId: string, side: 'before' | 'after') => {
    if (dragId && dragId !== overId) {
      const from = arrangedIds.indexOf(dragId);
      let to = arrangedIds.indexOf(overId) + (side === 'after' ? 1 : 0);
      if (from < to) to -= 1;
      moveTo(dragId, to);
    }
    clearDrag();
  };

  return (
    <section data-testid="spatial-playlist-carousel" data-source={source}
      data-focused-id={focused?.id ?? ''} data-collapsed={source === 'local' && localLibraryEmpty ? 'true' : undefined} data-animation={carouselAnimation} data-bar-mode={mode} data-axis={axis}
      aria-label={source === 'local' ? 'Yerel Çalma Listeleri' : 'Çalma Listeleri'}
      onWheel={onWheel} className={`tono-playlist-stage tono-playlist-${mode}`} onKeyDown={onKeyDown}>
      <div className="tono-playlist-toolbar">
        <h2 className="tono-shelf-title">{source === 'local' ? 'YEREL' : 'LİSTELER'}</h2>
        <Sticker color="yellow" rotate={-2} comic className="tono-shelf-count">{count} LİSTE</Sticker>
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {savedOrder && savedOrder.length > 0 && <button type="button" aria-label="Sıralamayı sıfırla" title="Sıralamayı sıfırla" onClick={() => { resetPlaylistOrder(source); setAnnouncement('Sıralama sıfırlandı'); }} className="tono-stage-tool"><RotateCcw className="h-3.5 w-3.5" /></button>}
          <button type="button" aria-label="Çalma listesi bul" title="Liste bul" onClick={() => setFilterOpen((v) => !v)} className="tono-stage-tool"><Search className="h-3.5 w-3.5" /></button>
          <PlaylistLayoutPicker value={preferred} onChange={setMode} />
        </div>
      </div>
      {filterOpen && <div className="flex items-center gap-1 px-2 pb-1">
        <input aria-label="Çalma listesi ara" placeholder="Liste bul..." value={query} onChange={(e) => setQueries((old) => ({ ...old, [source]: e.target.value }))} className="uiverse-input min-w-0 flex-1 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs outline-none" />
        <button type="button" aria-label="Liste aramasını kapat" className="tono-stage-tool" onClick={() => { setQueries((old) => ({ ...old, [source]: '' })); setFilterOpen(false); }}><X className="h-3.5 w-3.5" /></button>
      </div>}
      <div ref={isRing ? stage.ref : undefined} className={`tono-playlist-cards ${isRing ? 'tono-playlist-ring-stage' : 'tono-playlist-scroll'}`}>
        {count === 0 ? <div className="tono-shelf-empty" data-testid="shelf-empty">
            <p className="tono-shelf-empty__title">{query ? 'EŞLEŞEN LİSTE YOK' : 'HENÜZ LİSTE YOK'}</p>
            {query && <button type="button" className="tono-shelf-empty__btn"
              onClick={() => setQueries((old) => ({ ...old, [source]: '' }))}>TEMİZLE</button>}
          </div> :
          isRing ? <div ref={motionLayer} className="tono-playlist-card-layer">
            {ordered.map((item, index) => {
              const offset = getCircularOffset(index, focusedIndex, count);
              // Yörüngede dolaşan kartlar için küçük bir önyükleme penceresi.
              if (Math.abs(offset) > Math.max(slots / 2 + 2, 5)) return null;
              const pose = getStagePose(offset, carouselAnimation, slots, stage.width, stage.height);
              const style: CSSProperties = { ...poseStyle(pose), left: '50%', top: '50%',
                visibility: pose.visible ? 'visible' : 'hidden', pointerEvents: pose.visible ? 'auto' : 'none' };
              return <PlaylistStageCard key={`${source}:${item.id}`} item={item} index={index} variant="ring"
                focused={offset === 0} playing={playingContext === item.uri} pinned={pinnedIds.includes(item.id)} style={style}
                onContextMenu={(x, y) => setMenu({ id: item.id, name: item.name, x, y, pinned: pinnedIds.includes(item.id), accent: badges[item.id]?.accent })}
                onOpen={() => { setFocusIds((old) => ({ ...old, [source]: item.id })); item.open(); }} />;
            })}
          </div> :
          <div ref={listRef} role="list" aria-label="Çalma listeleri" data-orientation={isEdge ? 'vertical' : 'horizontal'}
            className={`tono-shelf-list tono-shelf-${variant} tono-shelf-${mode}`}>
            {ordered.map((item, index) => (
              <div key={`${source}:${item.id}`} role="listitem" className="tono-pcard-slot" data-variant={variant}>
                <PlaylistStageCard item={item} index={index} variant={variant}
                  focused={item.id === focused?.id} playing={playingContext === item.uri} pinned={pinnedIds.includes(item.id)}
                  draggable={canReorder} dragging={dragId === item.id} dropSide={drop?.id === item.id ? drop.side : null}
                  onContextMenu={(x, y) => setMenu({ id: item.id, name: item.name, x, y, pinned: pinnedIds.includes(item.id), accent: badges[item.id]?.accent })}
                  onOpen={() => { setFocusIds((old) => ({ ...old, [source]: item.id })); item.open(); }}
                  onDragStart={(e) => { setDragId(item.id); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', item.id); } }}
                  onDragOver={(e) => {
                    if (!dragId) return;
                    e.preventDefault();
                    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                    const side = sideFor(e);
                    setDrop((old) => old && old.id === item.id && old.side === side ? old : { id: item.id, side });
                  }}
                  onDrop={(e) => { e.preventDefault(); dropOn(item.id, sideFor(e)); }}
                  onDragEnd={clearDrag} />
                <button type="button" className="tcv-edit" aria-label={`${item.name} kapağını değiştir`} title="Kapağı değiştir"
                  onClick={() => setCoverTarget(toCoverTarget(item))}><ImagePlus strokeWidth={2.5} aria-hidden="true" /></button>
                <button type="button" className="tcv-more" aria-label={`${item.name} işlemleri`} title="İşlemler" aria-haspopup="menu"
                  onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ id: item.id, name: item.name, x: r.left, y: r.bottom, pinned: pinnedIds.includes(item.id), accent: badges[item.id]?.accent }); }}><MoreHorizontal strokeWidth={2.5} aria-hidden="true" /></button>
              </div>
            ))}
            {!isEdge && count <= 6 && <div className="tono-shelf-hint" aria-hidden="true">
              <SpeechBubble tail="left" seed="shelf-hint">SAĞ TIK: KAPAK, RENK, SIRA</SpeechBubble>
            </div>}
          </div>}
      </div>
      {isRing && count > 1 && <div className="tono-playlist-navigation">
        <button type="button" aria-label="Önceki çalma listesi" className="tono-stage-tool" onClick={() => step(-1)}><ChevronLeft className="h-3.5 w-3.5" /></button>
        <span className="min-w-0 truncate text-[10px] text-[var(--color-muted)]">{focusedIndex + 1} / {count} · {focused?.name}</span>
        <button type="button" aria-label="Sonraki çalma listesi" className="tono-stage-tool" onClick={() => step(1)}><ChevronRight className="h-3.5 w-3.5" /></button>
        {focused && <button type="button" aria-label={`${focused.name} kapağını değiştir`} title="Kapağı değiştir" className="tono-stage-tool" onClick={() => setCoverTarget(toCoverTarget(focused))}><ImagePlus className="h-3.5 w-3.5" /></button>}
      </div>}
      <div role="status" aria-live="polite" className="sr-only">{announcement}</div>
      <PlaylistContextMenu target={menu} onClose={() => setMenu(null)}
        onTogglePin={togglePin}
        onMoveToStart={(id) => moveTo(id, 0)}
        onMoveToEnd={(id) => moveTo(id, arrangedIds.length - 1)}
        onChangeCover={(id) => { const item = items.find((p) => p.id === id); if (item) setCoverTarget(toCoverTarget(item)); }}
        onAccent={(id, accent) => setBadge(id, { glyph: badges[id]?.glyph ?? 'none', accent })} />
      <CoverPickerHost target={coverTarget} onClose={() => setCoverTarget(null)} />
    </section>
  );
}
