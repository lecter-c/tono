import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Plus } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { Track } from '../../types/spotify';

interface AddToPlaylistPopoverProps {
  track: Track;
}

export function AddToPlaylistPopover({ track }: AddToPlaylistPopoverProps) {
  const [open, setOpen] = useState(false);
  const playlists = usePlayerStore((s) => s.playlists);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);

  const writable = playlists.filter((p) => p.isWritable);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Listeye ekle"
          title="Listeye ekle"
          onClick={(e) => e.stopPropagation()}
          className="rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-accent)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="end"
          onClick={(e) => e.stopPropagation()}
          className="z-50 w-52 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-xl"
        >
          <div className="px-2 py-1 text-[11px] uppercase tracking-wider text-[var(--color-muted)]">
            Listeye Ekle
          </div>
          {writable.length === 0 ? (
            <div className="px-2 py-2 text-xs text-[var(--color-muted)]">
              Yazılabilir liste yok.
            </div>
          ) : (
            <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
              {writable.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    void addTrackToPlaylist(pl.id, track);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-accent)]"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="tabular-nums text-[10px] text-[var(--color-muted)]">
                    {pl.trackCount}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
