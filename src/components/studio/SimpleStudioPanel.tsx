import { ThemeGallery } from '../ui/ThemeGallery';
import { useThemeStore } from '../../store/themeStore';
import { DesignControls } from './DesignControls';
import { Button } from '../ui/kit';
import { DisplayComfortControls } from './DisplayComfortControls';
import { LayoutPresetsCard } from './LayoutPresetsCard';
import { StudioCard, ToggleRow } from './StudioPrimitives';

export function SimpleStudioPanel({ onShowAdvanced }: { onShowAdvanced: () => void }) {
  const tactileSound = useThemeStore((s) => s.theme.controls3D.tactileSound);
  const setControls3D = useThemeStore((s) => s.setControls3D);

  return (
    <div className="tm-body flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="space-y-3">
        <StudioCard title="Tasarım">
          <DesignControls />
        </StudioCard>
        <LayoutPresetsCard />
        <StudioCard title="Tema">
          <ThemeGallery />
        </StudioCard>
        <StudioCard title="Görüntü">
          <DisplayComfortControls />
        </StudioCard>
        <StudioCard title="Ses">
          <ToggleRow label="Mekanik tuş sesleri" checked={tactileSound} onChange={(v) => setControls3D({ tactileSound: v })} />
        </StudioCard>
        <Button className="w-full" onClick={onShowAdvanced}>
          Tüm ayarlar
        </Button>
      </div>
    </div>
  );
}
