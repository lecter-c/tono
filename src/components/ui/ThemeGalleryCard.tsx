import { Check, Star, Trash2 } from 'lucide-react';
import { getThemeSubtitle } from '../../data/themeCatalogMeta';
import type { ThemePreset } from '../../types/theme';
import { ThemeDeckPreview } from '../studio/ThemeDeckPreview';

interface ThemeGalleryCardProps {
  preset: ThemePreset;
  active: boolean;
  isFav: boolean;
  allowDeleteCustom?: boolean;
  onPick: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteCustom?: (id: string) => void;
}

export function ThemeGalleryCard({
  preset,
  active,
  isFav,
  allowDeleteCustom = false,
  onPick,
  onToggleFavorite,
  onDeleteCustom,
}: ThemeGalleryCardProps) {
  return (
    <div
      className={`group relative rounded-xl border p-1.5 transition-transform duration-150 hover:-translate-y-0.5 ${
        active
          ? 'deck-glow-border bg-[var(--color-surface-elevated)]'
          : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 hover:border-[var(--color-accent)]/60'
      }`}
    >
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onPick(preset.id)}
        className="flex w-full flex-col gap-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        <ThemeDeckPreview theme={preset.theme} size="md" />
        <div className="flex items-center justify-between gap-1 px-1 pb-0.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span
                className={`truncate text-xs font-medium ${
                  active ? 'text-[var(--color-accent)]' : 'text-[var(--color-text)]'
                }`}
              >
                {preset.name}
              </span>
              {active && <Check className="h-3 w-3 shrink-0 text-[var(--color-accent)]" />}
            </div>
            <div className="truncate text-[10px] text-[var(--color-muted)]">
              {getThemeSubtitle(preset.theme)}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 pr-6">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: preset.theme.colors.bg }}
            />
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: preset.theme.colors.accent }}
            />
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: preset.theme.colors.accentSecondary }}
            />
          </div>
        </div>
      </button>

      <div className="absolute right-1.5 bottom-1.5 flex items-center gap-0.5">
        {allowDeleteCustom && !preset.builtIn && onDeleteCustom && (
          <button
            type="button"
            aria-label={`${preset.name} temasını sil`}
            title="Temayı sil"
            onClick={() => onDeleteCustom(preset.id)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface)] hover:text-rose-400"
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
          className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[var(--color-surface)] ${
            isFav ? 'text-amber-400' : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
}
