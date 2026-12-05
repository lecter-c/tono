import { useThemeStore } from '../../store/themeStore';
import { OrganicFamilyControls } from './OrganicFamilyControls';
import { PlayerGalleryCard } from './PlayerGalleryCard';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import {
  CHASSIS_STYLE_OPTIONS,
  GLYPH_STYLE_OPTIONS,
  LIGHT_MODE_OPTIONS,
  MATERIAL_OPTIONS,
  RIM_STYLE_OPTIONS,
  SHAPE_OPTIONS,
  VOLUME_OPTIONS,
} from './studioOptions';

export function Deck3DTab({ searchQuery }: { searchQuery: string }) {
  const c = useThemeStore((s) => s.theme.controls3D);
  const setControls3D = useThemeStore((s) => s.setControls3D);

  return (
    <div className="space-y-3">
      <PlayerGalleryCard searchQuery={searchQuery} />

      {c.playerStyle !== 'mechanical' && (
        <OrganicFamilyControls family={c.playerStyle} searchQuery={searchQuery} />
      )}

      {c.playerStyle === 'mechanical' && (
        <>
          <StudioCard
            title="3D Tuş Şekli"
        badge={`${SHAPE_OPTIONS.length} Tip`}
        searchQuery={searchQuery}
        keywords="şekil rocker pad op1 mandal cam altıgen disk keycap"
      >
        <OptionGrid options={SHAPE_OPTIONS} value={c.shape} onChange={(shape) => setControls3D({ shape })} />
      </StudioCard>

      <StudioCard
        title="3D Yüzey Materyali"
        badge={`${MATERIAL_OPTIONS.length}`}
        searchQuery={searchQuery}
        keywords="materyal metal krom altın cam karbon seramik neon"
      >
        <OptionGrid options={MATERIAL_OPTIONS} value={c.material} onChange={(material) => setControls3D({ material })} />
      </StudioCard>

      <StudioCard
        title="Sembol, Kenar Işığı & Alt Tabla"
        defaultOpen={false}
        searchQuery={searchQuery}
        keywords="sembol rim şasi tabla led ses"
      >
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Sembol Stili</div>
          <OptionGrid options={GLYPH_STYLE_OPTIONS} value={c.glyphStyle} onChange={(glyphStyle) => setControls3D({ glyphStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Kenar Çerçeve Işığı (Rim)</div>
          <OptionGrid options={RIM_STYLE_OPTIONS} value={c.rimStyle} onChange={(rimStyle) => setControls3D({ rimStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Alt Tabla (Şasi)</div>
          <OptionGrid
            options={CHASSIS_STYLE_OPTIONS}
            value={c.chassisStyle}
            onChange={(chassisStyle) => setControls3D({ chassisStyle, showChassis: chassisStyle !== 'floating' })}
          />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Ses Kontrol Stili</div>
          <OptionGrid cols={3} options={VOLUME_OPTIONS} value={c.volumeControlMode} onChange={(volumeControlMode) => setControls3D({ volumeControlMode })} />
        </div>
      </StudioCard>

      <StudioCard
        title="Fizik, Ses & Sahne Işığı"
        defaultOpen={false}
        searchQuery={searchQuery}
        keywords="ses tıklama ölçek aralık derinlik açı ışık mouse"
      >
        <ToggleRow label="3D Donanım Alt Tablası" checked={c.showChassis} onChange={(v) => setControls3D({ showChassis: v })} />
        <ToggleRow label="3D Jog Wheel (Makara)" checked={c.showJogWheel} onChange={(v) => setControls3D({ showJogWheel: v })} />
        <ToggleRow label="Alt Tabla Ön LED Çizgisi" checked={c.showLedStrip} onChange={(v) => setControls3D({ showLedStrip: v })} />
        <ToggleRow label="Çalarken Işık Nabzı" checked={c.idlePulse} onChange={(v) => setControls3D({ idlePulse: v })} />
        <ToggleRow label="Mekanik 3D Tuş Sesleri" checked={c.tactileSound} onChange={(v) => setControls3D({ tactileSound: v })} />
        {c.tactileSound && (
          <SliderRow
            label="Mekanik Ses Şiddeti"
            valueText={`${Math.round(c.tactileVolume * 100)}%`}
            value={c.tactileVolume}
            min={0.05}
            max={1}
            step={0.05}
            onChange={(v) => setControls3D({ tactileVolume: v })}
          />
        )}
        <SliderRow label="Tuş Ölçeği" valueText={`${Math.round(c.buttonScale * 100)}%`} value={c.buttonScale} min={0.75} max={1.25} step={0.03} onChange={(v) => setControls3D({ buttonScale: v })} />
        <SliderRow label="Tuş Aralığı" valueText={`${Math.round(c.buttonSpacing * 100)}%`} value={c.buttonSpacing} min={0.85} max={1.25} step={0.03} onChange={(v) => setControls3D({ buttonSpacing: v })} />
        <SliderRow label="Basma Derinliği" valueText={c.pressDepth.toFixed(2)} value={c.pressDepth} min={0.08} max={0.35} step={0.01} onChange={(v) => setControls3D({ pressDepth: v })} />
        <SliderRow label="Perspektif Açısı" valueText={`${c.cameraAngle}°`} value={c.cameraAngle} min={0} max={42} step={1} onChange={(v) => setControls3D({ cameraAngle: v })} />
        <SliderRow label="Işık Şiddeti" valueText={`${Math.round(c.lightIntensity * 100)}%`} value={c.lightIntensity} min={0.4} max={2.2} step={0.05} onChange={(v) => setControls3D({ lightIntensity: v })} />
        <div className="space-y-2 pt-1">
          <div className="text-[11px] text-[var(--color-muted)]">3D Işık Hareketi</div>
          <OptionGrid cols={3} options={LIGHT_MODE_OPTIONS} value={c.lightMode} onChange={(lightMode) => setControls3D({ lightMode })} />
        </div>
        {c.lightMode === 'manual' && (
          <>
            <SliderRow label="Işık Yatay Konumu" valueText={c.lightX.toFixed(1)} value={c.lightX} min={-8} max={8} step={0.5} onChange={(v) => setControls3D({ lightX: v })} />
            <SliderRow label="Işık Yüksekliği" valueText={c.lightY.toFixed(1)} value={c.lightY} min={1} max={9} step={0.5} onChange={(v) => setControls3D({ lightY: v })} />
          </>
        )}
      </StudioCard>
        </>
      )}
    </div>
  );
}
