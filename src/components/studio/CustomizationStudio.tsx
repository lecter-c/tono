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
  type ButtonMaterial,
  type ButtonShape,
  type ColorsConfig,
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
  { key: 'accent', label: 'Vurgu Rengi' },
  { key: 'buttonBase', label: '3D Tuş Gövdesi' },
  { key: 'buttonHousing', label: '3D Tuş Yuvası' },
  { key: 'buttonGlyph', label: '3D Sembol Rengi' },
];

const SHAPE_OPTIONS: Array<{ value: ButtonShape; label: string }> = [
  { value: 'keycap', label: 'Mekanik Keycap' },
  { value: 'disc', label: 'Disk' },
  { value: 'capsule', label: 'Kapsül' },
  { value: 'block', label: 'Blok' },
];

const MATERIAL_OPTIONS: Array<{ value: ButtonMaterial; label: string }> = [
  { value: 'matte', label: 'Mat' },
  { value: 'metal', label: 'Metalik' },
  { value: 'glass', label: 'Cam' },
  { value: 'neon', label: 'Neon' },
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

export function CustomizationStudio({ open, onOpenChange }: CustomizationStudioProps) {
  const theme = useThemeStore((s) => s.theme);
  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const setColor = useThemeStore((s) => s.setColor);
  const setGlow = useThemeStore((s) => s.setGlow);
  const setTypography = useThemeStore((s) => s.setTypography);
  const setControls3D = useThemeStore((s) => s.setControls3D);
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
          className="fixed top-12 right-0 bottom-0 z-40 flex w-[340px] max-w-[92vw] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl outline-none"
        >
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
            <div>
              <Dialog.Title className="text-sm font-semibold text-[var(--color-text)]">
                Özelleştirme Stüdyosu
              </Dialog.Title>
              <Dialog.Description className="text-[11px] text-[var(--color-muted)]">
                Tüm değişiklikler anında uygulanır ve kaydedilir.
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

          <Tabs.Root defaultValue="colors" className="flex min-h-0 flex-1 flex-col">
            <Tabs.List className="grid grid-cols-4 border-b border-[var(--color-border)] bg-[var(--color-bg)] p-1 text-[11px]">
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
                Temalar
              </Tabs.Trigger>
            </Tabs.List>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {/* TAB 1: COLORS & GLOW */}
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
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                      Glow (Parlama)
                    </h3>
                    <Switch.Root
                      checked={theme.glow.enabled}
                      onCheckedChange={(checked) => setGlow({ enabled: checked })}
                      aria-label="Glow açık"
                      className="relative h-5 w-9 rounded-full bg-[var(--color-border)] transition-colors data-[state=checked]:bg-[var(--color-accent)]"
                    >
                      <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>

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

              {/* TAB 2: TYPOGRAPHY */}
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

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span>Sabit Genişlikli Rakamlar (Süreler)</span>
                    <Switch.Root
                      checked={theme.typography.tabularNumbers}
                      onCheckedChange={(checked) => setTypography({ tabularNumbers: checked })}
                      className="relative h-5 w-9 rounded-full bg-[var(--color-border)] transition-colors data-[state=checked]:bg-[var(--color-accent)]"
                    >
                      <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                </section>
              </Tabs.Content>

              {/* TAB 3: 3D CONTROLS */}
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
                </section>

                <section className="space-y-3 border-t border-[var(--color-border)] pt-4">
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
                </section>
              </Tabs.Content>

              {/* TAB 4: PRESETS & JSON */}
              <Tabs.Content value="presets" className="space-y-5 outline-none">
                <section className="space-y-2">
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                    Hazır Temalar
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
