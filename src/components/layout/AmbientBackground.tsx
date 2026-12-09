import { useThemeStore } from '../../store/themeStore';
import { usePlayerStore } from '../../store/playerStore';
import { useZenPreferencesStore } from '../../store/zenPreferencesStore';
import { useStaticBackground } from '../../hooks/useMotion';
import { Component, createElement, type CSSProperties, lazy, Suspense, type ComponentProps, type ComponentType, type ErrorInfo, type LazyExoticComponent, type ReactNode } from 'react';
import { SHOWCASE_3D_MODES } from '../zen/showcase3DModes';
import type { ShaderBgMode } from './ShaderBackground';
import type { InteractiveBgMode } from './InteractiveCanvasBackground';

/** Delay before a failed background is retried (boundary state reset -> remount -> fresh import). */
export const BACKGROUND_RETRY_MS = 30_000;

/**
 * React.lazy caches a rejected import forever. This wrapper drops the cached lazy instance when the
 * import rejects, so the next mount re-runs the factory.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<C extends ComponentType<any>>(factory: () => Promise<{ default: C }>): C {
  let inst: LazyExoticComponent<C> | null = null;
  const Wrapper = (props: ComponentProps<C>) => {
    if (!inst) {
      inst = lazy(() =>
        factory().catch((err: unknown): never => {
          inst = null;
          throw err;
        })
      );
    }
    return createElement(inst as ComponentType<any>, props);
  };
  return Wrapper as unknown as C;
}

/** Swallows lazy-chunk/render failures of decorative backgrounds: renders nothing, warns, retries later. */
export class BackgroundErrorBoundary extends Component<{ children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.warn('[AmbientBackground] background failed to load', error, info.componentStack);
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.setState({ failed: false });
    }, BACKGROUND_RETRY_MS);
  }

  componentWillUnmount() {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const Ambient3DCanvas = lazyWithRetry(() =>
  import('./Ambient3DCanvas').then((m) => ({ default: m.Ambient3DCanvas }))
);
const ShaderBackground = lazyWithRetry(() =>
  import('./ShaderBackground').then((m) => ({ default: m.ShaderBackground }))
);
const InteractiveCanvasBackground = lazyWithRetry(() =>
  import('./InteractiveCanvasBackground').then((m) => ({ default: m.InteractiveCanvasBackground }))
);

const INTERACTIVE_MODES = new Set<InteractiveBgMode>([
  'threads',
  'magnetGrid',
  'constellation',
  'fluidTrail',
]);

const SHADER_MODES = new Set<ShaderBgMode>([
  'silkShader',
  'plasmaShader',
  'iridescentSea',
  'prismaticBurst',
  'voronoiCells',
  'topoFlow',
  'volumetricFog',
  'moireField',
  'eclipseCorona',
  'spiralInk',
  'sandRipples',
  'grainGradient',
]);

export function AmbientBackground({ zenMode = false }: { zenMode?: boolean }) {
  const mode = useThemeStore((s) => s.theme.surface.backgroundMode);
  const intensity = useThemeStore((s) => s.theme.surface.backgroundIntensity);
  const visualizerStyle = useThemeStore((s) => s.theme.layout.visualizerStyle);
  const balanceBackground = useZenPreferencesStore((s) => s.balanceBackground);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const staticBg = useStaticBackground();

  const is3DViz =
    visualizerStyle === 'sculpture3d' ||
    visualizerStyle === 'kineticRibbon' ||
    SHOWCASE_3D_MODES.has(visualizerStyle);
  const isZenBalanced = zenMode && balanceBackground && is3DViz;
  const effectiveIntensity = isZenBalanced ? intensity * 0.65 : intensity;

  const is3D = mode === 'orbs3d' || mode === 'wave3d' || mode === 'particles3d';
  const isInteractive = INTERACTIVE_MODES.has(mode as InteractiveBgMode);
  const isShader = SHADER_MODES.has(mode as ShaderBgMode);

  return (
    <>
      {mode !== 'solid' && effectiveIntensity > 0.01 && (
        <div
          aria-hidden="true"
          data-testid="ambient-bg-layer"
          data-zen-balanced={isZenBalanced ? 'true' : 'false'}
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-300"
          style={{ opacity: effectiveIntensity }}
        >
          <BackgroundErrorBoundary key={mode}>
            <Suspense fallback={null}>
              {isShader && <ShaderBackground mode={mode as ShaderBgMode} paused={staticBg} />}
              {isInteractive && <InteractiveCanvasBackground mode={mode as InteractiveBgMode} paused={staticBg} />}
              {is3D && <Ambient3DCanvas mode={mode} paused={staticBg} />}
            </Suspense>
          </BackgroundErrorBoundary>
      {mode === 'aurora' && (
        <>
          <div
            className={`deck-aurora-orb-1 absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full will-change-transform ${
              isPlaying ? 'deck-aurora-active' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle, color-mix(in srgb, var(--glow-color) 42%, transparent) 0%, transparent 70%)',
            }}
          />
          <div
            className={`deck-aurora-orb-2 absolute -right-24 -bottom-28 h-[560px] w-[560px] rounded-full will-change-transform ${
              isPlaying ? 'deck-aurora-active' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 34%, transparent) 0%, transparent 70%)',
            }}
          />
        </>
      )}

      {mode === 'dots' && (
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              'radial-gradient(color-mix(in srgb, var(--color-accent) 45%, var(--color-border)) 1.25px, transparent 1.25px)',
            backgroundSize: '22px 22px',
          }}
        />
      )}

      {mode === 'grid' && (
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              'linear-gradient(to right, color-mix(in srgb, var(--color-accent) 18%, var(--color-border)) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-accent) 18%, var(--color-border)) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      )}

      {mode === 'scanlines' && (
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, transparent 0px, transparent 2px, color-mix(in srgb, var(--color-accent) 14%, #000) 3px, transparent 4px)',
          }}
        />
      )}

      {mode === 'paper' && (
        <div aria-hidden="true" data-testid="paper-bg" className="h-full w-full">
          {/* Kâğıt dokusu body'dedir; burada yalnızca çok hafif köşe tramı */}
          <div
            className="ht-dots ht-fade absolute inset-0"
            style={
              {
                '--ht-size': '9px',
                '--ht-x': '100%',
                '--ht-y': '100%',
                '--ht-reach': '42%',
                '--ht-color': 'color-mix(in srgb, var(--color-accent-2) 55%, transparent)',
                opacity: 0.35,
              } as CSSProperties
            }
          />
          <div
            className="ht-dots ht-fade absolute inset-0"
            style={
              {
                '--ht-size': '11px',
                '--ht-x': '0%',
                '--ht-y': '0%',
                '--ht-reach': '30%',
                '--ht-color': 'color-mix(in srgb, var(--line, var(--ink)) 30%, transparent)',
                opacity: 0.25,
              } as CSSProperties
            }
          />
        </div>
      )}
        </div>
      )}

      {/* Theme-aware Zen depth veil when 3D showcase is active */}
      {isZenBalanced && (
        <div
          aria-hidden="true"
          data-testid="zen-bg-veil"
          className="pointer-events-none fixed inset-0 z-[1] transition-opacity duration-300"
          style={{ backgroundColor: 'var(--color-bg)', opacity: 0.24 }}
        />
      )}

      {/* Analog OLED Film Grain & Cinematic Vignette */}
      <div aria-hidden="true" className="deck-film-grain pointer-events-none fixed inset-0 z-[1]" />
      <div aria-hidden="true" className="deck-vignette pointer-events-none fixed inset-0 z-[1]" />
    </>
  );
}
