import { useThemeStore } from '../../store/themeStore';
import { useZenPreferencesStore } from '../../store/zenPreferencesStore';
import { useStaticBackground } from '../../hooks/useMotion';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PaperBackground } from './PaperBackground';
import { SHOWCASE_3D_MODES } from '../zen/showcase3DModes';
import { resolveBackgroundMode } from '../../lib/backgroundModes';

/** Delay before a failed background is retried (boundary state reset -> remount). */
export const BACKGROUND_RETRY_MS = 30_000;

/** Swallows render failures of decorative backgrounds: renders nothing, warns, retries later. */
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

export function AmbientBackground({ zenMode = false }: { zenMode?: boolean }) {
  const rawMode = useThemeStore((s) => s.theme.surface.backgroundMode);
  // Eski (shader/3B/klasik) kayıtlı modlar en yakın kâğıt moduna çözülür.
  const mode = resolveBackgroundMode(rawMode) ?? 'paper';
  const intensity = useThemeStore((s) => s.theme.surface.backgroundIntensity);
  const visualizerStyle = useThemeStore((s) => s.theme.layout.visualizerStyle);
  const balanceBackground = useZenPreferencesStore((s) => s.balanceBackground);
  const staticBg = useStaticBackground();

  const is3DViz =
    visualizerStyle === 'sculpture3d' ||
    visualizerStyle === 'kineticRibbon' ||
    SHOWCASE_3D_MODES.has(visualizerStyle);
  const isZenBalanced = zenMode && balanceBackground && is3DViz;
  const effectiveIntensity = isZenBalanced ? intensity * 0.65 : intensity;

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
            <PaperBackground mode={mode} paused={staticBg} />
          </BackgroundErrorBoundary>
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
