import { Heart, Minimize2, Moon, SlidersHorizontal, Waves } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { AudioVisualizer } from '../player/AudioVisualizer';
import { KineticRibbonCanvas } from './KineticRibbonCanvas';
import { Sculpture3DCanvas } from './Sculpture3DCanvas';
import { ProgressBar } from '../player/ProgressBar';
import { Transport3DCanvas } from '../deck3d/Transport3DCanvas';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { FocusTimerWidget } from '../ui/FocusTimerWidget';
import type { VisualizerStyle, ZenScale } from '../../types/theme';

interface ZenStageProps {
  onExitZen: () => void;
  onOpenStudio: () => void;
}

const VIZ_CYCLE: VisualizerStyle[] = [
  'bars',
  'halo',
  'wave',
  'orbitRings',
  'kineticRibbon',
  'sculpture3d',
  'off',
];
const VIZ_LABELS: Record<VisualizerStyle, string> = {
  bars: 'Spektrum',
  halo: 'Halo',
  wave: 'Dalga',
  orbitRings: 'Ritim Halkası',
  kineticRibbon: 'Kinetik Şerit',
  sculpture3d: '3D Heykel',
  off: 'Kapalı',
};

const ZEN_SCALE_OPTIONS: Array<{ value: ZenScale; label: string }> = [
  { value: 'compact', label: 'Kompakt' },
  { value: 'stage', label: 'Sahne' },
  { value: 'panoramic', label: 'Panoramik' },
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

  const cycleVisualizer = () => {
    const idx = VIZ_CYCLE.indexOf(visualizerStyle);
    const next = VIZ_CYCLE[(idx + 1) % VIZ_CYCLE.length];
    setLayout({ visualizerStyle: next });
  };

  const vizHeight = zenScale === 'compact' ? 130 : zenScale === 'panoramic' ? 250 : 190;
  const titleSizeClass =
    zenScale === 'compact'
      ? 'text-[clamp(1.6rem,3.4vw,2.75rem)]'
      : zenScale === 'panoramic'
        ? 'text-[clamp(2.4rem,6vw,4.75rem)]'
        : 'text-[clamp(2rem,4.6vw,3.75rem)]';

  return (
    <section
      data-testid="zen-stage"
      data-zen-scale={zenScale}
      aria-label="Zen Sahne Modu"
      className="spatial-stage-transition relative z-10 flex h-full min-h-0 flex-1 flex-col items-center justify-between px-6 py-4"
    >
      {/* Minimal floating top-right Zen controls + Scale selector + Focus Timer */}
      <div className="flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--color-muted)]">
            ZEN SAHNE
          </span>
          <FocusTimerWidget />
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
          <button
            type="button"
            onClick={cycleVisualizer}
            title="Görselleştirici stilini değiştir"
            className="uiverse-btn flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1 text-xs text-[var(--color-text)]"
          >
            <Waves className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>{VIZ_LABELS[visualizerStyle]}</span>
          </button>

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

      {/* Centerpiece: Adaptive Photo-Free Typography + Ambient Center Glow + Live Visualizer */}
      <div className="relative flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-center gap-4 py-2 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, var(--color-accent) 0%, var(--color-accent-2, transparent) 55%, transparent 75%)',
          }}
        />
        <div key={currentTrack?.id ?? 'zen-idle'} className="deck-kinetic-reveal max-w-3xl space-y-1.5 px-2">
          <h1
            className={`deck-dual-text deck-glow-text line-clamp-2 leading-tight tracking-tight ${titleSizeClass}`}
            style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
          >
            {currentTrack ? currentTrack.name : 'Sessizlik'}
          </h1>
          <p className="truncate text-sm tracking-wide text-[var(--color-muted)] sm:text-base">
            {currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat'}
          </p>
        </div>

        {visualizerStyle === 'sculpture3d' ? (
          <Sculpture3DCanvas />
        ) : visualizerStyle === 'kineticRibbon' ? (
          <KineticRibbonCanvas height={vizHeight} />
        ) : (
          <AudioVisualizer height={vizHeight} />
        )}

        {currentTrack && (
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
        )}
      </div>

      {/* Bottom Floating Zen Transport Deck */}
      <div className="deck-panel flex w-full max-w-3xl flex-col items-center gap-2 px-6 py-3">
        <ProgressBar />
        <Transport3DCanvas />
      </div>
    </section>
  );
}
