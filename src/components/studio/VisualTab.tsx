import { VISUALIZER_CATALOG } from '../../data/visualizerCatalog';
import { displayTone } from '../../lib/designSystem';
import { useThemeStore } from '../../store/themeStore';
import { VisualizerGallery } from '../ui/VisualizerGallery';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import { BG_PAPER_OPTIONS, SHELL_OPTIONS, UI_BTN_OPTIONS, UI_INPUT_OPTIONS, UI_TOGGLE_OPTIONS } from './studioOptionsLayout';

/** Çizgi roman dilinde cam/blur/glow yok (comic.css nötrler); bu kontroller gizli, kayıtlı değerler korunur. */
const SHOW_GLASS_GLOW_CONTROLS = false;
/** Uiverse buton/anahtar/girdi stillerini comic.css eziyor (tek çizgi roman görünümü); kontroller gizli, kayıtlı değerler korunur. */
const SHOW_UIVERSE_CONTROLS = false;
/** Panel opaklığı comic.css'te sabit (düz kâğıt panel); kaydırıcı gizli, kayıtlı değer korunur. */
const SHOW_PANEL_OPACITY = false;
const HIDDEN_UI_BTN: ReadonlySet<string> = new Set(['neonBeam', 'cyberClip', 'liquidGlass']);
const HIDDEN_UI_TOGGLE: ReadonlySet<string> = new Set(['neonPill', 'cyber']);
const HIDDEN_UI_INPUT: ReadonlySet<string> = new Set(['glowFocus', 'cyber']);
const visible = <T extends { value: string }>(opts: T[], hidden: ReadonlySet<string>) => opts.filter((o) => !hidden.has(o.value));

export function VisualTab({ searchQuery }: { searchQuery: string }) {
  const layout = useThemeStore((s) => s.theme.layout);
  const surface = useThemeStore((s) => s.theme.surface);
  const tone = useThemeStore((s) => s.theme.design.tone);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);

  return (
    <div className="space-y-3">
      <StudioCard title="Özgün Arayüz Tasarımı" searchQuery={searchQuery} keywords="shell arayüz kabuk klasik panel gazete sayfası manga kolaj">
        <OptionGrid options={SHELL_OPTIONS} value={layout.shellDesign} onChange={(shellDesign) => setLayout({ shellDesign })} />
      </StudioCard>

      <StudioCard title={displayTone(tone) === 'dark' ? 'Zemin Dokuları' : 'Kâğıt Arka Planları'} searchQuery={searchQuery} keywords="zemin doku arka plan kâğıt kraft karton gazete tram yırtık mürekkep leke hız çizgisi konfeti">
        <OptionGrid cols={3} options={BG_PAPER_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
      </StudioCard>

      <StudioCard title="Vitrin Objeleri & Görselleştirici" badge={`${VISUALIZER_CATALOG.length}`} defaultOpen={false} searchQuery={searchQuery} keywords="vitrin 3d obje jiroskop iris sarmal kristal origami metaball">
        <VisualizerGallery
          compact
          value={layout.visualizerStyle}
          onChange={(visualizerStyle) => setLayout({ visualizerStyle })}
        />
      </StudioCard>

      <StudioCard title="Kâğıt Dokusu & Kenar Yanığı" defaultOpen={false} searchQuery={searchQuery} keywords="opaklık yoğunluk gren kâğıt doku vinyet kenar yanık">
        <SliderRow label="Arka Plan Efekt Şiddeti" valueText={`${Math.round(surface.backgroundIntensity * 100)}%`} value={surface.backgroundIntensity} min={0} max={1} step={0.05} onChange={(v) => setSurface({ backgroundIntensity: v })} />
        {SHOW_PANEL_OPACITY && (
          <SliderRow label="Panel Opaklığı" valueText={`${Math.round(surface.panelOpacity * 100)}%`} value={surface.panelOpacity} min={0.5} max={1} step={0.02} onChange={(v) => setSurface({ panelOpacity: v })} />
        )}
        {SHOW_GLASS_GLOW_CONTROLS && (
          <SliderRow label="Cam Bulanıklığı (Blur)" valueText={`${surface.panelBlur}px`} value={surface.panelBlur} min={0} max={24} step={2} onChange={(v) => setSurface({ panelBlur: v })} />
        )}
        <SliderRow label="Kâğıt Greni" valueText={`${Math.round(surface.filmGrain * 100)}%`} value={surface.filmGrain} min={0} max={0.18} step={0.01} onChange={(v) => setSurface({ filmGrain: v })} />
        <SliderRow label="Kenar Yanığı (Vinyet)" valueText={`${Math.round(surface.vignette * 100)}%`} value={surface.vignette} min={0} max={0.85} step={0.05} onChange={(v) => setSurface({ vignette: v })} />
        {SHOW_GLASS_GLOW_CONTROLS && (
          <>
            <ToggleRow label="Nefes Alan Glow Kenarlık" checked={surface.animatedBorder} onChange={(v) => setSurface({ animatedBorder: v })} />
            <ToggleRow label="VisionOS Cam Parlaması" checked={surface.cursorGlint} onChange={(v) => setSurface({ cursorGlint: v })} />
          </>
        )}
      </StudioCard>

      {SHOW_UIVERSE_CONTROLS && (
        <StudioCard title="Uiverse Arayüz Stilleri" defaultOpen={false} searchQuery={searchQuery} keywords="uiverse buton toggle input">
          <div className="space-y-2">
            <div className="text-[12px] text-[var(--color-muted)]">Buton Stili</div>
            <OptionGrid options={visible(UI_BTN_OPTIONS, HIDDEN_UI_BTN)} value={surface.uiButtonStyle} onChange={(uiButtonStyle) => setSurface({ uiButtonStyle })} />
            <div className="pt-1 text-[12px] text-[var(--color-muted)]">Anahtar (Toggle)</div>
            <OptionGrid options={visible(UI_TOGGLE_OPTIONS, HIDDEN_UI_TOGGLE)} value={surface.uiToggleStyle} onChange={(uiToggleStyle) => setSurface({ uiToggleStyle })} />
            <div className="pt-1 text-[12px] text-[var(--color-muted)]">Arama / Giriş</div>
            <OptionGrid cols={3} options={visible(UI_INPUT_OPTIONS, HIDDEN_UI_INPUT)} value={surface.uiInputStyle} onChange={(uiInputStyle) => setSurface({ uiInputStyle })} />
          </div>
        </StudioCard>
      )}
    </div>
  );
}
