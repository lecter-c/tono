import { useState } from 'react';
import { Save } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { useThemeStore } from '../../store/themeStore';
import { ThemeGallery } from '../ui/ThemeGallery';
import { StudioCard, ToggleRow } from './StudioPrimitives';
import { HARDWARE_KITS } from './studioOptions';

export function ThemesTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const customPresets = useThemeStore((s) => s.customPresets);
  const autoTheme = useThemeStore((s) => s.autoTheme);
  const setControls3D = useThemeStore((s) => s.setControls3D);
  const setAutoTheme = useThemeStore((s) => s.setAutoTheme);
  const saveCustomPreset = useThemeStore((s) => s.saveCustomPreset);

  const [presetName, setPresetName] = useState('');

  return (
    <div className="space-y-3">
      <StudioCard title="Hızlı 3D Donanım Kitleri" badge="Tek Tık" searchQuery={searchQuery} keywords="kit rocker mpc op1 cam altın hex">
        <div className="grid grid-cols-2 gap-1.5">
          {HARDWARE_KITS.map((kit) => (
            <button
              key={kit.id}
              type="button"
              onClick={() => setControls3D(kit.patch)}
              className={`rounded-lg border p-2 text-left transition-colors ${
                theme.controls3D.shape === kit.patch.shape
                  ? 'deck-glow-border bg-[var(--color-surface-elevated)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)]/60 hover:border-[var(--color-accent)]/60'
              }`}
            >
              <div className="text-xs font-medium text-[var(--color-text)]">{kit.name}</div>
              <div className="text-[10px] text-[var(--color-muted)]">{kit.desc}</div>
            </button>
          ))}
        </div>
      </StudioCard>

      <StudioCard title="Tema Galerisi" badge={`${BUILT_IN_PRESETS.length + customPresets.length}`} searchQuery={searchQuery} keywords="tema preset hazır renk favori koyu açık özel">
        <ThemeGallery externalSearch={searchQuery} showSearch={!searchQuery} allowDeleteCustom />
      </StudioCard>

      <StudioCard title="Kendi Temanı Kaydet & Otomasyon" defaultOpen={false} searchQuery={searchQuery} keywords="kaydet özel tema gündüz gece otomatik">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Tema adı..."
            className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          />
          <button
            type="button"
            onClick={() => { saveCustomPreset(presetName); setPresetName(''); }}
            className="flex items-center gap-1 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-black"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Kaydet</span>
          </button>
        </div>

        <div className="border-t border-[var(--color-border)] pt-2.5">
          <ToggleRow label="Otomatik Gündüz / Gece Teması" checked={autoTheme.enabled} onChange={(enabled) => setAutoTheme({ enabled })} />
        </div>
      </StudioCard>
    </div>
  );
}
