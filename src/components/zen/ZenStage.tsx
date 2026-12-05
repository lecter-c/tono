import { Heart, Minimize2, Moon, SlidersHorizontal, Waves } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { AudioVisualizer } from '../player/AudioVisualizer';
import { Sculpture3DCanvas } from './Sculpture3DCanvas';
import { ProgressBar } from '../player/ProgressBar';
import { Transport3DCanvas } from '../deck3d/Transport3DCanvas';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { FocusTimerWidget } from '../ui/FocusTimerWidget';
import type { VisualizerStyle } from '../../types/theme';

interface ZenStageProps {
  onExitZen: () => void;
  onOpenStudio: () => void;
}

const VIZ_CYCLE: VisualizerStyle[] = ['bars', 'halo', 'wave', 'orbitRings', 'sculpture3d', 'off'];
const VIZ_LABELS: Record<VisualizerStyle, string> = {
  bars: 'Spektrum',
  halo: 'Halo',
  wave: 'Dalga',
  orbitRings: 'Ritim Halkası',
  sculpture3d: '3D Heykel',
  off: 'Kapalı',
};

export function ZenStage({ onExitZen, onOpenStudio }: ZenStageProps) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const toggleLike = usePlayerStore((s) => s.toggleLike);

  const visualizerStyle = useThemeStore((s) => s.theme.layout.visualizerStyle);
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

  return (
    <section
      data-testid="zen-stage"
      aria-label="Zen Sahne Modu"
      className="spatial-stage-transition relative z-10 flex h-full min-h-0 flex-1 flex-col items-center justify-between px-6 py-5"
    >
      {/* Minimal floating top-right Zen controls + Pomodoro Focus & Session Telemetry */}
      <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[var(--color-muted)]">
            ZEN SAHNE
          </span>
          <FocusTimerWidget />
        </div>
        <div className="flex items-center gap-2">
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

      {/* Centerpiece: Oversized Photo-Free Typography + Live 120fps Visualizer */}
      <div className="flex w-full max-w-3xl flex-col items-center gap-6 text-center">
        <div key={currentTrack?.id ?? 'zen-idle'} className="deck-kinetic-reveal space-y-2">
          <h1
            className="deck-dual-text deck-glow-text text-4xl tracking-tight sm:text-5xl md:text-6xl"
            style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
          >
            {currentTrack ? currentTrack.name : 'Sessizlik'}
          </h1>
          <p className="text-base tracking-wide text-[var(--color-muted)] sm:text-lg">
            {currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat'}
          </p>
        </div>

        {visualizerStyle === 'sculpture3d' ? (
          <Sculpture3DCanvas />
        ) : (
          <AudioVisualizer height={160} />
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
