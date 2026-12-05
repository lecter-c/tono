import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import { Download, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { useThemeStore } from '../../store/themeStore';
import {
  CURATED_FONTS,
  type BackgroundMode,
  type ButtonMaterial,
  type ButtonShape,
  type CarouselAnimation,
  type ChassisStyle,
  type ColorsConfig,
  type GlyphStyle,
  type Light3DMode,
  type ListDockPosition,
  type ProgressBarStyle,
  type RimStyle,
  type ShellDesign,
  type SidebarPosition,
  type UiButtonStyle,
  type UiInputStyle,
  type UiToggleStyle,
  type VolumeControlMode,
} from '../../types/theme';

interface CustomizationStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const COLOR_FIELDS: Array<{ key: keyof ColorsConfig; label: string }> = [
  { key: 'bg', label: 'Arka Plan' },
  { key: 'surface', label: 'Panel Yüzeyi' },
  { key: 'surfaceElevated', label: 'Yükseltilmiş Yüzey' },
  { key: 'border', label: 'Kenarlık' },
  { key: 'text', label: 'Ana Metin' },
  { key: 'muted', label: 'İkincil Metin' },
  { key: 'accent', label: 'Vurgu Rengi 1' },
  { key: 'accentSecondary', label: 'Vurgu Rengi 2' },
  { key: 'buttonBase', label: '3D Tuş Gövdesi' },
  { key: 'buttonHousing', label: '3D Tuş Yuvası' },
  { key: 'buttonGlyph', label: '3D Sembol Rengi' },
];

const SHAPE_OPTIONS: Array<{ value: ButtonShape; label: string }> = [
  { value: 'keycap', label: 'Mekanik Keycap' },
  { value: 'disc', label: 'Disk' },
  { value: 'capsule', label: 'Kapsül' },
  { value: 'block', label: 'Blok' },
  { value: 'octagon', label: '✦ Sekizgen' },
  { value: 'diamond', label: '✦ Kristal Prizma' },
  { value: 'arcade', label: '✦ Arcade Kubbe' },
  { value: 'minimalTile', label: '✦ İnce Plaka' },
];

const MATERIAL_OPTIONS: Array<{ value: ButtonMaterial; label: string }> = [
  { value: 'matte', label: 'Mat PBT' },
  { value: 'ceramic', label: '✦ Seramik' },
  { value: 'brushed', label: '✦ Fırçalı Alüminyum' },
  { value: 'gold', label: '✦ Pirinç / Altın' },
  { value: 'metal', label: 'Titanyum' },
  { value: 'chrome', label: 'Krom Ayna' },
  { value: 'carbon', label: 'Karbon Fiber' },
  { value: 'holographic', label: 'Holografik' },
  { value: 'glass', label: 'Buzlu Cam' },
  { value: 'neon', label: 'Neon Akrilik' },
];

const CHASSIS_STYLE_OPTIONS: Array<{ value: ChassisStyle; label: string }> = [
  { value: 'matte', label: 'Mat Anodize' },
  { value: 'carbon', label: 'Karbon Şasi' },
  { value: 'minimal', label: 'İnce Çerçeve' },
  { value: 'glass', label: 'Füme Cam' },
  { value: 'floating', label: 'Tablasız (Yüzen)' },
];

const GLYPH_STYLE_OPTIONS: Array<{ value: GlyphStyle; label: string }> = [
  { value: 'crisp', label: 'Net Lazer' },
  { value: 'neon', label: 'Parlak Neon' },
  { value: 'etched', label: 'Oyma / Gömülü' },
  { value: 'dualTone', label: 'Çift Ton' },
];

const RIM_STYLE_OPTIONS: Array<{ value: RimStyle; label: string }> = [
  { value: 'none', label: 'Sade' },
  { value: 'thin', label: 'İnce Hat' },
  { value: 'underlight', label: 'Alt Işık' },
  { value: 'dualGlow', label: 'Çift Renk' },
];

const BG_OPTIONS: Array<{ value: BackgroundMode; label: string }> = [
  { value: 'silkShader', label: '✦ GLSL Sıvı İpek' },
  { value: 'plasmaShader', label: '✦ GLSL Plazma' },
  { value: 'threads', label: '✦ İplik Dalgaları' },
  { value: 'magnetGrid', label: '✦ Manyetik Alan' },
  { value: 'constellation', label: '✦ Etkileşimli Ağ' },
  { value: 'fluidTrail', label: '✦ Sıvı Işık İzi' },
  { value: 'orbs3d', label: '3D Cam Küreler' },
  { value: 'wave3d', label: '3D Dalga Uzayı' },
  { value: 'particles3d', label: '3D Parçacık' },
  { value: 'aurora', label: 'Aurora Işık' },
  { value: 'dots', label: 'Nokta Matris' },
  { value: 'grid', label: 'Teknik Izgara' },
  { value: 'scanlines', label: 'CRT Tarama' },
  { value: 'solid', label: 'Düz Renk' },
];

const PROGRESS_OPTIONS: Array<{ value: ProgressBarStyle; label: string }> = [
  { value: 'neon', label: 'Neon Tüp' },
  { value: 'segmented', label: 'LED Segment' },
  { value: 'line', label: 'İnce Çizgi' },
  { value: 'block', label: 'Kalın Blok' },
];

const CAROUSEL_OPTIONS: Array<{ value: CarouselAnimation; label: string }> = [
  { value: 'cascade', label: '3D Şelale' },
  { value: 'coverflow', label: '3D CoverFlow' },
  { value: 'orbit', label: '3D Yörünge' },
  { value: 'flip', label: '3D Çevirme' },
  { value: 'fan', label: '3D Yelpaze' },
];

const SHELL_OPTIONS: Array<{ value: ShellDesign; label: string }> = [
  { value: 'hardware', label: 'Analog Deck' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'tactical', label: 'Taktik HUD' },
  { value: 'spatial', label: 'Spatial Cam' },
];

const DOCK_POS_OPTIONS: Array<{ value: ListDockPosition; label: string }> = [
  { value: 'top', label: 'Üstte' },
  { value: 'left', label: 'Solda (Yan Yana)' },
  { value: 'right', label: 'Sağda (Yan Yana)' },
  { value: 'bottom', label: 'Altta' },
];

const SIDEBAR_OPTIONS: Array<{ value: SidebarPosition; label: string }> = [
  { value: 'left', label: 'Sol' },
  { value: 'right', label: 'Sağ' },
  { value: 'hidden', label: 'Gizli' },
];

const VOLUME_OPTIONS: Array<{ value: VolumeControlMode; label: string }> = [
  { value: '3d', label: 'Sadece 3D' },
  { value: '2d', label: 'Sadece 2D' },
  { value: 'both', label: 'İkisi Birden' },
];

const LIGHT_MODE_OPTIONS: Array<{ value: Light3DMode; label: string }> = [
  { value: 'mouse', label: 'Mouse Takip' },
  { value: 'orbit', label: 'Gezen Spot' },
  { value: 'manual', label: 'Manuel' },
];

const UI_BTN_OPTIONS: Array<{ value: UiButtonStyle; label: string }> = [
  { value: 'pushable3d', label: '3D Basmalı' },
  { value: 'neonBeam', label: 'Neon Işın' },
  { value: 'cyberClip', label: 'Cyber Kesim' },
  { value: 'liquidGlass', label: 'Sıvı Cam' },
  { value: 'neumorph', label: 'Neumorph' },
  { value: 'minimal', label: 'Minimal' },
];

const UI_TOGGLE_OPTIONS: Array<{ value: UiToggleStyle; label: string }> = [
  { value: 'neonPill', label: 'Neon Kapsül' },
  { value: 'tactile3d', label: '3D Yuvalı' },
  { value: 'cyber', label: 'Cyber' },
  { value: 'minimal', label: 'Minimal' },
];

const UI_INPUT_OPTIONS: Array<{ value: UiInputStyle; label: string }> = [
  { value: 'glowFocus', label: 'Glow Odak' },
  { value: 'recessed', label: 'Gömülü' },
  { value: 'cyber', label: 'Cyber' },
];

function SliderRow({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--color-text)]">{label}</span>
        <span className="tabular-nums text-[var(--color-muted)]">{valueText}</span>
      </div>
      <Slider.Root
        className="relative flex h-5 w-full touch-none items-center select-none"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--color-surface-elevated)]">
          <Slider.Range className="absolute h-full rounded-full bg-[var(--color-accent)]" />
        </Slider.Track>
        <Slider.Thumb className="block h-3.5 w-3.5 rounded-full border border-[var(--color-bg)] bg-[var(--color-accent)] shadow focus:outline-none" />
      </Slider.Root>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-[var(--color-text)]">{label}</span>
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="uiverse-toggle relative h-5 w-9 rounded-full bg-[var(--color-border)] data-[state=checked]:bg-[var(--color-accent)]"
      >
        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
    </div>
  );
}

export function CustomizationStudio({ open, onOpenChange }: CustomizationStudioProps) {
  const theme = useThemeStore((s) => s.theme);
  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const autoTheme = useThemeStore((s) => s.autoTheme);
  const setColor = useThemeStore((s) => s.setColor);
  const setGlow = useThemeStore((s) => s.setGlow);
  const setTypography = useThemeStore((s) => s.setTypography);
  const setControls3D = useThemeStore((s) => s.setControls3D);
  const setLayout = useThemeStore((s) => s.setLayout);
  const setSurface = useThemeStore((s) => s.setSurface);
  const setCustomCss = useThemeStore((s) => s.setCustomCss);
  const setAutoTheme = useThemeStore((s) => s.setAutoTheme);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const saveCustomPreset = useThemeStore((s) => s.saveCustomPreset);
  const deleteCustomPreset = useThemeStore((s) => s.deleteCustomPreset);
  const exportThemeJson = useThemeStore((s) => s.exportThemeJson);
  const importThemeJson = useThemeStore((s) => s.importThemeJson);
  const resetTheme = useThemeStore((s) => s.resetTheme);

  const [presetName, setPresetName] = useState('');
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [jsonFeedback, setJsonFeedback] = useState<string | null>(null);
  const [customFontInput, setCustomFontInput] = useState('');

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed top-0 right-0 bottom-0 z-40 flex w-[380px] max-w-[94vw] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl outline-none"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
            <div>
              <Dialog.Title className="text-sm font-semibold text-[var(--color-text)]">
                Özelleştirme Stüdyosu
              </Dialog.Title>
              <Dialog.Description className="text-[11px] text-[var(--color-muted)]">
                Hyprland düzen, cam yüzey, 3D donanım, font ve özel CSS.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Stüdyoyu kapat"
                className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <Tabs.Root defaultValue="layout" className="flex min-h-0 flex-1 flex-col">
            <Tabs.List className="grid grid-cols-3 gap-1 border-b border-[var(--color-border)] bg-[var(--color-bg)] p-1.5 text-[11px]">
              <Tabs.Trigger
                value="layout"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                Düzen
              </Tabs.Trigger>
              <Tabs.Trigger
                value="surface"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                Yüzey
              </Tabs.Trigger>
              <Tabs.Trigger
                value="colors"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                Renk & Glow
              </Tabs.Trigger>
              <Tabs.Trigger
                value="font"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                Font
              </Tabs.Trigger>
              <Tabs.Trigger
                value="3d"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                3D Tuşlar
              </Tabs.Trigger>
              <Tabs.Trigger
                value="presets"
                className="rounded py-1.5 text-[var(--color-muted)] data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
              >
                Temalar & CSS
              </Tabs.Trigger>
            </Tabs.List>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {/* TAB 1: HYPRLAND LAYOUT */}
              <Tabs.Content value="layout" className="space-y-4 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Özgün Arayüz Tasarımı
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHELL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLayout({ shellDesign: opt.value })}
                        className={`uiverse-btn rounded-md border py-1.5 text-xs ${
                          theme.layout.shellDesign === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Liste & Oynatıcı Konumu (Sürükle: ⋮⋮)
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DOCK_POS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLayout({ listDockPosition: opt.value })}
                        className={`uiverse-btn rounded-md border py-1.5 text-xs ${
                          theme.layout.listDockPosition === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Pencere Geometrisi (Hyprland)
                  </h3>
                  <SliderRow
                    label="Panel Boşluğu (Gap)"
                    valueText={`${theme.layout.gap}px`}
                    value={theme.layout.gap}
                    min={0}
                    max={20}
                    step={2}
                    onChange={(v) => setLayout({ gap: v })}
                  />
                  <SliderRow
                    label="Köşe Yuvarlaklığı (Radius)"
                    valueText={`${theme.layout.radius}px`}
                    value={theme.layout.radius}
                    min={0}
                    max={24}
                    step={2}
                    onChange={(v) => setLayout({ radius: v })}
                  />
                  <SliderRow
                    label="Kenarlık Kalınlığı"
                    valueText={`${theme.layout.borderWidth}px`}
                    value={theme.layout.borderWidth}
                    min={0}
                    max={3}
                    step={1}
                    onChange={(v) => setLayout({ borderWidth: v })}
                  />
                  <SliderRow
                    label="Satır Yoğunluğu"
                    valueText={`${theme.layout.rowHeight}px`}
                    value={theme.layout.rowHeight}
                    min={34}
                    max={56}
                    step={2}
                    onChange={(v) => setLayout({ rowHeight: v })}
                  />
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Kenar Çubuğu Konumu
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SIDEBAR_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLayout({ sidebarPosition: opt.value })}
                        className={`rounded-md border py-1.5 text-xs transition-colors ${
                          theme.layout.sidebarPosition === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {theme.layout.sidebarPosition !== 'hidden' && (
                    <SliderRow
                      label="Kenar Çubuğu Genişliği"
                      valueText={`${theme.layout.sidebarWidth}px`}
                      value={theme.layout.sidebarWidth}
                      min={180}
                      max={320}
                      step={8}
                      onChange={(v) => setLayout({ sidebarWidth: v })}
                    />
                  )}
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    3D Çalma Listesi Çark Animasyonu
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAROUSEL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLayout({ carouselAnimation: opt.value })}
                        className={`uiverse-btn rounded-md border py-1.5 text-xs transition-colors ${
                          theme.layout.carouselAnimation === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    İlerleme Çubuğu Stili
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PROGRESS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLayout({ progressStyle: opt.value })}
                        className={`rounded-md border py-1.5 text-xs transition-colors ${
                          theme.layout.progressStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2.5 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Görünürlük
                  </h3>
                  <ToggleRow
                    label="Yüzen Alt Dock"
                    checked={theme.layout.floatingDock}
                    onChange={(v) => setLayout({ floatingDock: v })}
                  />
                  <ToggleRow
                    label="Üst Barı Göster"
                    checked={theme.layout.showTopBar}
                    onChange={(v) => setLayout({ showTopBar: v })}
                  />
                  <ToggleRow
                    label="Sıra Numarası (#)"
                    checked={theme.layout.showRowIndex}
                    onChange={(v) => setLayout({ showRowIndex: v })}
                  />
                  <ToggleRow
                    label="Sanatçı Sütunu"
                    checked={theme.layout.showArtist}
                    onChange={(v) => setLayout({ showArtist: v })}
                  />
                  <ToggleRow
                    label="Süre Sütunu"
                    checked={theme.layout.showDuration}
                    onChange={(v) => setLayout({ showDuration: v })}
                  />
                  <ToggleRow
                    label="Liste İçi Filtre Kutusu"
                    checked={theme.layout.showFilterBar}
                    onChange={(v) => setLayout({ showFilterBar: v })}
                  />
                </section>
              </Tabs.Content>

              {/* TAB 2: SURFACE & AMBIENT BACKGROUND */}
              <Tabs.Content value="surface" className="space-y-5 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Arka Plan Efekti
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BG_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSurface({ backgroundMode: opt.value })}
                        className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${
                          theme.surface.backgroundMode === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Cam & Opaklık (Liquid Glass)
                  </h3>
                  <SliderRow
                    label="Arka Plan Efekt Şiddeti"
                    valueText={`${Math.round(theme.surface.backgroundIntensity * 100)}%`}
                    value={theme.surface.backgroundIntensity}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(v) => setSurface({ backgroundIntensity: v })}
                  />
                  <SliderRow
                    label="Panel Opaklığı"
                    valueText={`${Math.round(theme.surface.panelOpacity * 100)}%`}
                    value={theme.surface.panelOpacity}
                    min={0.5}
                    max={1}
                    step={0.02}
                    onChange={(v) => setSurface({ panelOpacity: v })}
                  />
                  <SliderRow
                    label="Cam Bulanıklığı (Blur)"
                    valueText={`${theme.surface.panelBlur}px`}
                    value={theme.surface.panelBlur}
                    min={0}
                    max={24}
                    step={2}
                    onChange={(v) => setSurface({ panelBlur: v })}
                  />
                  <ToggleRow
                    label="Nefes Alan Glow Kenarlık"
                    checked={theme.surface.animatedBorder}
                    onChange={(v) => setSurface({ animatedBorder: v })}
                  />
                  <ToggleRow
                    label="VisionOS Cam Parlaması (Glint)"
                    checked={theme.surface.cursorGlint}
                    onChange={(v) => setSurface({ cursorGlint: v })}
                  />
                  <SliderRow
                    label="Analog Film Greni"
                    valueText={`${Math.round(theme.surface.filmGrain * 100)}%`}
                    value={theme.surface.filmGrain}
                    min={0}
                    max={0.18}
                    step={0.01}
                    onChange={(v) => setSurface({ filmGrain: v })}
                  />
                  <SliderRow
                    label="Sinematik Vinyet Derinliği"
                    valueText={`${Math.round(theme.surface.vignette * 100)}%`}
                    value={theme.surface.vignette}
                    min={0}
                    max={0.85}
                    step={0.05}
                    onChange={(v) => setSurface({ vignette: v })}
                  />
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Uiverse Arayüz Tuş Stili
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {UI_BTN_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSurface({ uiButtonStyle: opt.value })}
                        className={`uiverse-btn rounded-md border px-2.5 py-2 text-xs ${
                          theme.surface.uiButtonStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <h3 className="pt-1 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Uiverse Anahtar (Toggle) Stili
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {UI_TOGGLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSurface({ uiToggleStyle: opt.value })}
                        className={`uiverse-btn rounded-md border px-2.5 py-1.5 text-xs ${
                          theme.surface.uiToggleStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <h3 className="pt-1 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Uiverse Arama / Giriş Stili
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {UI_INPUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSurface({ uiInputStyle: opt.value })}
                        className={`uiverse-btn rounded-md border py-1.5 text-xs ${
                          theme.surface.uiInputStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>
              </Tabs.Content>

              {/* TAB 3: COLORS & GLOW */}
              <Tabs.Content value="colors" className="space-y-5 outline-none">
                <section className="space-y-2.5">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Renk Paleti
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {COLOR_FIELDS.map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate text-[var(--color-text)]">{label}</span>
                        <input
                          type="color"
                          value={theme.colors[key]}
                          onChange={(e) => setColor(key, e.target.value)}
                          className="h-5 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </label>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <ToggleRow
                    label="Glow (Parlama) Açık"
                    checked={theme.glow.enabled}
                    onChange={(checked) => setGlow({ enabled: checked })}
                  />

                  <label className="flex cursor-pointer items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs">
                    <span>Glow Rengi</span>
                    <input
                      type="color"
                      value={theme.glow.color}
                      onChange={(e) => setGlow({ color: e.target.value })}
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>

                  <SliderRow
                    label="Arayüz Glow Şiddeti"
                    valueText={`${Math.round(theme.glow.intensity * 100)}%`}
                    value={theme.glow.intensity}
                    min={0}
                    max={1.5}
                    step={0.05}
                    onChange={(v) => setGlow({ intensity: v })}
                  />

                  <SliderRow
                    label="Glow Yayılımı"
                    valueText={`${theme.glow.spread}px`}
                    value={theme.glow.spread}
                    min={4}
                    max={48}
                    step={2}
                    onChange={(v) => setGlow({ spread: v })}
                  />

                  <SliderRow
                    label="3D Tuş Işık Emisyonu"
                    valueText={theme.glow.emissive3D.toFixed(2)}
                    value={theme.glow.emissive3D}
                    min={0}
                    max={2}
                    step={0.05}
                    onChange={(v) => setGlow({ emissive3D: v })}
                  />
                </section>
              </Tabs.Content>

              {/* TAB 4: TYPOGRAPHY */}
              <Tabs.Content value="font" className="space-y-5 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Yazı Tipi (Font)
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {CURATED_FONTS.map((f) => {
                      const active = theme.typography.fontFamily === f.value;
                      return (
                        <button
                          key={f.value}
                          type="button"
                          onClick={() => setTypography({ fontFamily: f.value })}
                          style={{ fontFamily: `"${f.value}", sans-serif` }}
                          className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                            active
                              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                              : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                          }`}
                        >
                          <span>{f.label}</span>
                          <span className="text-[11px] text-[var(--color-muted)]">Aa Bb 01</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={customFontInput}
                      onChange={(e) => setCustomFontInput(e.target.value)}
                      placeholder="Sistem fontu adı (örn: Segoe UI)"
                      className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customFontInput.trim()) {
                          setTypography({ fontFamily: customFontInput.trim() });
                        }
                      }}
                      className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]"
                    >
                      Uygula
                    </button>
                  </div>
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <SliderRow
                    label="Yazı Ölçeği"
                    valueText={`${Math.round(theme.typography.fontScale * 100)}%`}
                    value={theme.typography.fontScale}
                    min={0.85}
                    max={1.25}
                    step={0.02}
                    onChange={(v) => setTypography({ fontScale: v })}
                  />

                  <SliderRow
                    label="Başlık Kalınlığı"
                    valueText={String(theme.typography.headingWeight)}
                    value={theme.typography.headingWeight}
                    min={400}
                    max={700}
                    step={100}
                    onChange={(v) => setTypography({ headingWeight: v })}
                  />

                  <SliderRow
                    label="Harf Aralığı"
                    valueText={`${theme.typography.letterSpacing.toFixed(2)}em`}
                    value={theme.typography.letterSpacing}
                    min={-0.03}
                    max={0.12}
                    step={0.01}
                    onChange={(v) => setTypography({ letterSpacing: v })}
                  />

                  <ToggleRow
                    label="Sabit Genişlikli Rakamlar (Süreler)"
                    checked={theme.typography.tabularNumbers}
                    onChange={(checked) => setTypography({ tabularNumbers: checked })}
                  />
                </section>
              </Tabs.Content>

              {/* TAB 5: 3D CONTROLS */}
              <Tabs.Content value="3d" className="space-y-5 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    3D Tuş Geometrisi
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setControls3D({ shape: opt.value })}
                        className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${
                          theme.controls3D.shape === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    3D Yüzey Materyali
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MATERIAL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setControls3D({ material: opt.value })}
                        className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${
                          theme.controls3D.material === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Sembol Netlik & Işık Stili
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {GLYPH_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setControls3D({ glyphStyle: opt.value })}
                        className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                          theme.controls3D.glyphStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <h3 className="pt-2 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Tuş Kenar Çerçeve Işığı (Rim)
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {RIM_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setControls3D({ rimStyle: opt.value })}
                        className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                          theme.controls3D.rimStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <h3 className="pt-2 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Alt Tabla (Şasi) Stili
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CHASSIS_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setControls3D({
                            chassisStyle: opt.value,
                            showChassis: opt.value !== 'floating',
                          })
                        }
                        className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                          theme.controls3D.chassisStyle === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Karıştır & Tekrarla Modu
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setControls3D({ secondaryControlMode: '3d' })}
                      className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${
                        theme.controls3D.secondaryControlMode === '3d'
                          ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                      }`}
                    >
                      3D Fiziksel Tuş
                    </button>
                    <button
                      type="button"
                      onClick={() => setControls3D({ secondaryControlMode: '2d' })}
                      className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${
                        theme.controls3D.secondaryControlMode === '2d'
                          ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                      }`}
                    >
                      2D Minimal İkon
                    </button>
                  </div>

                  <h3 className="pt-2 text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Ses Kontrol Stili
                  </h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VOLUME_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setControls3D({ volumeControlMode: opt.value })}
                        className={`rounded-md border py-1.5 text-xs transition-colors ${
                          theme.controls3D.volumeControlMode === opt.value
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <ToggleRow
                    label="3D Donanım Alt Tablası (Chassis)"
                    checked={theme.controls3D.showChassis}
                    onChange={(v) => setControls3D({ showChassis: v })}
                  />
                  <ToggleRow
                    label="Alt Tabla Ön LED Çizgisi"
                    checked={theme.controls3D.showLedStrip}
                    onChange={(v) => setControls3D({ showLedStrip: v })}
                  />
                  <ToggleRow
                    label="Çalarken Işık Nabzı"
                    checked={theme.controls3D.idlePulse}
                    onChange={(v) => setControls3D({ idlePulse: v })}
                  />
                  <ToggleRow
                    label="Mekanik 3D Tuş & Çark Sesleri"
                    checked={theme.controls3D.tactileSound}
                    onChange={(v) => setControls3D({ tactileSound: v })}
                  />
                  {theme.controls3D.tactileSound && (
                    <SliderRow
                      label="Mekanik Ses Şiddeti"
                      valueText={`${Math.round(theme.controls3D.tactileVolume * 100)}%`}
                      value={theme.controls3D.tactileVolume}
                      min={0.05}
                      max={1}
                      step={0.05}
                      onChange={(v) => setControls3D({ tactileVolume: v })}
                    />
                  )}
                  <SliderRow
                    label="Tuş Ölçeği"
                    valueText={`${Math.round(theme.controls3D.buttonScale * 100)}%`}
                    value={theme.controls3D.buttonScale}
                    min={0.75}
                    max={1.25}
                    step={0.03}
                    onChange={(v) => setControls3D({ buttonScale: v })}
                  />
                  <SliderRow
                    label="Tuş Aralığı"
                    valueText={`${Math.round(theme.controls3D.buttonSpacing * 100)}%`}
                    value={theme.controls3D.buttonSpacing}
                    min={0.85}
                    max={1.25}
                    step={0.03}
                    onChange={(v) => setControls3D({ buttonSpacing: v })}
                  />
                  <SliderRow
                    label="Basma Derinliği (Z Ekseni)"
                    valueText={theme.controls3D.pressDepth.toFixed(2)}
                    value={theme.controls3D.pressDepth}
                    min={0.08}
                    max={0.35}
                    step={0.01}
                    onChange={(v) => setControls3D({ pressDepth: v })}
                  />
                  <SliderRow
                    label="3D Perspektif Açısı"
                    valueText={`${theme.controls3D.cameraAngle}°`}
                    value={theme.controls3D.cameraAngle}
                    min={0}
                    max={42}
                    step={1}
                    onChange={(v) => setControls3D({ cameraAngle: v })}
                  />
                  <SliderRow
                    label="Sahne Işık Şiddeti"
                    valueText={`${Math.round(theme.controls3D.lightIntensity * 100)}%`}
                    value={theme.controls3D.lightIntensity}
                    min={0.4}
                    max={2.2}
                    step={0.05}
                    onChange={(v) => setControls3D({ lightIntensity: v })}
                  />

                  <div className="space-y-2 pt-2">
                    <h4 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                      3D Işık Hareketi
                    </h4>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LIGHT_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setControls3D({ lightMode: opt.value })}
                          className={`uiverse-btn rounded-md border py-1.5 text-xs ${
                            theme.controls3D.lightMode === opt.value
                              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                              : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {theme.controls3D.lightMode === 'manual' && (
                    <>
                      <SliderRow
                        label="Işık Yatay Konumu (Sol ↔ Sağ)"
                        valueText={theme.controls3D.lightX.toFixed(1)}
                        value={theme.controls3D.lightX}
                        min={-8}
                        max={8}
                        step={0.5}
                        onChange={(v) => setControls3D({ lightX: v })}
                      />
                      <SliderRow
                        label="Işık Yüksekliği"
                        valueText={theme.controls3D.lightY.toFixed(1)}
                        value={theme.controls3D.lightY}
                        min={1}
                        max={9}
                        step={0.5}
                        onChange={(v) => setControls3D({ lightY: v })}
                      />
                    </>
                  )}
                </section>
              </Tabs.Content>

              {/* TAB 6: PRESETS, LIVE CUSTOM CSS & JSON */}
              <Tabs.Content value="presets" className="space-y-5 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Hazır Rice Temaları ({BUILT_IN_PRESETS.length})
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {BUILT_IN_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs transition-colors ${
                          activePresetId === p.id
                            ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                            : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
                        }`}
                      >
                        <span>{p.name}</span>
                        <span className="flex items-center gap-1">
                          <span
                            className="h-3 w-3 rounded-full border border-white/20"
                            style={{ backgroundColor: p.theme.colors.bg }}
                          />
                          <span
                            className="h-3 w-3 rounded-full border border-white/20"
                            style={{ backgroundColor: p.theme.colors.accent }}
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Kendi Temanı Kaydet
                  </h3>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Tema adı..."
                      className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        saveCustomPreset(presetName);
                        setPresetName('');
                      }}
                      className="flex items-center gap-1 rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-black"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Kaydet</span>
                    </button>
                  </div>

                  {customPresets.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      {customPresets.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => applyPreset(p.id)}
                            className="flex-1 truncate text-left text-[var(--color-text)] hover:text-[var(--color-accent)]"
                          >
                            {p.name}
                          </button>
                          <button
                            type="button"
                            aria-label={`${p.name} temasını sil`}
                            onClick={() => deleteCustomPreset(p.id)}
                            className="rounded p-1 text-[var(--color-muted)] hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
                  <ToggleRow
                    label="Otomatik Gündüz / Gece Teması"
                    checked={autoTheme.enabled}
                    onChange={(enabled) => setAutoTheme({ enabled })}
                  />
                  {autoTheme.enabled && (
                    <div className="space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 text-xs">
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-[var(--color-muted)]">Gündüz ({autoTheme.dayStartHour}:00)</span>
                        <select
                          value={autoTheme.dayPresetId}
                          onChange={(e) => setAutoTheme({ dayPresetId: e.target.value })}
                          className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] text-[var(--color-text)]"
                        >
                          {[...BUILT_IN_PRESETS, ...customPresets].map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center justify-between gap-2">
                        <span className="text-[var(--color-muted)]">Gece ({autoTheme.nightStartHour}:00)</span>
                        <select
                          value={autoTheme.nightPresetId}
                          onChange={(e) => setAutoTheme({ nightPresetId: e.target.value })}
                          className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px] text-[var(--color-text)]"
                        >
                          {[...BUILT_IN_PRESETS, ...customPresets].map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Canlı Özel CSS (Spicetify Tarzı)
                  </h3>
                  <textarea
                    rows={5}
                    value={theme.customCss}
                    onChange={(e) => setCustomCss(e.target.value)}
                    placeholder="/* İstediğin CSS kuralını anında uygula */\n.deck-panel { box-shadow: 0 8px 30px rgba(0,0,0,0.5); }"
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
                  />
                </section>

                <section className="space-y-2 border-t border-[var(--color-border)] pt-4">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    JSON Dışa / İçe Aktar
                  </h3>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setJsonBuffer(exportThemeJson());
                        setJsonFeedback('Mevcut tema JSON olarak oluşturuldu.');
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 text-xs hover:border-[var(--color-accent)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Dışa Aktar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = importThemeJson(jsonBuffer);
                        setJsonFeedback(
                          res.ok ? 'Tema başarıyla yüklendi.' : (res.error ?? 'Geçersiz JSON.')
                        );
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 text-xs hover:border-[var(--color-accent)]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>İçe Aktar</span>
                    </button>
                  </div>

                  <textarea
                    rows={4}
                    value={jsonBuffer}
                    onChange={(e) => setJsonBuffer(e.target.value)}
                    placeholder="Tema JSON verisini buraya yapıştırabilirsin..."
                    className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-2 font-mono text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
                  />
                  {jsonFeedback && (
                    <p className="text-[11px] text-[var(--color-muted)]">{jsonFeedback}</p>
                  )}

                  <button
                    type="button"
                    onClick={resetTheme}
                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] py-1.5 text-xs text-[var(--color-muted)] hover:border-rose-500/60 hover:text-rose-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Varsayılana Sıfırla</span>
                  </button>
                </section>
              </Tabs.Content>
            </div>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
