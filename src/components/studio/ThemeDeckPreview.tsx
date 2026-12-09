import type { ButtonShape, ThemeConfig } from '../../types/theme';
import { VisualizerGlyph } from '../ui/VisualizerGlyph';

function getKeyRadius(shape: ButtonShape): string {
  switch (shape) {
    case 'disc':
    case 'op1Dot':
    case 'arcade':
      return '9999px';
    case 'capsule':
    case 'crystalPill':
      return '6px';
    case 'diamond':
    case 'hexTile':
    case 'octagon':
      return '3px';
    case 'minimalTile':
    case 'block':
      return '2px';
    default:
      return '4px';
  }
}

function getBackdropStyle(theme: ThemeConfig): string {
  const { bg, accent, accentSecondary } = theme.colors;
  const m = theme.surface.backgroundMode;
  if (m === 'grid' || m === 'dots' || m === 'scanlines') {
    return `radial-gradient(circle at 80% 25%, color-mix(in srgb, ${accent} 22%, transparent), transparent 60%), ${bg}`;
  }
  if (m === 'solid' || m === 'paper') {
    return bg;
  }
  return `radial-gradient(circle at 22% 25%, color-mix(in srgb, ${accent} 28%, transparent), transparent 62%), radial-gradient(circle at 82% 78%, color-mix(in srgb, ${accentSecondary} 24%, transparent), transparent 60%), ${bg}`;
}

function OrganicSceneGlyph({ theme }: { theme: ThemeConfig }) {
  const style = theme.controls3D.playerStyle;
  const { accent, accentSecondary, text, buttonBase } = theme.colors;

  if (style === 'water') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <ellipse cx="32" cy="14" rx="22" ry="7" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.4" />
        <ellipse cx="32" cy="13" rx="11" ry="3.2" fill="none" stroke={accentSecondary} strokeWidth="1.1" opacity="0.85" />
        <circle cx="32" cy="13" r="2.2" fill={text} opacity="0.8" />
      </svg>
    );
  }
  if (style === 'smoke') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <ellipse cx="32" cy="13" rx="17" ry="8" fill="none" stroke={accent} strokeWidth="4" opacity="0.35" />
        <ellipse cx="32" cy="13" rx="12" ry="5.5" fill="none" stroke={accentSecondary} strokeWidth="1.6" strokeDasharray="7 3" />
      </svg>
    );
  }
  if (style === 'cloud') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <path
          d="M16 19 Q13 13 20 11 Q23 5 32 7 Q40 4 45 10 Q52 11 49 19 Z"
          fill={text}
          fillOpacity="0.32"
          stroke={accent}
          strokeWidth="1.3"
        />
      </svg>
    );
  }
  if (style === 'ink') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <path
          d="M36 4 C29 10, 20 13, 22 19 C24 23, 39 23, 42 18 C44 13, 36 9, 36 4 Z"
          fill={buttonBase}
          stroke={accent}
          strokeWidth="1.6"
        />
        <circle cx="33" cy="15" r="2" fill={accentSecondary} />
      </svg>
    );
  }
  if (style === 'jelly') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <rect x="19" y="5" width="26" height="16" rx="6" fill={accent} fillOpacity="0.4" stroke={accent} strokeWidth="1.5" />
        <rect x="25" y="9" width="14" height="8" rx="3" fill="none" stroke={text} strokeOpacity="0.55" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
      <polygon
        points="20,5 44,5 50,11 50,15 44,21 20,21 14,15 14,11"
        fill={accent}
        fillOpacity="0.22"
        stroke={accent}
        strokeWidth="1.4"
      />
      <polygon
        points="25,8 39,8 43,12 43,14 39,18 25,18 21,14 21,12"
        fill="none"
        stroke={accentSecondary}
        strokeWidth="1"
        opacity="0.8"
      />
    </svg>
  );
}


export function ThemeDeckPreview({
  theme,
  size = 'sm',
}: {
  theme: ThemeConfig;
  size?: 'sm' | 'md';
}) {
  const { colors, controls3D, glow, layout } = theme;
  const keyRadius = getKeyRadius(controls3D.shape);
  const isGlass = controls3D.material === 'glass' || controls3D.material === 'holographic';
  const isNeon = controls3D.material === 'neon';
  const isMetallic =
    controls3D.material === 'metal' ||
    controls3D.material === 'chrome' ||
    controls3D.material === 'brushed' ||
    controls3D.material === 'gold';

  const chassisBorder = controls3D.showChassis
    ? `1px solid ${colors.border}`
    : '1px dashed transparent';
  const chassisBg = controls3D.showChassis ? colors.buttonHousing : 'transparent';

  return (
    <div
      aria-hidden="true"
      data-testid="theme-deck-preview"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg ${
        size === 'md' ? 'h-12 w-full' : 'h-8 w-20'
      }`}
      style={{
        background: getBackdropStyle(theme),
        border: `1px solid ${colors.border}`,
      }}
    >
      {controls3D.playerStyle !== 'mechanical' ? (
        <OrganicSceneGlyph theme={theme} />
      ) : (
        <div
          className="flex items-center gap-1 rounded px-1.5 py-1"
          style={{
            backgroundColor: chassisBg,
            border: chassisBorder,
          }}
        >
          {[0, 1, 2].map((idx) => {
            const isCenter = idx === 1;
            const bg = isCenter
              ? colors.accent
              : isGlass
                ? `color-mix(in srgb, ${colors.buttonBase} 72%, ${colors.accent} 28%)`
                : colors.buttonBase;
            const borderColor = isNeon
              ? colors.accentSecondary
              : isCenter
                ? colors.accentSecondary
                : colors.border;

            return (
              <span
                key={idx}
                className="block"
                style={{
                  width: isCenter ? (size === 'md' ? '14px' : '12px') : size === 'md' ? '11px' : '9px',
                  height: isCenter ? (size === 'md' ? '14px' : '12px') : size === 'md' ? '11px' : '9px',
                  borderRadius: keyRadius,
                  backgroundColor: bg,
                  border: `1px solid ${borderColor}`,
                  boxShadow:
                    isCenter && glow.enabled
                      ? `0 0 7px ${colors.accent}`
                      : isMetallic
                        ? 'inset 0 1px 0 rgba(255,255,255,0.28)'
                        : undefined,
                  transform:
                    controls3D.shape === 'diamond' ? 'rotate(45deg) scale(0.85)' : undefined,
                }}
              />
            );
          })}
        </div>
      )}

      {size === 'md' && layout.visualizerStyle !== 'off' && (
        <span
          className="pointer-events-none absolute top-1 right-1.5 opacity-80 [&>svg]:h-3.5 [&>svg]:w-3.5"
          style={{ color: colors.accent }}
        >
          <VisualizerGlyph id={layout.visualizerStyle} />
        </span>
      )}
    </div>
  );
}

