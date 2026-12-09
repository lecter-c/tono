import { useThemeStore } from '../../store/themeStore';
import { PLAYLIST_LAYOUT_OPTIONS, useUiPreferencesStore, type WorkspaceDensity } from '../../store/uiPreferencesStore';
import { Segmented } from '../ui/kit';
import { DisplayComfortControls } from './DisplayComfortControls';
import { LayoutPresetsCard } from './LayoutPresetsCard';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import { CAROUSEL_OPTIONS, DOCK_POS_OPTIONS, PROGRESS_OPTIONS, SIDEBAR_OPTIONS, VU_METER_OPTIONS, ZEN_SCALE_OPTIONS } from './studioOptionsLayout';

const DENSITY_OPTIONS: Array<{ value: WorkspaceDensity; label: string }> = [
  { value: 'balanced', label: 'Dengeli' },
  { value: 'wide', label: 'Geniş' },
];

export function LayoutTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const setLayout = useThemeStore((s) => s.setLayout);
  const playlistBarMode = useUiPreferencesStore((s) => s.playlistBarMode);
  const setPlaylistBarMode = useUiPreferencesStore((s) => s.setPlaylistBarMode);
  const workspaceDensity = useUiPreferencesStore((s) => s.workspaceDensity);
  const setWorkspaceDensity = useUiPreferencesStore((s) => s.setWorkspaceDensity);

  return (
    <div className="space-y-3">
      <LayoutPresetsCard searchQuery={searchQuery} />
      <StudioCard title="Yerleşim & Çark Animasyonu" searchQuery={searchQuery} keywords="konum dock kenar çubuğu karusel ilerleme">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Oynatıcı Konumu</div>
          <OptionGrid options={DOCK_POS_OPTIONS} value={theme.layout.listDockPosition} onChange={(listDockPosition) => setLayout({ listDockPosition })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Kenar Çubuğu</div>
          <OptionGrid cols={3} options={SIDEBAR_OPTIONS} value={theme.layout.sidebarPosition} onChange={(sidebarPosition) => setLayout({ sidebarPosition })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Sahne Animasyonu (Çalma listesi · Sahne modu)</div>
          <OptionGrid options={CAROUSEL_OPTIONS} value={theme.layout.carouselAnimation} onChange={(carouselAnimation) => setLayout({ carouselAnimation })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">İlerleme Çubuğu</div>
          <OptionGrid options={PROGRESS_OPTIONS.filter((o) => o.value !== 'neon')} value={theme.layout.progressStyle} onChange={(progressStyle) => setLayout({ progressStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Zen Sahne Ölçeği</div>
          <OptionGrid cols={3} options={ZEN_SCALE_OPTIONS} value={theme.layout.zenScale} onChange={(zenScale) => setLayout({ zenScale })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Dock VU Göstergesi (Simülasyon)</div>
          <OptionGrid cols={3} options={VU_METER_OPTIONS} value={theme.layout.vuMeterStyle} onChange={(vuMeterStyle) => setLayout({ vuMeterStyle })} />
        </div>
      </StudioCard>

      <StudioCard title="Liste Sahnesi & Ekran Netliği" searchQuery={searchQuery} keywords="yerel spotify halka sol sağ akış dpi çözünürlük kalite performans hareket animasyon azalt koruma pil">
        <OptionGrid options={PLAYLIST_LAYOUT_OPTIONS} value={playlistBarMode} onChange={setPlaylistBarMode} />
        <DisplayComfortControls />
        <p className="mt-2 text-[11px] text-[var(--color-muted)]">DPI ve monitör değişimleri otomatik izlenir. Dar alanlarda liste kompakt rafa dönüşür; seçimin korunur.</p>
      </StudioCard>
      <StudioCard title="Çalışma Alanı Yoğunluğu" searchQuery={searchQuery} keywords="çalışma alanı dengeli geniş yoğunluk genişlik">
        <Segmented ariaLabel="Çalışma alanı yoğunluğu" value={workspaceDensity} options={DENSITY_OPTIONS} onChange={setWorkspaceDensity} />
      </StudioCard>

      <StudioCard title="Pencere Geometrisi (Hyprland)" defaultOpen={false} searchQuery={searchQuery} keywords="gap boşluk radius kenarlık satır">
        <SliderRow label="Panel Boşluğu (Gap)" valueText={`${theme.layout.gap}px`} value={theme.layout.gap} min={0} max={20} step={2} onChange={(v) => setLayout({ gap: v })} />
        <SliderRow label="Köşe Yuvarlaklığı" valueText={`${theme.layout.radius}px`} value={theme.layout.radius} min={0} max={24} step={2} onChange={(v) => setLayout({ radius: v })} />
        <SliderRow label="Kenarlık Kalınlığı" valueText={`${theme.layout.borderWidth}px`} value={theme.layout.borderWidth} min={0} max={3} step={1} onChange={(v) => setLayout({ borderWidth: v })} />
        <SliderRow label="Satır Yoğunluğu" valueText={`${theme.layout.rowHeight}px`} value={theme.layout.rowHeight} min={34} max={56} step={2} onChange={(v) => setLayout({ rowHeight: v })} />
      </StudioCard>

      <StudioCard title="Görünürlük Anahtarları" defaultOpen={false} searchQuery={searchQuery} keywords="görünürlük kısayol rehber üst bar sanatçı süre">
        <ToggleRow label="Sol Alt Kısayol Rehberi" checked={theme.layout.showShortcutGuide} onChange={(v) => setLayout({ showShortcutGuide: v })} />
        <ToggleRow label="Yüzen Alt Dock" checked={theme.layout.floatingDock} onChange={(v) => setLayout({ floatingDock: v })} />
        <ToggleRow label="Üst Barı Göster" checked={theme.layout.showTopBar} onChange={(v) => setLayout({ showTopBar: v })} />
        <ToggleRow label="Sıra Numarası (#)" checked={theme.layout.showRowIndex} onChange={(v) => setLayout({ showRowIndex: v })} />
        <ToggleRow label="Sanatçı Sütunu" checked={theme.layout.showArtist} onChange={(v) => setLayout({ showArtist: v })} />
        <ToggleRow label="Süre Sütunu" checked={theme.layout.showDuration} onChange={(v) => setLayout({ showDuration: v })} />
        <ToggleRow label="Liste İçi Filtre Kutusu" checked={theme.layout.showFilterBar} onChange={(v) => setLayout({ showFilterBar: v })} />
      </StudioCard>

    </div>
  );
}
