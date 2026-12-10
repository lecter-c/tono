import type { ThemeConfig } from '../../types/theme';
import { VisualizerGlyph } from '../ui/VisualizerGlyph';

/** Düz baskı: gradyan yok, zemin tek renk. */
function getBackdropStyle(theme: ThemeConfig): string {
  return theme.colors.bg;
}

/**
 * Temanın gerçek renkleriyle çizilmiş mini deste.
 * sm: 120x56 sayfa (zemin, panel satırları, vurgu kapak). md: tuş şeridi (büyük kart).
 */
export function ThemeDeckPreview({
  theme,
  size = 'sm',
}: {
  theme: ThemeConfig;
  size?: 'sm' | 'md';
}) {
  const { colors, layout } = theme;

  return (
    <div
      aria-hidden="true"
      data-testid="theme-deck-preview"
      data-size={size}
      className={`tg-preview relative flex shrink-0 items-center justify-center overflow-hidden ${
        size === 'md' ? 'h-12 w-full' : 'h-14 w-[120px] gap-1.5 px-1.5'
      }`}
      style={{
        backgroundColor: getBackdropStyle(theme),
        border: `2px solid ${colors.border}`,
      }}
    >
      {size === 'sm' ? (
        <>
          <span
            className="tg-preview__list"
            style={{ backgroundColor: colors.surface, border: `2px solid ${colors.border}` }}
          >
            {[0, 1, 2].map((row) => (
              <span
                key={row}
                className="tg-preview__row"
                style={{ backgroundColor: row === 0 ? colors.accent : colors.text, opacity: row === 0 ? 1 : 0.6 }}
              />
            ))}
          </span>
          <span
            className="tg-preview__cover"
            style={{ backgroundColor: colors.accent, border: `2px solid ${colors.accentSecondary}` }}
          />
        </>
      ) : (
        <div
          className="flex items-center gap-1 rounded px-1.5 py-1"
          style={{
            backgroundColor: colors.buttonHousing,
            border: `2px solid ${colors.border}`,
          }}
        >
          {[0, 1, 2].map((idx) => {
            const isCenter = idx === 1;
            const side = isCenter ? 14 : 11;
            return (
              <span
                key={idx}
                className="block"
                style={{
                  width: `${side}px`,
                  height: `${side}px`,
                  borderRadius: '2px',
                  backgroundColor: isCenter ? colors.accent : colors.buttonBase,
                  border: `2px solid ${isCenter ? colors.accentSecondary : colors.border}`,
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
