import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { applyLayoutPreset, LAYOUT_PRESETS, matchLayoutPreset, type LayoutPresetId } from '../../lib/layoutPresets';
import { ChosenTag, StudioCard } from './StudioPrimitives';
import '../../styles/comic-studio.css';

/** Yalnızca div kutularla çizilen şematik önizleme: 2px mürekkep çizgi, kare köşe, baskı renkleri. */
function PresetSketch({ id }: { id: LayoutPresetId }) {
  const sidebar = id === 'classic' || id === 'library';
  const sideDock = id === 'library';
  const ring = id === 'stage';
  const floating = id === 'focus' || id === 'minimal';
  return (
    <div aria-hidden="true" data-testid={`layout-sketch-${id}`} className="ls-sketch">
      {sidebar && <div className="ls-box ls-box--side" />}
      <div className={`ls-col ${sideDock ? 'ls-col--row' : ''}`}>
        <div className={`ls-box ls-box--head ${sideDock ? 'ls-box--head-side' : id === 'classic' ? 'ls-box--head-tall' : ''}`}>
          {ring && <div className="ls-ring" />}
        </div>
        <div className="ls-box ls-box--main" />
        {!sideDock && <div className={`ls-box ls-box--dock ${floating ? 'ls-box--float' : ''}`} />}
        {sideDock && <div className="ls-box ls-box--dock ls-box--dock-side" />}
      </div>
    </div>
  );
}

export function LayoutPresetsCard({ searchQuery = '' }: { searchQuery?: string }) {
  const layout = useThemeStore((s) => s.theme.layout);
  const workspaceDensity = useUiPreferencesStore((s) => s.workspaceDensity);
  const playlistBarMode = useUiPreferencesStore((s) => s.playlistBarMode);
  const active = matchLayoutPreset(layout, { workspaceDensity, playlistBarMode });

  return (
    <StudioCard
      title="Düzen şablonları"
      badge="Tek Tık"
      searchQuery={searchQuery}
      keywords="şablon düzen musicbee klasik kütüphane odak sahne sade yerleşim"
    >
      <div className="tm-pickgrid tm-pickgrid--layout">
        {LAYOUT_PRESETS.map((p) => {
          const pressed = active === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => applyLayoutPreset(p.id)}
              data-active={pressed || undefined}
              className="tm-pick"
            >
              {pressed && <ChosenTag />}
              <PresetSketch id={p.id} />
              <div className="tm-pick__name">{p.label}</div>
              <div className="tm-pick__desc">{p.description}</div>
            </button>
          );
        })}
      </div>
    </StudioCard>
  );
}
