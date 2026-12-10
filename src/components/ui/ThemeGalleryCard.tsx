import { Star, Trash2 } from 'lucide-react';
import { getThemeSubtitle } from '../../data/themeCatalogMeta';
import type { ThemePreset } from '../../types/theme';
import { Sticker } from '../comic';
import { ThemeDeckPreview } from '../studio/ThemeDeckPreview';

interface ThemeGalleryCardProps {
  preset: ThemePreset;
  active: boolean;
  isFav: boolean;
  /** Kısa Türkçe açıklama (büyük kartta görünür, küçükte ipucu). */
  tagline?: string;
  allowDeleteCustom?: boolean;
  /** big: zine presetleri (büyük panel, palet önizlemeli). small: Baskı Atölyesi / özel (kompakt). */
  size?: 'big' | 'small';
  onPick: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteCustom?: (id: string) => void;
}

export function ThemeGalleryCard({
  preset,
  active,
  isFav,
  tagline,
  allowDeleteCustom = false,
  size = 'small',
  onPick,
  onToggleFavorite,
  onDeleteCustom,
}: ThemeGalleryCardProps) {
  const { colors } = preset.theme;
  const big = size === 'big';
  return (
    <div className="tg-card" data-size={size} data-shell={preset.theme.layout.shellDesign} data-active={active || undefined}>
      <button type="button" aria-pressed={active} onClick={() => onPick(preset.id)} className="tg-card__btn" title={tagline}>
        {big ? (
          <>
            <ThemeDeckPreview theme={preset.theme} size="md" />
            <span className="tg-card__palette" aria-hidden="true">
              <span className="tg-card__chip tg-card__chip--paper" style={{ backgroundColor: colors.bg }} />
              <span className="tg-card__chip" style={{ backgroundColor: colors.accent }} />
              <span className="tg-card__chip" style={{ backgroundColor: colors.accentSecondary }} />
              <span className="tg-card__chip" style={{ backgroundColor: colors.text }} />
            </span>
            <span className="tg-card__text">
              <span className="tg-card__name tg-card__name--big">{preset.name}</span>
              <span className="tg-card__sub">{getThemeSubtitle(preset.theme)}</span>
              {tagline && <span className="tg-card__tagline">{tagline}</span>}
            </span>
          </>
        ) : (
          <>
            <ThemeDeckPreview theme={preset.theme} size="sm" />
            <span className="tg-card__text">
              <span className="tg-card__name">{preset.name}</span>
              <span className="tg-card__sub">{getThemeSubtitle(preset.theme)}</span>
              <span className="tg-card__swatch" aria-hidden="true">
                <span className="tg-card__dot tg-card__dot--paper" style={{ backgroundColor: colors.bg }} />
                <span className="tg-card__dot" style={{ backgroundColor: colors.surface }} />
                <span className="tg-card__dot" style={{ backgroundColor: colors.accent }} />
                <span className="tg-card__dot" style={{ backgroundColor: colors.accentSecondary }} />
              </span>
            </span>
          </>
        )}
      </button>

      {active && (
        <span className="tg-card__chosen" aria-hidden="true">
          <Sticker color="red" rotate={-4}>SEÇİLİ</Sticker>
        </span>
      )}

      <div className="tg-card__tools">
        {allowDeleteCustom && !preset.builtIn && onDeleteCustom && (
          <button
            type="button"
            aria-label={`${preset.name} temasını sil`}
            title="Temayı sil"
            onClick={() => onDeleteCustom(preset.id)}
            className="tg-card__tool tg-card__tool--danger"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
        <button
          type="button"
          aria-label={isFav ? `${preset.name} favorilerden çıkar` : `${preset.name} favorilere ekle`}
          aria-pressed={isFav}
          title={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
          onClick={() => onToggleFavorite(preset.id)}
          className="tg-card__tool"
        >
          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
}
