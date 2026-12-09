import { useState } from 'react';
import { Save } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { ThemeGallery } from '../ui/ThemeGallery';
import { Button } from '../ui/kit';
import { CURATED_FONTS, type ColorsConfig } from '../../types/theme';
import { useThemeStore } from '../../store/themeStore';
import { DesignControls } from './DesignControls';
import { SliderRow, StudioCard, ToggleRow } from './StudioPrimitives';
import { DECK_COLORS, UI_COLORS } from './studioOptionsLayout';

function ColorGrid({ items }: { items: Array<{ key: keyof ColorsConfig; label: string }> }) {
  const colors = useThemeStore((s) => s.theme.colors);
  const setColor = useThemeStore((s) => s.setColor);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {items.map(({ key, label }) => (
        <label key={key} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs">
          <span className="truncate text-[var(--color-text)]">{label}</span>
          <input type="color" value={colors[key]} onChange={(e) => setColor(key, e.target.value)} className="h-5 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
        </label>
      ))}
    </div>
  );
}

/** Çizgi roman dilinde ışıma yok (comic.css nötrler); kart gizli, kayıtlı glow verisi korunur. */
const SHOW_GLOW_CONTROLS = false;

export function DesignTab({ searchQuery }: { searchQuery: string }) {
  const theme = useThemeStore((s) => s.theme);
  const customPresets = useThemeStore((s) => s.customPresets);
  const autoTheme = useThemeStore((s) => s.autoTheme);
  const setAutoTheme = useThemeStore((s) => s.setAutoTheme);
  const saveCustomPreset = useThemeStore((s) => s.saveCustomPreset);
  const [presetName, setPresetName] = useState('');
  const setGlow = useThemeStore((s) => s.setGlow);
  const setTypography = useThemeStore((s) => s.setTypography);
  const resetThemeSection = useThemeStore((s) => s.resetThemeSection);
  const [customFontInput, setCustomFontInput] = useState('');
  const saveNamedPreset = () => {
    saveCustomPreset(presetName);
    setPresetName('');
  };
  const applyCustomFont = () => {
    if (customFontInput.trim()) setTypography({ fontFamily: customFontInput.trim() });
  };

  return (
    <div className="space-y-3">
      <StudioCard title="Tasarım dili" searchQuery={searchQuery} keywords="tasarım ton vurgu malzeme baskı köşe yoğunluk gölge yazı ikilisi">
        <DesignControls />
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
            aria-label="Tema adı"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) saveNamedPreset();
            }}
            placeholder="Tema adı..."
            className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          />
          <Button variant="primary" size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={saveNamedPreset}>
            Kaydet
          </Button>
        </div>

        <div className="border-t border-[var(--color-border)] pt-2.5">
          <ToggleRow label="Otomatik Gündüz / Gece Teması" checked={autoTheme.enabled} onChange={(enabled) => setAutoTheme({ enabled })} />
        </div>
      </StudioCard>

      <StudioCard title="Arayüz & 3D Renk Paleti" searchQuery={searchQuery} keywords="renk palet vurgu arka plan metin tuş" onReset={() => resetThemeSection('colors')}>
        <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">Arayüz Renkleri</div>
        <ColorGrid items={UI_COLORS} />
        <div className="pt-1 text-[10px] uppercase tracking-[0.12em] text-[var(--color-muted)]">3D Donanım Renkleri</div>
        <ColorGrid items={DECK_COLORS} />
      </StudioCard>

      {SHOW_GLOW_CONTROLS && (
      <StudioCard title="Glow & Işık Yayılımı" defaultOpen={false} searchQuery={searchQuery} keywords="glow parlama emisyon" onReset={() => resetThemeSection('glow')}>
        <ToggleRow label="Glow (Parlama) Açık" checked={theme.glow.enabled} onChange={(checked) => setGlow({ enabled: checked })} />
        <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs">
          <span>Glow Rengi</span>
          <input type="color" value={theme.glow.color} onChange={(e) => setGlow({ color: e.target.value })} className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
        </label>
        <SliderRow label="Arayüz Glow Şiddeti" valueText={`${Math.round(theme.glow.intensity * 100)}%`} value={theme.glow.intensity} min={0} max={1.5} step={0.05} onChange={(v) => setGlow({ intensity: v })} />
        <SliderRow label="Glow Yayılımı" valueText={`${theme.glow.spread}px`} value={theme.glow.spread} min={4} max={48} step={2} onChange={(v) => setGlow({ spread: v })} />
        <SliderRow label="3D Tuş Işık Emisyonu" valueText={theme.glow.emissive3D.toFixed(2)} value={theme.glow.emissive3D} min={0} max={2} step={0.05} onChange={(v) => setGlow({ emissive3D: v })} />
      </StudioCard>
      )}

      <StudioCard title="Yazı Tipi & Tipografi" searchQuery={searchQuery} keywords="font yazı tipi ölçek harf aralığı" onReset={() => resetThemeSection('typography')}>
        <div className="grid grid-cols-1 gap-1.5">
          {CURATED_FONTS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setTypography({ fontFamily: f.value })}
              style={{ fontFamily: `"${f.value}", sans-serif` }}
              className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                theme.typography.fontFamily === f.value
                  ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)]'
              }`}
            >
              <span>{f.label}</span>
              <span className="text-[11px] text-[var(--color-muted)]">Aa Bb 01</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={customFontInput}
            onChange={(e) => setCustomFontInput(e.target.value)}
            aria-label="Özel yazı tipi"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) applyCustomFont();
            }}
            placeholder="Sistem fontu (örn: Segoe UI)"
            className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          />
          <Button size="sm" onClick={applyCustomFont}>
            Uygula
          </Button>
        </div>
        <SliderRow label="Yazı Ölçeği" valueText={`${Math.round(theme.typography.fontScale * 100)}%`} value={theme.typography.fontScale} min={0.85} max={1.25} step={0.02} onChange={(v) => setTypography({ fontScale: v })} />
        <SliderRow label="Başlık Kalınlığı" valueText={String(theme.typography.headingWeight)} value={theme.typography.headingWeight} min={400} max={700} step={100} onChange={(v) => setTypography({ headingWeight: v })} />
        <ToggleRow label="Sabit Genişlikli Rakamlar" checked={theme.typography.tabularNumbers} onChange={(checked) => setTypography({ tabularNumbers: checked })} />
      </StudioCard>
    </div>
  );
}
