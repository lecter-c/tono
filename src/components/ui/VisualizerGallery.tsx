import { Check } from 'lucide-react';
import { VISUALIZER_CATALOG, type VisualizerCatalogItem } from '../../data/visualizerCatalog';
import type { VisualizerStyle } from '../../types/theme';
import { VisualizerGlyph } from './VisualizerGlyph';

const GROUPS: Array<{ key: VisualizerCatalogItem['category']; title: string }> = [
  { key: '3d', title: '3B Objeler' },
  { key: '2d', title: '2B Görselleştiriciler' },
  { key: 'off', title: 'Kapalı' },
];

export function VisualizerGallery({
  value,
  onChange,
  compact = false,
}: {
  value: VisualizerStyle;
  onChange: (style: VisualizerStyle) => void;
  compact?: boolean;
}) {
  return (
    <div className="space-y-2.5" data-testid="visualizer-gallery">
      {GROUPS.map((group) => {
        const items = VISUALIZER_CATALOG.filter((item) => item.category === group.key);
        if (items.length === 0) return null;
        return (
          <div key={group.key} className="space-y-1.5">
            <div className="px-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
              {group.title}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {items.map((item) => {
                const active = value === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange(item.id)}
                    className={`group flex items-start gap-2 rounded-lg border p-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                      active
                        ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-text)]'
                        : 'border-[var(--color-border)] bg-[var(--color-bg)]/55 text-[var(--color-text)] hover:border-[var(--color-accent)]/60'
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)]/70 bg-[var(--color-surface)]/70 ${
                        active ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)] group-hover:text-[var(--color-text)]'
                      }`}
                    >
                      <VisualizerGlyph id={item.id} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`truncate text-[11px] font-medium ${active ? 'text-[var(--color-accent)]' : ''}`}>
                          {item.label}
                        </span>
                        {active && <Check className="h-3 w-3 shrink-0 text-[var(--color-accent)]" />}
                      </div>
                      {!compact && (
                        <div className="line-clamp-1 text-[10px] text-[var(--color-muted)]">
                          {item.desc}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
