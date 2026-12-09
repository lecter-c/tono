import { useEffect, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import * as Slider from '@radix-ui/react-slider';
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  MAX_ZEN_SCALE,
  MIN_ZEN_SCALE,
  ZEN_SCALE_STEP,
  useZenPreferencesStore,
} from '../../store/zenPreferencesStore';
import type { ZenScale } from '../../types/theme';

interface ZenScaleControlProps {
  zenScale: ZenScale;
  atScreenLimit?: boolean;
  onDraggingChange?: (dragging: boolean) => void;
  onOpenChange?: (open: boolean) => void;
}

export function ZenScaleControl({
  zenScale,
  atScreenLimit = false,
  onDraggingChange,
  onOpenChange,
}: ZenScaleControlProps) {
  const [open, setOpen] = useState(false);
  const scale = useZenPreferencesStore((s) => s.scaleByMode[zenScale] ?? 1);
  const setScaleForMode = useZenPreferencesStore((s) => s.setScaleForMode);
  const resetScaleForMode = useZenPreferencesStore((s) => s.resetScaleForMode);

  const pct = Math.round(scale * 100);

  const callbacksRef = useRef({ onOpenChange, onDraggingChange });
  callbacksRef.current = { onOpenChange, onDraggingChange };
  useEffect(
    () => () => {
      callbacksRef.current.onOpenChange?.(false);
      callbacksRef.current.onDraggingChange?.(false);
    },
    [],
  );

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          type="button"
          data-testid="zen-scale-trigger"
          aria-label="Animasyon boyutunu ayarla"
          title="Animasyon boyutunu ayarla"
          className="uiverse-btn flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--color-text)] backdrop-blur-md transition-colors hover:border-[var(--color-accent)]"
        >
          <Maximize2 className="h-3 w-3 text-[var(--color-accent)]" />
          <span>%{pct}</span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={8}
          data-testid="zen-scale-popover"
          className="deck-panel tono-panel-pop z-50 w-64 space-y-3 p-3.5 shadow-2xl outline-none"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--color-text)]">Animasyon boyutu</span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--color-accent)]">
              %{pct}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Küçült"
              title="Küçült"
              disabled={scale <= MIN_ZEN_SCALE + 0.001}
              onClick={() => setScaleForMode(zenScale, scale - ZEN_SCALE_STEP, true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] disabled:opacity-40"
            >
              <Minus className="h-3 w-3" />
            </button>

            <Slider.Root
              aria-label="Animasyon boyutu kaydırıcısı"
              value={[scale]}
              min={MIN_ZEN_SCALE}
              max={MAX_ZEN_SCALE}
              step={ZEN_SCALE_STEP}
              onValueChange={([v]) => {
                onDraggingChange?.(true);
                setScaleForMode(zenScale, v, false);
              }}
              onValueCommit={([v]) => {
                onDraggingChange?.(false);
                setScaleForMode(zenScale, v, true);
              }}
              className="relative flex h-5 flex-1 touch-none items-center select-none"
            >
              <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--color-surface-elevated)]">
                <Slider.Range className="absolute h-full rounded-full bg-[var(--color-accent)]" />
              </Slider.Track>
              <Slider.Thumb className="block h-3.5 w-3.5 rounded-full border border-[var(--color-bg)] bg-[var(--color-accent)] shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]" />
            </Slider.Root>

            <button
              type="button"
              aria-label="Büyüt"
              title="Büyüt"
              disabled={scale >= MAX_ZEN_SCALE - 0.001}
              onClick={() => setScaleForMode(zenScale, scale + ZEN_SCALE_STEP, true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[10px] text-[var(--color-muted)]">
              {atScreenLimit ? 'Ekran sınırında' : 'Bu düzen için hatırlanır'}
            </span>
            <button
              type="button"
              onClick={() => resetScaleForMode(zenScale)}
              className="flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/50 px-2.5 py-1 text-[11px] text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
            >
              <span>Ekrana uyarla</span>
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
