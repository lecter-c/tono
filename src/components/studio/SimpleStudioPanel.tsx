import type { ReactNode } from 'react';
import { ThemeGallery } from '../ui/ThemeGallery';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { DesignControls } from './DesignControls';
import { Button } from '../ui/kit';
import { DisplayComfortControls } from './DisplayComfortControls';
import { LayoutPresetsCard } from './LayoutPresetsCard';
import { StudioCard, ToggleRow } from './StudioPrimitives';

export function SimpleStudioPanel({ onShowAdvanced, header }: { onShowAdvanced: () => void; header?: ReactNode }) {
  const tactileSound = useUiPreferencesStore((s) => s.tactileSound);
  const setTactileSound = useUiPreferencesStore((s) => s.setTactileSound);

  return (
    <div className="tm-body flex min-h-0 flex-1 flex-col overflow-y-auto">
      {header}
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
          <ToggleRow label="Tuş sesi" checked={tactileSound} onChange={(v) => setTactileSound(v)} />
        </StudioCard>
        <Button className="w-full" onClick={onShowAdvanced}>
          Tüm ayarlar
        </Button>
      </div>
    </div>
  );
}
