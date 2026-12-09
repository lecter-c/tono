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

/** Düz baskı: gradyan yok, zemin tek renk. */
function getBackdropStyle(theme: ThemeConfig): string {
  return theme.colors.bg;
}

function OrganicSceneGlyph({ theme }: { theme: ThemeConfig }) {
  const style = theme.controls3D.playerStyle;
  const { accent, accentSecondary, text, buttonBase } = theme.colors;

  if (style === 'water') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <ellipse cx="32" cy="14" rx="22" ry="7" fill={accent} stroke={accent} strokeWidth="2" />
        <ellipse cx="32" cy="13" rx="11" ry="3.2" fill="none" stroke={accentSecondary} strokeWidth="2" />
        <circle cx="32" cy="13" r="2.2" fill={text} />
      </svg>
    );
  }
  if (style === 'smoke') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <ellipse cx="32" cy="13" rx="17" ry="8" fill="none" stroke={accent} strokeWidth="4" />
        <ellipse cx="32" cy="13" rx="12" ry="5.5" fill="none" stroke={accentSecondary} strokeWidth="2" strokeDasharray="7 3" />
      </svg>
    );
  }
  if (style === 'cloud') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <path
          d="M16 19 Q13 13 20 11 Q23 5 32 7 Q40 4 45 10 Q52 11 49 19 Z"
          fill={text}
         
          stroke={accent}
          strokeWidth="2"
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
          strokeWidth="2"
        />
        <circle cx="33" cy="15" r="2" fill={accentSecondary} />
      </svg>
    );
  }
  if (style === 'jelly') {
    return (
      <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
        <rect x="19" y="5" width="26" height="16" rx="6" fill={accent} stroke={accent} strokeWidth="2" />
        <rect x="25" y="9" width="14" height="8" rx="3" fill="none" stroke={text} strokeOpacity="0.55" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 26" className="h-6 w-14" aria-hidden="true">
      <polygon
        points="20,5 44,5 50,11 50,15 44,21 20,21 14,15 14,11"
        fill={accent}
       
        stroke={accent}
        strokeWidth="2"
      />
      <polygon
        points="25,8 39,8 43,12 43,14 39,18 25,18 21,14 21,12"
        fill="none"
        stroke={accentSecondary}
        strokeWidth="1.6"
       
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
  const { colors, controls3D, layout } = theme;
  const keyRadius = getKeyRadius(controls3D.shape);
  const isNeon = controls3D.material === 'neon';

  const chassisBorder = controls3D.showChassis
    ? `2px solid ${colors.border}`
    : '2px dashed transparent';
  const chassisBg = controls3D.showChassis ? colors.buttonHousing : 'transparent';

  return (
    <div
      aria-hidden="true"
      data-testid="theme-deck-preview"
      className={`tg-preview relative flex shrink-0 items-center justify-center overflow-hidden ${
        size === 'md' ? 'h-12 w-full' : 'h-8 w-20'
      }`}
      style={{
        background: getBackdropStyle(theme),
        border: `2px solid ${colors.border}`,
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
            const bg = isCenter ? colors.accent : colors.buttonBase;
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
                  border: `2px solid ${borderColor}`,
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
          className="pointer-events-none absolute top-1 right-1.5 [&>svg]:h-3.5 [&>svg]:w-3.5"
          style={{ color: colors.accent }}
        >
          <VisualizerGlyph id={layout.visualizerStyle} />
        </span>
      )}
    </div>
  );
}

