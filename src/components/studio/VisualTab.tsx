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

/** Çizgi roman dilinde cam/blur/glow yok (comic.css nötrler); bu kontroller gizli, kayıtlı değerler korunur. */
const SHOW_GLASS_GLOW_CONTROLS = false;
/** Dile uymayan seçenekler (neon/cyber/cam/aurora); mevcut seçim kayıtlıysa korunur, yalnız listelenmez. */
const HIDDEN_BG: ReadonlySet<string> = new Set(['aurora', 'orbs3d']);
const HIDDEN_SHELL: ReadonlySet<string> = new Set(['spatial']);
const HIDDEN_UI_BTN: ReadonlySet<string> = new Set(['neonBeam', 'cyberClip', 'liquidGlass']);
const HIDDEN_UI_TOGGLE: ReadonlySet<string> = new Set(['neonPill', 'cyber']);
const HIDDEN_UI_INPUT: ReadonlySet<string> = new Set(['glowFocus', 'cyber']);
const visible = <T extends { value: string }>(opts: T[], hidden: ReadonlySet<string>) => opts.filter((o) => !hidden.has(o.value));

export function VisualTab({ searchQuery }: { searchQuery: string }) {
  const layout = useThemeStore((s) => s.theme.layout);
  const surface = useThemeStore((s) => s.theme.surface);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);

  return (
    <div className="space-y-3">
      <StudioCard title="Özgün Arayüz Tasarımı" searchQuery={searchQuery} keywords="shell arayüz analog editorial hud spatial">
        <OptionGrid options={visible(SHELL_OPTIONS, HIDDEN_SHELL)} value={layout.shellDesign} onChange={(shellDesign) => setLayout({ shellDesign })} />
      </StudioCard>

      <StudioCard title="Arka Plan Efektleri" searchQuery={searchQuery} keywords="arka plan shader glsl ipek plazma 3d">
        <div className="space-y-2.5">
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">GLSL Canlı Shader</div>
          <OptionGrid options={BG_SHADER_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">Etkileşimli 2D (120fps)</div>
          <OptionGrid options={BG_INTERACTIVE_OPTIONS} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">3D Uzay</div>
          <OptionGrid cols={3} options={visible(BG_3D_OPTIONS, HIDDEN_BG)} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
          <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">Klasik</div>
          <OptionGrid options={visible(BG_CLASSIC_OPTIONS, HIDDEN_BG)} value={surface.backgroundMode} onChange={(backgroundMode) => setSurface({ backgroundMode })} />
        </div>
      </StudioCard>

      <StudioCard title="Vitrin 3D Objeleri & Görselleştirici" badge={`${VISUALIZER_CATALOG.length}`} defaultOpen={false} searchQuery={searchQuery} keywords="vitrin 3d obje jiroskop iris sarmal kristal origami metaball">
        <VisualizerGallery
          compact
          value={layout.visualizerStyle}
          onChange={(visualizerStyle) => setLayout({ visualizerStyle })}
        />
      </StudioCard>

      <StudioCard title="Opaklık & Film Dokusu" defaultOpen={false} searchQuery={searchQuery} keywords="opaklık gren vinyet film doku">
        <SliderRow label="Arka Plan Efekt Şiddeti" valueText={`${Math.round(surface.backgroundIntensity * 100)}%`} value={surface.backgroundIntensity} min={0} max={1} step={0.05} onChange={(v) => setSurface({ backgroundIntensity: v })} />
        <SliderRow label="Panel Opaklığı" valueText={`${Math.round(surface.panelOpacity * 100)}%`} value={surface.panelOpacity} min={0.5} max={1} step={0.02} onChange={(v) => setSurface({ panelOpacity: v })} />
        {SHOW_GLASS_GLOW_CONTROLS && (
          <SliderRow label="Cam Bulanıklığı (Blur)" valueText={`${surface.panelBlur}px`} value={surface.panelBlur} min={0} max={24} step={2} onChange={(v) => setSurface({ panelBlur: v })} />
        )}
        <SliderRow label="Analog Film Greni" valueText={`${Math.round(surface.filmGrain * 100)}%`} value={surface.filmGrain} min={0} max={0.18} step={0.01} onChange={(v) => setSurface({ filmGrain: v })} />
        <SliderRow label="Sinematik Vinyet" valueText={`${Math.round(surface.vignette * 100)}%`} value={surface.vignette} min={0} max={0.85} step={0.05} onChange={(v) => setSurface({ vignette: v })} />
        {SHOW_GLASS_GLOW_CONTROLS && (
          <>
            <ToggleRow label="Nefes Alan Glow Kenarlık" checked={surface.animatedBorder} onChange={(v) => setSurface({ animatedBorder: v })} />
            <ToggleRow label="VisionOS Cam Parlaması" checked={surface.cursorGlint} onChange={(v) => setSurface({ cursorGlint: v })} />
          </>
        )}
      </StudioCard>

      <StudioCard title="Uiverse Arayüz Stilleri" defaultOpen={false} searchQuery={searchQuery} keywords="uiverse buton toggle input">
        <div className="space-y-2">
          <div className="text-[11px] text-[var(--color-muted)]">Buton Stili</div>
          <OptionGrid options={visible(UI_BTN_OPTIONS, HIDDEN_UI_BTN)} value={surface.uiButtonStyle} onChange={(uiButtonStyle) => setSurface({ uiButtonStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Anahtar (Toggle)</div>
          <OptionGrid options={visible(UI_TOGGLE_OPTIONS, HIDDEN_UI_TOGGLE)} value={surface.uiToggleStyle} onChange={(uiToggleStyle) => setSurface({ uiToggleStyle })} />
          <div className="pt-1 text-[11px] text-[var(--color-muted)]">Arama / Giriş</div>
          <OptionGrid cols={3} options={visible(UI_INPUT_OPTIONS, HIDDEN_UI_INPUT)} value={surface.uiInputStyle} onChange={(uiInputStyle) => setSurface({ uiInputStyle })} />
        </div>
      </StudioCard>
    </div>
  );
}
