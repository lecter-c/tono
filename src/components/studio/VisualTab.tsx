import { VISUALIZER_CATALOG } from '../../data/visualizerCatalog';
import { useThemeStore } from '../../store/themeStore';
import { VisualizerGallery } from '../ui/VisualizerGallery';
import { OptionGrid, SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import {
  BG_3D_OPTIONS,
  BG_CLASSIC_OPTIONS,
  BG_INTERACTIVE_OPTIONS,
  BG_SHADER_OPTIONS,
  SHELL_OPTIONS,
  UI_BTN_OPTIONS,
  UI_INPUT_OPTIONS,
  UI_TOGGLE_OPTIONS,
} from './studioOptionsLayout';

export function VisualTab({ searchQuery }: { searchQuery: string }) {
  const layout = useThemeStore((s) => s.theme.layout);
  const surface = useThemeStore((s) => s.theme.surface);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);

  return (
    <div className="space-y-3">
      <StudioCard title="Özgün Arayüz Tasarımı" searchQuery={searchQuery} keywords="shell arayüz analog editorial hud spatial">
        <OptionGrid options={SHELL_OPTIONS} value={layout.shellDesign} onChange={(shellDesign) => setLayout({ shellDesign })} />
      </StudioCard>

      <StudioCard title="Arka Plan Efektleri" searchQuery={searchQuery} keywords="arka plan shader glsl ipek plazma 3d aurora">
        <div className="space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">GLSL Canlı Shader</div>
          <OptionGrid options={BG_SHADER_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">Etkileşimli 2D (120fps)</div>
          <OptionGrid options={BG_INTERACTIVE_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">3D Uzay</div>
          <OptionGrid cols={3} options={BG_3D_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">Klasik</div>
          <OptionGrid options={BG_CLASSIC_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
        </div>
      </StudioCard>

      <StudioCard title="Vitrin 3D Objeleri & Görselleştirici" badge={`${VISUALIZER_CATALOG.length}`} defaultOpen={false} searchQuery={searchQuery} keywords="vitrin 3d obje jiroskop iris sarmal kristal origami metaball">
        <VisualizerGallery
          compact
          value={layout.visualizerStyle}
          onChange={(visualizerStyle) => setLayout({ visualizerStyle })}
        />
      </StudioCard>

      <StudioCard title="Cam, Opaklık & Film Dokusu" defaultOpen={false} searchQuery={searchQuery} keywords="cam blur opaklık glint gren vinyet">
        <SliderRow label="Arka Plan Efekt Şiddeti" valueText={`${Math.round(surface.backgroundIntensity * 100)}%`} value={surface.backgroundIntensity} min={0} max={1} step={0.05} onChange={(v) => setSurface({ backgroundIntensity: v })} />
        <SliderRow label="Panel Opaklığı" valueText={`${Math.round(surface.panelOpacity * 100)}%`} value={surface.panelOpacity} min={0.5} max={1} step={0.02} onChange={(v) => setSurface({ panelOpacity: v })} />
        <SliderRow label="Cam Bulanıklığı (Blur)" valueText={`${surface.panelBlur}px`} value={surface.panelBlur} min={0} max={24} step={2} onChange={(v) => setSurface({ panelBlur: v })} />
        <SliderRow label="Analog Film Greni" valueText={`${Math.round(surface.filmGrain * 100)}%`} value={surface.filmGrain} min={0} max={0.18} step={0.01} onChange={(v) => setSurface({ filmGrain: v })} />
        <SliderRow label="Sinematik Vinyet" valueText={`${Math.round(surface.vignette * 100)}%`} value={surface.vignette} min={0} max={0.85} step={0.05} onChange={(v) => setSurface({ vignette: v })} />
        <ToggleRow label="Nefes Alan Glow Kenarlık" checked={surface.animatedBorder} onChange={(v) => setSurface({ animatedBorder: v })} />
        <ToggleRow label="VisionOS Cam Parlaması" checked={surface.cursorGlint} onChange={(v) => setSurface({ cursorGlint: v })} />
      </StudioCard>

      <StudioCard title="Uiverse Arayüz Stilleri" defaultOpen={false} searchQuery={searchQuery} keywords="uiverse buton toggle input">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Buton Stili</div>
          <OptionGrid options={UI_BTN_OPTIONS} value={surface.uiButtonStyle} onChange={(uiButtonStyle) => setSurface({ uiButtonStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Anahtar (Toggle)</div>
          <OptionGrid options={UI_TOGGLE_OPTIONS} value={surface.uiToggleStyle} onChange={(uiToggleStyle) => setSurface({ uiToggleStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Arama / Giriş</div>
          <OptionGrid cols={3} options={UI_INPUT_OPTIONS} value={surface.uiInputStyle} onChange={(uiInputStyle) => setSurface({ uiInputStyle })} />
        </div>
      </StudioCard>
    </div>
  );
}
