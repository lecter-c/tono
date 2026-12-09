import { VISUALIZER_CATALOG, type VisualizerCatalogItem } from '../../data/visualizerCatalog';
import type { VisualizerStyle } from '../../types/theme';
import { ChosenTag } from '../studio/StudioPrimitives';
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
    <div className="vg space-y-3" data-testid="visualizer-gallery">
      {GROUPS.map((group) => {
        const items = VISUALIZER_CATALOG.filter((item) => item.category === group.key);
        if (items.length === 0) return null;
        return (
          <div key={group.key} className="space-y-2">
            <div className="tg-group comic-kicker">{group.title}</div>
            <div className="tm-pickgrid vg-grid">
              {items.map((item) => {
                const active = value === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange(item.id)}
                    data-active={active || undefined}
                    className="tm-pick vg-item"
                  >
                    {active && <ChosenTag />}
                    <div className="vg-item__glyph">
                      <VisualizerGlyph id={item.id} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="tm-pick__name vg-item__name">{item.label}</span>
                      {!compact && <div className="tm-pick__desc line-clamp-1">{item.desc}</div>}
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
