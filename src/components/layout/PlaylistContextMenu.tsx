import { useRef, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ArrowDownToLine, ArrowUpToLine, Check, ImagePlus, Pin, PinOff } from 'lucide-react';

export const COVER_COLORS = ['#E2402C', '#FFCC1A', '#2E9E5B', '#1B98D5', '#DE4479', '#15120F'] as const;
const COLOR_NAMES = ['Kırmızı', 'Sarı', 'Yeşil', 'Camgöbeği', 'Macenta', 'Mürekkep'];

export interface PlaylistMenuTarget { id: string; name: string; x: number; y: number; pinned: boolean; accent?: string }

interface Props {
  target: PlaylistMenuTarget | null;
  onClose: () => void;
  onTogglePin: (id: string) => void;
  onMoveToStart: (id: string) => void;
  onMoveToEnd: (id: string) => void;
  onChangeCover?: (id: string) => void;
  onAccent: (id: string, accent: string | undefined) => void;
}

export function PlaylistContextMenu({ target, onClose, onTogglePin, onMoveToStart, onMoveToEnd, onChangeCover, onAccent }: Props) {
  const content = useRef<HTMLDivElement>(null);
  if (!target) return null;
  const run = (fn: () => void) => () => { fn(); onClose(); };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(content.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    if (items.length === 0) return;
    e.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    items[(current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  };
  return (
    <Popover.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Popover.Anchor asChild>
        <span aria-hidden="true" style={{ position: 'fixed', left: target.x, top: target.y, width: 0, height: 0 }} />
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content ref={content} role="menu" aria-label={`${target.name} işlemleri`} align="start" sideOffset={4} onKeyDown={onKeyDown} className="tono-context-menu"
          onOpenAutoFocus={(e) => { e.preventDefault(); content.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(); }}>
          <div className="tono-context-head" aria-hidden="true" title={target.name}>{target.name}</div>
          <button type="button" role="menuitem" onClick={run(() => onTogglePin(target.id))}>
            {target.pinned ? <PinOff className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : <Pin className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
            {target.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
          </button>
          <button type="button" role="menuitem" onClick={run(() => onMoveToStart(target.id))}><ArrowUpToLine className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />Başa taşı</button>
          <button type="button" role="menuitem" onClick={run(() => onMoveToEnd(target.id))}><ArrowDownToLine className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />Sona taşı</button>
          {onChangeCover && <button type="button" role="menuitem" onClick={run(() => onChangeCover(target.id))}><ImagePlus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />Kapağı değiştir…</button>}
          <div className="tono-context-sep" role="separator" aria-hidden="true" />
          <div className="tono-context-label" id="tono-cover-color-label">Kapak rengi</div>
          <div className="tono-context-swatches" role="group" aria-labelledby="tono-cover-color-label">
            {COVER_COLORS.map((color, i) => (
              <button key={color} type="button" role="menuitemradio" aria-checked={target.accent === color} aria-label={COLOR_NAMES[i]}
                className="tono-context-swatch" style={{ background: color }} onClick={run(() => onAccent(target.id, color))}>
                {target.accent === color && (
                  <Check aria-hidden="true" strokeWidth={4} style={{ color: color === '#15120F' ? '#FFFBF0' : '#15120F' }} />
                )}
              </button>
            ))}
          </div>
          <button type="button" role="menuitem" data-checked={!target.accent || undefined} onClick={run(() => onAccent(target.id, undefined))}>
            Otomatik
            {!target.accent && (
              <>
                <Check aria-hidden="true" className="tono-context-check h-4 w-4" strokeWidth={3} />
                <span className="sr-only">(seçili)</span>
              </>
            )}
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
