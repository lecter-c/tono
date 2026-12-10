import { useId, useState, type ReactNode } from 'react';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { InkRule, Sticker } from '../comic';
import '../../styles/comic-studio.css';

export function StudioCard({
  title,
  badge,
  defaultOpen = true,
  searchQuery = '',
  keywords = '',
  onReset,
  children,
}: {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  searchQuery?: string;
  keywords?: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const q = searchQuery.trim().toLowerCase();
  if (q && !title.toLowerCase().includes(q) && !keywords.toLowerCase().includes(q)) {
    return null;
  }
  const isOpen = q ? true : open;

  return (
    <section className="tm-card" data-open={isOpen || undefined}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={isOpen}
        className="tm-card__head"
      >
        <span className="tm-card__lead">
          {isOpen ? <ChevronDown className="tm-card__chev" /> : <ChevronRight className="tm-card__chev" />}
          <span className="tm-card__title">{title}</span>
        </span>
        {badge && <span className="tm-card__badge">{badge}</span>}
      </button>
      {isOpen && (
        <div className="tm-card__body">
          <InkRule seed={title} height={8} className="tm-card__rule" />
          {children}
          {onReset && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onReset}
                className="tm-card__reset"
              >
                Bu bölümü sıfırla
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Seçili kart köşesindeki "SEÇİLİ" etiketi (ekran okuyucudan gizli; durum aria-pressed ile bildirilir). */
export function ChosenTag() {
  return (
    <span className="tm-chosen" aria-hidden="true">
      <Sticker color="red" rotate={-4}>SEÇİLİ</Sticker>
    </span>
  );
}

export function SliderRow({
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
    <div className="tm-slider">
      <div className="tm-slider__top">
        <span className="tm-slider__label">{label}</span>
        <span className="tm-slider__value">{valueText}</span>
      </div>
      <Slider.Root
        className="tm-slider__root relative flex h-6 w-full touch-none items-center select-none"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      >
        <Slider.Track className="tm-slider__track relative grow">
          <Slider.Range className="tm-slider__range absolute h-full" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={label}
          className="tm-slider__thumb block focus:outline-none"
        />
      </Slider.Root>
    </div>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange,
  disabled,
  busy,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const id = useId();
  return (
    <div className={`tm-toggle ${disabled || busy ? 'opacity-60' : ''}`}>
      <label htmlFor={id} className="tm-toggle__label">{label}</label>
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-busy={busy || undefined}
        className="uiverse-toggle tm-switch relative"
      >
        <Switch.Thumb className="tm-switch__thumb block" />
      </Switch.Root>
    </div>
  );
}

export function OptionGrid<T extends string>({
  options,
  value,
  onChange,
  cols = 2,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
  cols?: 2 | 3;
}) {
  return (
    <div className={`tm-optgrid grid gap-2 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className="uiverse-btn tm-opt"
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
