import { ThemeGallery } from '../ui/ThemeGallery';
import { useThemeStore } from '../../store/themeStore';
import { DisplayComfortControls } from './DisplayComfortControls';
import { StudioCard, ToggleRow } from './StudioPrimitives';

export function SimpleStudioPanel({ onShowAdvanced }: { onShowAdvanced: () => void }) {
  const tactileSound = useThemeStore((s) => s.theme.controls3D.tactileSound);
  const setControls3D = useThemeStore((s) => s.setControls3D);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3.5">
      <div className="space-y-3">
        <StudioCard title="Tema">
          <ThemeGallery />
        </StudioCard>
        <StudioCard title="Görüntü">
          <DisplayComfortControls />
        </StudioCard>
        <StudioCard title="Ses">
          <ToggleRow label="Mekanik tuş sesleri" checked={tactileSound} onChange={(v) => setControls3D({ tactileSound: v })} />
        </StudioCard>
        <button
          type="button"
          onClick={onShowAdvanced}
          className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)]"
        >
          Tüm ayarlar
        </button>
      </div>
    </div>
  );
}
