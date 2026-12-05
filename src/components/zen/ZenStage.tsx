import { useEffect, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Heart, Minimize2, Moon, RotateCcw, SlidersHorizontal, Waves } from 'lucide-react';
import { VIZ_CYCLE_LIST, VIZ_LABELS_MAP, VISUALIZER_CATALOG } from '../../data/visualizerCatalog';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { AudioVisualizer } from '../player/AudioVisualizer';
import { DitherOledCanvas } from './DitherOledCanvas';
import { KineticRibbonCanvas } from './KineticRibbonCanvas';
import { Sculpture3DCanvas } from './Sculpture3DCanvas';
import { SHOWCASE_3D_MODES, Showcase3DCanvas, type Showcase3DMode } from './Showcase3DCanvas';
import { ProgressBar } from '../player/ProgressBar';
import { PlayerEngineHost } from '../player/PlayerEngineHost';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { FocusTimerWidget } from '../ui/FocusTimerWidget';
import type { ZenScale } from '../../types/theme';

interface ZenStageProps {
  onExitZen: () => void;
  onOpenStudio: () => void;
}

const ZEN_SCALE_OPTIONS: Array<{ value: ZenScale; label: string }> = [
  { value: 'compact', label: 'Odak' },
  { value: 'stage', label: 'Vitrin' },
  { value: 'panoramic', label: 'Sinema' },
];

export function ZenStage({ onExitZen, onOpenStudio }: ZenStageProps) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const toggleLike = usePlayerStore((s) => s.toggleLike);

  const visualizerStyle = useThemeStore((s) => s.theme.layout.visualizerStyle);
  const zenScale = useThemeStore((s) => s.theme.layout.zenScale);
  const setLayout = useThemeStore((s) => s.setLayout);

  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;
  const remainingMin = sleepTimerEndsAt
    ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60_000))
    : null;

  const [resetSignal, setResetSignal] = useState(0);
  const [chromeDimmed, setChromeDimmed] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (zenScale !== 'panoramic') {
      setChromeDimmed(false);
      return;
    }
    const wake = () => {
      setChromeDimmed(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setChromeDimmed(true), 3000);
    };
    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [zenScale]);

  const cycleVisualizer = () => {
    const idx = VIZ_CYCLE_LIST.indexOf(visualizerStyle);
    const next = VIZ_CYCLE_LIST[(idx + 1) % VIZ_CYCLE_LIST.length];
    setLayout({ visualizerStyle: next });
  };

  const vizHeight = zenScale === 'compact' ? 110 : zenScale === 'panoramic' ? 280 : 210;

  const renderVisualizer = (h: number) => {
    if (visualizerStyle === 'sculpture3d') return <Sculpture3DCanvas />;
    if (visualizerStyle === 'kineticRibbon') {
      return <KineticRibbonCanvas height={h} resetSignal={resetSignal} />;
    }
    if (visualizerStyle === 'ditherOled') {
      return <DitherOledCanvas height={h} />;
    }
    if (SHOWCASE_3D_MODES.has(visualizerStyle)) {
      return <Showcase3DCanvas mode={visualizerStyle as Showcase3DMode} height={h} />;
    }
    return <AudioVisualizer height={h} />;
  };

  const trackActions = currentTrack && (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={isSaved ? 'Beğenmekten vazgeç' : 'Beğen'}
        onClick={() => void toggleLike(currentTrack)}
        className={`uiverse-btn flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 ${
          isSaved ? 'deck-glow-border text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
        }`}
      >
        <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
      </button>
      <AddToPlaylistPopover track={currentTrack} />
    </div>
  );

  return (
    <section
      data-testid="zen-stage"
      data-zen-scale={zenScale}
      aria-label="Zen Sahne Modu"
      className="spatial-stage-transition relative z-10 flex h-full min-h-0 flex-1 flex-col items-center justify-between overflow-y-auto px-4 py-3 sm:px-6 sm:py-4"
    >
      <div
        className={`flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 transition-opacity duration-500 ${
          chromeDimmed ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--color-muted)]">
            ZEN · {ZEN_SCALE_OPTIONS.find((o) => o.value === zenScale)?.label}
          </span>
          {zenScale !== 'compact' && <FocusTimerWidget />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/70 p-0.5 text-[11px] sm:flex">
            {ZEN_SCALE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLayout({ zenScale: opt.value })}
                className={`rounded-full px-2.5 py-0.5 transition-colors ${
                  zenScale === opt.value
                    ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {remainingMin !== null && (
            <button
              type="button"
              onClick={() => setSleepTimer(null)}
              title="Uyku zamanlayıcısını iptal et"
              className="uiverse-btn flex items-center gap-1.5 rounded-full border border-[var(--color-accent)] bg-[var(--color-surface)]/80 px-2.5 py-1 text-xs text-[var(--color-accent)]"
            >
              <Moon className="h-3 w-3" />
              <span className="tabular-nums">{remainingMin} dk</span>
            </button>
          )}
          <Popover.Root>
            <Popover.Trigger asChild>
              <button
                type="button"
                onDoubleClick={cycleVisualizer}
                title="Görselleştirici stilini değiştir (V)"
                className="uiverse-btn flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1 text-xs text-[var(--color-text)]"
              >
                <Waves className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                <span>{VIZ_LABELS_MAP[visualizerStyle] ?? 'Spektrum'}</span>
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content sideOffset={8} align="end" className="deck-panel z-50 max-h-[60vh] w-72 overflow-y-auto p-2.5 shadow-2xl outline-none">
                <div className="mb-1.5 px-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                  Vitrin & Görselleştiriciler
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {VISUALIZER_CATALOG.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLayout({ visualizerStyle: item.id })}
                      className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        visualizerStyle === item.id
                          ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                          : 'text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]/60'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="text-[10px] text-[var(--color-muted)]">{item.category.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <button
            type="button"
            onClick={onOpenStudio}
            aria-label="Özelleştir"
            title="Özelleştir (C)"
            className="uiverse-btn flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 text-[var(--color-accent)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onExitZen}
            aria-label="Zen modundan çık"
            title="Zen modundan çık (Z / Esc)"
            className="uiverse-btn flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1 text-xs text-[var(--color-text)]"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Çık</span>
            <kbd className="font-mono text-[10px] text-[var(--color-muted)]">Z</kbd>
          </button>
        </div>
      </div>

      {/* 3 GENUINELY DISTINCT COMPOSITIONS */}
      {zenScale === 'compact' && (
        <div
          data-testid="zen-layout-focus"
          className="grid min-h-0 w-full max-w-4xl flex-1 grid-cols-1 items-center gap-4 py-3 md:grid-cols-2"
        >
          <div className="deck-panel flex flex-col justify-between gap-3 p-4">
            <div key={currentTrack?.id ?? 'zen-focus'} className="deck-kinetic-reveal space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-accent)]">
                Odak Monitörü
              </div>
              <h1 className="deck-dual-text line-clamp-2 text-2xl font-semibold tracking-tight">
                {currentTrack ? currentTrack.name : 'Sessizlik'}
              </h1>
              <p className="truncate text-xs text-[var(--color-muted)]">
                {currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat'}
              </p>
            </div>
            <DitherOledCanvas height={96} pixelSize={4} />
            <div className="flex items-center justify-between pt-1">
              {trackActions}
              <span className="font-mono text-[10px] text-[var(--color-muted)]">DITHER OLED</span>
            </div>
          </div>

          <div className="deck-panel flex flex-col items-center justify-between gap-3 p-4">
            <div className="flex w-full items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--color-muted)]">
                Çalışma Zamanlayıcısı
              </span>
              <FocusTimerWidget />
            </div>
            <div className="flex w-full items-center justify-center">
              {renderVisualizer(vizHeight)}
            </div>
          </div>
        </div>
      )}

      {zenScale === 'stage' && (
        <div
          data-testid="zen-layout-showcase"
          className="grid min-h-0 w-full max-w-6xl flex-1 grid-cols-1 items-center gap-6 py-2 lg:grid-cols-12"
        >
          <div className="flex flex-col items-start gap-4 text-left lg:col-span-5">
            <div key={currentTrack?.id ?? 'zen-stage'} className="deck-kinetic-reveal space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[var(--color-accent)]">
                Şimdi Çalıyor
              </span>
              <h1
                className="deck-dual-text deck-glow-text line-clamp-2 text-[clamp(2rem,4vw,3.6rem)] leading-tight tracking-tight"
                style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
              >
                {currentTrack ? currentTrack.name : 'Sessizlik'}
              </h1>
              <p className="truncate text-base text-[var(--color-muted)]">
                {currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat'}
              </p>
            </div>
            {trackActions}
          </div>

          <div className="relative flex flex-col items-center justify-center lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, var(--color-accent) 0%, var(--color-accent-2, transparent) 55%, transparent 75%)',
              }}
            />
            {renderVisualizer(vizHeight)}
            {visualizerStyle === 'kineticRibbon' && (
              <button
                type="button"
                onClick={() => setResetSignal((n) => n + 1)}
                className="mt-1 flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/70 px-2.5 py-0.5 text-[10px] text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Açıyı Sıfırla</span>
              </button>
            )}
          </div>
        </div>
      )}

      {zenScale === 'panoramic' && (
        <div
          data-testid="zen-layout-cinema"
          className="relative flex min-h-0 w-full max-w-6xl flex-1 flex-col items-center justify-center py-2"
        >
          <div className="flex w-full flex-1 items-center justify-center">
            {renderVisualizer(vizHeight)}
          </div>
          <div className="flex w-full items-end justify-between gap-4 pb-2">
            <div key={currentTrack?.id ?? 'zen-cinema'} className="deck-kinetic-reveal min-w-0 text-left">
              <h1 className="deck-dual-text deck-glow-text line-clamp-1 text-[clamp(1.75rem,3.6vw,3rem)] font-semibold tracking-tight">
                {currentTrack ? currentTrack.name : 'Sessizlik'}
              </h1>
              <p className="truncate text-sm text-[var(--color-muted)]">
                {currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat'}
              </p>
            </div>
            {trackActions}
          </div>
        </div>
      )}

      {/* Bottom Floating Zen Transport Deck */}
      <div
        className={`deck-panel flex w-full shrink-0 flex-col items-center gap-2 px-6 py-3 transition-opacity duration-500 ${
          zenScale === 'compact' ? 'max-w-2xl' : 'max-w-3xl'
        } ${chromeDimmed ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'}`}
      >
        <ProgressBar />
        <PlayerEngineHost />
      </div>
    </section>
  );
}
