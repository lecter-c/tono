import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { PLAYLIST_LAYOUT_OPTIONS, useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import { CAROUSEL_OPTIONS, DOCK_POS_OPTIONS, PROGRESS_OPTIONS, SIDEBAR_OPTIONS, VU_METER_OPTIONS, ZEN_SCALE_OPTIONS } from './studioOptionsLayout';

export function LayoutCodeTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setCustomCss = useThemeStore((s) => s.setCustomCss);
  const exportThemeJson = useThemeStore((s) => s.exportThemeJson);
  const importThemeJson = useThemeStore((s) => s.importThemeJson);

  const playlistBarMode = useUiPreferencesStore((s) => s.playlistBarMode);
  const setPlaylistBarMode = useUiPreferencesStore((s) => s.setPlaylistBarMode);
  const renderQuality = useUiPreferencesStore((s) => s.renderQuality);
  const setRenderQuality = useUiPreferencesStore((s) => s.setRenderQuality);
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <StudioCard title="Liste Sahnesi & Ekran Netliği" searchQuery={searchQuery} keywords="yerel spotify halka sol sağ akış dpi çözünürlük kalite performans">
        <OptionGrid options={PLAYLIST_LAYOUT_OPTIONS} value={playlistBarMode} onChange={setPlaylistBarMode} />
        <div className="mt-3 mb-2 text-[11px] text-[var(--color-muted)]">Çizim Kalitesi</div>
        <OptionGrid cols={3} options={[{ value: 'auto' as const, label: 'Otomatik' }, { value: 'sharp' as const, label: 'Net' }, { value: 'performance' as const, label: 'Performans' }]} value={renderQuality} onChange={setRenderQuality} />
        <p className="mt-2 text-[11px] text-[var(--color-muted)]">DPI ve monitör değişimleri otomatik izlenir. Dar alanlarda liste kompakt rafa dönüşür; seçimin korunur.</p>
      </StudioCard>
      <StudioCard title="Yerleşim & Çark Animasyonu" searchQuery={searchQuery} keywords="konum dock kenar çubuğu karusel ilerleme">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Liste & Oynatıcı Konumu</div>
          <OptionGrid options={DOCK_POS_OPTIONS} value={theme.layout.listDockPosition} onChange={(listDockPosition) => setLayout({ listDockPosition })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Kenar Çubuğu</div>
          <OptionGrid cols={3} options={SIDEBAR_OPTIONS} value={theme.layout.sidebarPosition} onChange={(sidebarPosition) => setLayout({ sidebarPosition })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">3D Çark Animasyonu</div>
          <OptionGrid options={CAROUSEL_OPTIONS} value={theme.layout.carouselAnimation} onChange={(carouselAnimation) => setLayout({ carouselAnimation })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">İlerleme Çubuğu</div>
          <OptionGrid options={PROGRESS_OPTIONS} value={theme.layout.progressStyle} onChange={(progressStyle) => setLayout({ progressStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Zen Sahne Ölçeği</div>
          <OptionGrid cols={3} options={ZEN_SCALE_OPTIONS} value={theme.layout.zenScale} onChange={(zenScale) => setLayout({ zenScale })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Dock VU Göstergesi (Simülasyon)</div>
          <OptionGrid cols={3} options={VU_METER_OPTIONS} value={theme.layout.vuMeterStyle} onChange={(vuMeterStyle) => setLayout({ vuMeterStyle })} />
        </div>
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

      <StudioCard title="Canlı Özel CSS & JSON" defaultOpen={false} searchQuery={searchQuery} keywords="css json dışa içe aktar">
        <textarea rows={4} value={theme.customCss} onChange={(e) => setCustomCss(e.target.value)} placeholder="/* Canlı CSS kuralları */" className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]" />
        <div className="flex gap-1.5">
          <button type="button" onClick={() => { setJsonBuffer(exportThemeJson()); setJsonFeedback('Tema JSON olarak oluşturuldu.'); }} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 text-xs hover:border-[var(--color-accent)]">
            <Download className="h-3.5 w-3.5" />
            <span>Dışa Aktar</span>
          </button>
          <button type="button" onClick={() => { const res = importThemeJson(jsonBuffer); setJsonFeedback(res.ok ? 'Tema başarıyla yüklendi.' : (res.error ?? 'Geçersiz JSON.')); }} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 text-xs hover:border-[var(--color-accent)]">
            <Upload className="h-3.5 w-3.5" />
            <span>İçe Aktar</span>
          </button>
        </div>
        <textarea rows={3} value={jsonBuffer} onChange={(e) => setJsonBuffer(e.target.value)} placeholder="Tema JSON verisini buraya yapıştır..." className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]" />
        {jsonFeedback && <p className="text-[11px] text-[var(--color-muted)]">{jsonFeedback}</p>}
      </StudioCard>
    </div>
  );
}
