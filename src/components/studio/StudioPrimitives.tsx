import { useId, useState, type ReactNode } from 'react';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import { ChevronDown, ChevronRight } from 'lucide-react';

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
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/55">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
      >
        <div className="flex items-center gap-2">
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--color-muted)]" />
          )}
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text)]">
            {title}
          </span>
        </div>
        {badge && (
          <span className="rounded-full bg-[var(--color-surface-elevated)] px-2 py-0.5 text-[10px] text-[var(--color-muted)]">
            {badge}
          </span>
        )}
      </button>
      {isOpen && (
        <div className="space-y-3 border-t border-[var(--color-border)]/70 px-3.5 py-3">
          {children}
          {onReset && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onReset}
                className="text-[10px] text-[var(--color-muted)] underline-offset-2 hover:text-[var(--color-accent)] hover:underline"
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
        <Slider.Thumb
          aria-label={label}
          className="block h-3.5 w-3.5 rounded-full border border-[var(--color-bg)] bg-[var(--color-accent)] shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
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
    <div className={`flex items-center justify-between text-xs ${disabled || busy ? 'opacity-60' : ''}`}>
      <label htmlFor={id} className="text-[var(--color-text)]">{label}</label>
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-busy={busy || undefined}
        className="uiverse-toggle relative h-5 w-9 rounded-full bg-[var(--color-border)] data-[state=checked]:bg-[var(--color-accent)]"
      >
        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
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
    <div className={`grid gap-1.5 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`uiverse-btn rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
            value === opt.value
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)]/60 text-[var(--color-text)] hover:border-[var(--color-accent)]/60'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
