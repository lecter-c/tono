import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { applyLayoutPreset, LAYOUT_PRESETS, matchLayoutPreset, type LayoutPresetId } from '../../lib/layoutPresets';
import { StudioCard } from './StudioPrimitives';

const REGION = 'rounded-[2px] border border-[var(--color-border)]';

/** Yalnızca div kutularla çizilen şematik önizleme. */
function PresetSketch({ id }: { id: LayoutPresetId }) {
  const sidebar = id === 'classic' || id === 'library';
  const sideDock = id === 'library';
  const ring = id === 'stage';
  const floating = id === 'focus' || id === 'minimal';
  return (
    <div
      aria-hidden="true"
      data-testid={`layout-sketch-${id}`}
      className="flex h-14 w-full gap-0.5 rounded-md bg-[var(--color-bg)] p-0.5"
    >
      {sidebar && <div className={`${REGION} w-3 shrink-0 bg-[var(--color-surface-elevated)]`} />}
      <div className={`flex min-w-0 flex-1 gap-0.5 ${sideDock ? 'flex-row' : 'flex-col'}`}>
        <div
          className={`${REGION} flex items-center justify-center bg-[var(--color-surface)] ${
            sideDock ? 'w-1/3 shrink-0' : id === 'classic' ? 'h-4' : 'h-3'
          }`}
        >
          {ring && <div className="h-2 w-2 rounded-full border border-[var(--color-accent)]" />}
        </div>
        <div className={`${REGION} min-h-0 min-w-0 flex-1 bg-[var(--color-surface)]`} />
        {!sideDock && (
          <div
            className={`${REGION} h-2 shrink-0 bg-[var(--color-accent)]/40 ${floating ? 'mx-2 rounded-full' : ''}`}
          />
        )}
        {sideDock && <div className={`${REGION} w-1/4 shrink-0 bg-[var(--color-accent)]/40`} />}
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
      <div className="grid grid-cols-2 gap-1.5">
        {LAYOUT_PRESETS.map((p) => {
          const pressed = active === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => applyLayoutPreset(p.id)}
              className={`space-y-1.5 rounded-lg border p-2 text-left transition-colors ${
                pressed
                  ? 'deck-glow-border bg-[var(--color-surface-elevated)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)]/60 hover:border-[var(--color-accent)]/60'
              }`}
            >
              <PresetSketch id={p.id} />
              <div className="text-xs font-medium text-[var(--color-text)]">{p.label}</div>
              <div className="text-[10px] leading-snug text-[var(--color-muted)]">{p.description}</div>
            </button>
          );
        })}
      </div>
    </StudioCard>
  );
}
