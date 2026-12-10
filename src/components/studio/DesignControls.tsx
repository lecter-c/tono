import type { ReactNode } from 'react';
import { useThemeStore } from '../../store/themeStore';
import { Segmented } from '../ui/kit';
import { FONT_PAIRS, FONT_PAIR_IDS, displayTone, type UiTone } from '../../lib/designSystem';
import { COMIC_SHADOW_OPTIONS, useComicShadowStore } from '../../lib/comicShadow';
import type {
  DesignCorners,
  DesignDensity,
  FontPairId,
} from '../../types/theme';

const TONES: Array<{ value: UiTone; label: string }> = [
  { value: 'light', label: 'Kâğıt (açık)' },
  { value: 'dark', label: 'Gece (koyu)' },
];
const CORNERS: Array<{ value: DesignCorners; label: string }> = [
  { value: 'sharp', label: 'Keskin' },
  { value: 'cut', label: 'Kesik' },
  { value: 'soft', label: 'Yumuşak' },
];
const DENSITIES: Array<{ value: DesignDensity; label: string }> = [
  { value: 'compact', label: 'Sıkı' },
  { value: 'normal', label: 'Normal' },
  { value: 'comfortable', label: 'Rahat' },
];
// Çizgi roman dilinde "Çizgi Roman" ilk sırada ve önerilen.
const FONT_ORDER: FontPairId[] = ['comic', ...FONT_PAIR_IDS.filter((id) => id !== 'comic')];

// Yalnız baskı mürekkepleri (kâğıt paleti): kırmızı, sarı, camgöbeği, magenta, yeşil + siyah.
// Eski kayıtlı vurgu değerleri geçerli kalır; normalize onları değiştirmez.
const ACCENT_SWATCHES: Array<{ value: string; label: string }> = [
  { value: '#e2402c', label: 'Kırmızı' },
  { value: '#ffcc1a', label: 'Sarı' },
  { value: '#1b98d5', label: 'Camgöbeği' },
  { value: '#de4479', label: 'Magenta' },
  { value: '#2e9e5b', label: 'Yeşil' },
  { value: '#15120f', label: 'Mürekkep siyahı' },
];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[12px] uppercase tracking-[0.12em] text-[var(--color-muted)]">{label}</div>
      {children}
    </div>
  );
}

function SegmentedRadio<T extends string>({
  label,
  options,
  value,
  onChange,
  renderOption,
  className,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  renderOption?: (opt: { value: T; label: string }) => ReactNode;
  className?: string;
}) {
  return (
    <Row label={label}>
      <Segmented<T>
        ariaLabel={label}
        className={className}
        value={value}
        onChange={onChange}
        options={options.map((opt) => ({
          value: opt.value,
          label: renderOption ? renderOption(opt) : opt.label,
        }))}
      />
    </Row>
  );
}

export function DesignControls() {
  const design = useThemeStore((s) => s.theme.design);
  const setDesign = useThemeStore((s) => s.setDesign);

  const shadow = useComicShadowStore((s) => s.shadow);
  const setShadow = useComicShadowStore((s) => s.setShadow);

  const fontOptions = FONT_ORDER.map((id) => ({ value: id, label: FONT_PAIRS[id].label }));

  return (
    <div className="space-y-3">
      <SegmentedRadio<UiTone> label="Ton" options={TONES} value={displayTone(design.tone)} onChange={(tone) => setDesign({ tone })} />

      <Row label="Vurgu">
        <div className="flex flex-wrap items-center gap-1.5">
          {ACCENT_SWATCHES.map((sw) => (
            <button
              key={sw.value}
              type="button"
              aria-label={`Vurgu rengi: ${sw.label}`}
              aria-pressed={design.accent.toLowerCase() === sw.value}
              onClick={() => setDesign({ accent: sw.value })}
              style={{ backgroundColor: sw.value }}
              className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                design.accent.toLowerCase() === sw.value ? 'border-[var(--color-text)]' : 'border-[var(--color-border)]'
              }`}
            />
          ))}
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 text-[12px] text-[var(--color-muted)]">
            <input
              type="color"
              aria-label="Özel vurgu rengi"
              value={design.accent}
              onChange={(e) => setDesign({ accent: e.target.value })}
              className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            Özel
          </label>
        </div>
      </Row>

      <SegmentedRadio label="Köşeler" options={CORNERS} value={design.corners === 'round' ? 'soft' : design.corners} onChange={(corners) => setDesign({ corners })} />
      <SegmentedRadio label="Yoğunluk" options={DENSITIES} value={design.density} onChange={(density) => setDesign({ density })} />
      <SegmentedRadio label="Gölge" options={COMIC_SHADOW_OPTIONS} value={shadow} onChange={setShadow} />
      <SegmentedRadio<FontPairId>
        label="Yazı"
        className="tm-seg-fonts"
        options={fontOptions}
        value={design.fontPair}
        onChange={(fontPair) => setDesign({ fontPair })}
        renderOption={(opt) => (
          <span className="flex flex-col items-center leading-tight">
            <span style={{ fontFamily: `"${FONT_PAIRS[opt.value].display}", sans-serif` }} className="text-base">
              Aa{opt.value === 'comic' ? ' ★' : ''}
            </span>
            <span className="-mx-1.5 max-w-[54px] text-center text-[12px] leading-[1.05] tracking-[-0.02em] whitespace-normal">{opt.label}</span>
            {opt.value === 'comic' && <span className="sr-only">Önerilen</span>}
          </span>
        )}
      />
    </div>
  );
}
