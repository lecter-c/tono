import { Volume2 } from 'lucide-react';
import { playButtonSound } from '../../lib/tactileSound';
import { useThemeStore } from '../../store/themeStore';
import type { OrganicFamilyKey, OrganicFamilyProfile, OrganicGlyphMode } from '../../types/theme';
import { FAMILY_LABELS, ORGANIC_RIM_OPTIONS } from './organicFamilyLabels';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';

export function OrganicFamilyControls({
  family,
  searchQuery,
}: {
  family: OrganicFamilyKey;
  searchQuery: string;
}) {
  const c = useThemeStore((s) => s.theme.controls3D);
  const setControls3D = useThemeStore((s) => s.setControls3D);
  const profile = c.organicProfiles[family];
  const meta = FAMILY_LABELS[family];

  const updateProfile = (patch: Partial<OrganicFamilyProfile>) => {
    setControls3D({
      organicProfiles: {
        ...c.organicProfiles,
        [family]: { ...profile, ...patch },
      },
    });
  };

  const glyphOptions: Array<{ value: OrganicGlyphMode; label: string }> =
    family === 'smoke' || family === 'cloud'
      ? [
          { value: 'crisp', label: 'Net Yüzey' },
          { value: 'glow', label: 'Işıklı Kontur' },
        ]
      : [
          { value: 'crisp', label: 'Net Yüzey' },
          { value: 'core', label: 'İç Çekirdek' },
          { value: 'glow', label: 'Işıklı Kontur' },
          { value: 'etched', label: 'Oyma / Baskı' },
        ];

  const activeSoundProfile = profile.soundAuto ? family : profile.soundProfile;

  return (
    <>
      <StudioCard title="Aile Şekli & Yüzeyi" searchQuery={searchQuery} keywords="şekil yüzey materyal">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Tuş Şekli</div>
          <OptionGrid cols={3} options={meta.shapes} value={profile.shapeVariant} onChange={(shapeVariant) => updateProfile({ shapeVariant })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Yüzey Materyali</div>
          <OptionGrid cols={3} options={meta.surfaces} value={profile.surfaceVariant} onChange={(surfaceVariant) => updateProfile({ surfaceVariant })} />
        </div>
      </StudioCard>

      <StudioCard title="Sembol & Kenar Işığı" defaultOpen={false} searchQuery={searchQuery} keywords="sembol rim kenar ışığı">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Sembol Stili</div>
          <OptionGrid options={glyphOptions} value={profile.glyphMode} onChange={(glyphMode) => updateProfile({ glyphMode })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Kenar Işığı (Rim)</div>
          <OptionGrid options={ORGANIC_RIM_OPTIONS} value={profile.rimStyle} onChange={(rimStyle) => updateProfile({ rimStyle })} />
        </div>
      </StudioCard>

      <StudioCard title="Fizik & Aile Sesi" defaultOpen={false} searchQuery={searchQuery} keywords="fizik sertlik ses dene">
        <SliderRow label="Sertlik / Esneklik" valueText={`${Math.round(profile.stiffness * 100)}%`} value={profile.stiffness} min={0.5} max={1.5} step={0.05} onChange={(stiffness) => updateProfile({ stiffness })} />
        <SliderRow label="Toparlanma Sönümü" valueText={`${Math.round(profile.damping * 100)}%`} value={profile.damping} min={0.5} max={1.5} step={0.05} onChange={(damping) => updateProfile({ damping })} />
        <ToggleRow label="Tuş Dokunma Sesleri Açık" checked={c.tactileSound} onChange={(tactileSound) => setControls3D({ tactileSound })} />
        <ToggleRow label="Sesi Aileyle Otomatik Eşleştir" checked={profile.soundAuto} onChange={(soundAuto) => updateProfile({ soundAuto })} />
        {c.tactileSound && (
          <SliderRow label="Efekt Ses Şiddeti" valueText={`${Math.round(c.tactileVolume * 100)}%`} value={c.tactileVolume} min={0.05} max={1} step={0.05} onChange={(tactileVolume) => setControls3D({ tactileVolume })} />
        )}
        <button
          type="button"
          onClick={() => {
            try {
              const result: unknown = playButtonSound(activeSoundProfile, Math.max(0.25, c.tactileVolume), {
                shapeVariant: profile.shapeVariant,
                surfaceVariant: profile.surfaceVariant,
              });
              if (result && typeof (result as Promise<unknown>).catch === 'function') {
                (result as Promise<unknown>).catch(() => {});
              }
            } catch {
              // Ses sentezi desteklenmiyorsa sessizce yoksay.
            }
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-1.5 text-xs text-[var(--color-accent)] hover:border-[var(--color-accent)]"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>Sesi Dene (Sentez)</span>
        </button>
      </StudioCard>
    </>
  );
}
