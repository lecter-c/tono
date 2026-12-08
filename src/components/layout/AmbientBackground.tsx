import { useThemeStore } from '../../store/themeStore';
import { usePlayerStore } from '../../store/playerStore';
import { useZenPreferencesStore } from '../../store/zenPreferencesStore';
import { useStaticBackground } from '../../hooks/useMotion';
import { SHOWCASE_3D_MODES } from '../zen/Showcase3DCanvas';
import { Ambient3DCanvas } from './Ambient3DCanvas';
import { ShaderBackground, type ShaderBgMode } from './ShaderBackground';
import {
  InteractiveCanvasBackground,
  type InteractiveBgMode,
} from './InteractiveCanvasBackground';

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
          {isShader && <ShaderBackground mode={mode as ShaderBgMode} paused={staticBg} />}
          {isInteractive && <InteractiveCanvasBackground mode={mode as InteractiveBgMode} paused={staticBg} />}
          {is3D && <Ambient3DCanvas mode={mode} paused={staticBg} />}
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
