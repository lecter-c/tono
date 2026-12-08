import { useRef, useState, type KeyboardEvent } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { LayoutGrid } from 'lucide-react';
import { IconButton } from '../ui/kit';
import { PLAYLIST_LAYOUT_OPTIONS, type PlaylistBarMode } from '../../store/uiPreferencesStore';

const GROUPS: Array<{ title: string; modes: PlaylistBarMode[] }> = [
  { title: 'Raf', modes: ['showcase', 'compact'] },
  { title: 'Kenar', modes: ['leftFlow', 'rightFlow'] },
  { title: 'Sahne', modes: ['ring'] },
];

const DESCRIPTIONS: Record<PlaylistBarMode, string> = {
  showcase: 'Büyük kapaklı yatay raf',
  compact: 'Tek satırlık küçük kartlar',
  leftFlow: 'Solda dikey liste',
  rightFlow: 'Sağda dikey liste',
  ring: '3B halka sahne',
};

/** Yalnızca div kutulardan oluşan şematik önizleme. */
function LayoutPreview({ mode }: { mode: PlaylistBarMode }) {
  const cells = mode === 'showcase' ? 3 : mode === 'compact' ? 4 : mode === 'ring' ? 5 : 3;
  return (
    <span className="tono-layout-preview" data-mode={mode} aria-hidden="true">
      <span className="tono-layout-preview-rail">
        {Array.from({ length: cells }, (_, i) => <i key={i} />)}
      </span>
      {mode !== 'ring' && <span className="tono-layout-preview-body" />}
    </span>
  );
}

export function PlaylistLayoutPicker({ value, onChange }: { value: PlaylistBarMode; onChange: (mode: PlaylistBarMode) => void }) {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const labels = new Map(PLAYLIST_LAYOUT_OPTIONS.map((o) => [o.value, o.label]));
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'];
    if (!keys.includes(e.key)) return;
    const radios = Array.from(content.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
    if (radios.length === 0) return;
    e.preventDefault();
    const current = radios.indexOf(document.activeElement as HTMLElement);
    const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    radios[(current + delta + radios.length) % radios.length].focus();
  };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <IconButton label="Liste yerleşimi" size="sm" variant="secondary" shape="round"><LayoutGrid className="h-3.5 w-3.5" /></IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content ref={content} align="end" sideOffset={6} onKeyDown={onKeyDown} className="tono-layout-popover"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            content.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus();
          }}>
          {GROUPS.map((group) => (
            <div key={group.title} role="group" aria-label={group.title} className="tono-layout-group">
              <div className="tono-layout-group-title">{group.title}</div>
              {group.modes.map((mode) => {
                const checked = mode === value;
                return (
                  <button key={mode} type="button" role="radio" aria-checked={checked} tabIndex={checked ? 0 : -1}
                    data-mode={mode} className="tono-layout-option"
                    onClick={() => { onChange(mode); setOpen(false); }}>
                    <LayoutPreview mode={mode} />
                    <span className="tono-layout-text">
                      <span className="tono-layout-label">{labels.get(mode)}</span>
                      <span className="tono-layout-desc">{DESCRIPTIONS[mode]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
