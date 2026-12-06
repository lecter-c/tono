import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useZenPreferencesStore } from '../../store/zenPreferencesStore';
import type { VisualizerStyle, ZenScale } from '../../types/theme';
import { AudioVisualizer } from '../player/AudioVisualizer';
import { DitherOledCanvas } from './DitherOledCanvas';
import { KineticRibbonCanvas } from './KineticRibbonCanvas';
import { Sculpture3DCanvas } from './Sculpture3DCanvas';
import { SHOWCASE_3D_MODES, Showcase3DCanvas, type Showcase3DMode } from './Showcase3DCanvas';
import { ZenScaleControl } from './ZenScaleControl';
import { computeZenVisualizerDimensions } from './zenLayoutMath';

interface ZenVisualizerViewportProps {
  zenScale: ZenScale;
  visualizerStyle: VisualizerStyle;
  chromeDimmed?: boolean;
  onScalePopoverOpenChange?: (open: boolean) => void;
}

export function ZenVisualizerViewport({
  zenScale,
  visualizerStyle,
  chromeDimmed = false,
  onScalePopoverOpenChange,
}: ZenVisualizerViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowEnabled = useThemeStore((s) => s.theme.glow.enabled);
  const userScale = useZenPreferencesStore((s) => s.scaleByMode[zenScale] ?? 1);

  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 680, h: 480 };
    return {
      w: zenScale === 'compact' ? 380 : Math.min(920, Math.round(window.innerWidth * 0.56)),
      h: zenScale === 'compact' ? 240 : Math.min(620, Math.round(window.innerHeight * 0.58)),
    };
  });

  const [draggingScale, setDraggingScale] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const [renderedStyle, setRenderedStyle] = useState<VisualizerStyle>(visualizerStyle);
  const [swapping, setSwapping] = useState(false);
  const swapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (visualizerStyle === renderedStyle) {
      setSwapping(false);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (swapTimerRef.current) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (reduced) {
      setRenderedStyle(visualizerStyle);
      setSwapping(false);
      return;
    }

    setSwapping(true);
    swapTimerRef.current = window.setTimeout(() => {
      setRenderedStyle(visualizerStyle);
      setSwapping(false);
      swapTimerRef.current = null;
    }, 120);

    return () => {
      if (swapTimerRef.current) {
        window.clearTimeout(swapTimerRef.current);
        swapTimerRef.current = null;
      }
    };
  }, [visualizerStyle, renderedStyle]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setContainerSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    measure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [zenScale]);

  const dims = computeZenVisualizerDimensions(
    containerSize.w,
    containerSize.h,
    zenScale,
    userScale
  );

  const isOff = renderedStyle === 'off';
  const haloSize = Math.round(Math.min(dims.width, dims.height) * 0.72);

  const renderVisualizer = () => {
    if (renderedStyle === 'off') {
      return (
        <div
          data-testid="zen-visualizer-off"
          className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--color-muted)]"
        >
          Görselleştirici Kapalı
        </div>
      );
    }
    if (renderedStyle === 'sculpture3d') {
      return <Sculpture3DCanvas width={dims.width} height={dims.height} />;
    }
    if (renderedStyle === 'kineticRibbon') {
      return (
        <KineticRibbonCanvas
          width={dims.width}
          height={dims.height}
          resetSignal={resetSignal}
        />
      );
    }
    if (renderedStyle === 'ditherOled') {
      return <DitherOledCanvas width={dims.width} height={dims.height} />;
    }
    if (SHOWCASE_3D_MODES.has(renderedStyle)) {
      return (
        <Showcase3DCanvas
          mode={renderedStyle as Showcase3DMode}
          width={dims.width}
          height={dims.height}
        />
      );
    }
    return <AudioVisualizer styleMode={renderedStyle} width={dims.width} height={dims.height} />;
  };

  return (
    <div
      ref={containerRef}
      data-testid="zen-visualizer-viewport"
      data-viz-width={dims.width}
      data-viz-height={dims.height}
      className="relative flex min-h-0 w-full flex-1 items-center justify-center"
    >
      {glowEnabled && !isOff && (
        <div
          aria-hidden="true"
          data-testid="zen-stage-halo"
          className="pointer-events-none absolute top-1/2 left-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-3xl transition-all duration-300"
          style={{
            width: `${haloSize}px`,
            height: `${haloSize}px`,
            background:
              'radial-gradient(circle, var(--color-accent) 0%, var(--color-accent-2, transparent) 55%, transparent 75%)',
          }}
        />
      )}

      <div
        data-swapping={swapping ? 'true' : 'false'}
        data-dragging={draggingScale ? 'true' : 'false'}
        className="tono-viz-stage flex items-center justify-center"
      >
        {renderVisualizer()}
      </div>

      {!isOff && (
        <div
          className={`absolute right-1 bottom-1 z-20 flex items-center gap-1.5 transition-opacity duration-500 ${
            chromeDimmed ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
          }`}
        >
          {renderedStyle === 'kineticRibbon' && (
            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              className="flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-2.5 py-1 text-[10px] text-[var(--color-muted)] backdrop-blur-md hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Açıyı Sıfırla</span>
            </button>
          )}
          <ZenScaleControl
            zenScale={zenScale}
            atScreenLimit={dims.atScreenLimit}
            onDraggingChange={setDraggingScale}
            onOpenChange={onScalePopoverOpenChange}
          />
        </div>
      )}
    </div>
  );
}
