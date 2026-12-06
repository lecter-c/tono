import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { FolderPlus, Plus } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { Track } from '../../types/spotify';

interface AddToPlaylistPopoverProps {
  track: Track;
  revealOnRowHover?: boolean;
}

export function AddToPlaylistPopover({ track, revealOnRowHover = false }: AddToPlaylistPopoverProps) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const playlists = usePlayerStore((s) => s.playlists);
  const localPlaylists = usePlayerStore((s) => s.localPlaylists);
  const addTrackToPlaylist = usePlayerStore((s) => s.addTrackToPlaylist);
  const createPlaylist = usePlayerStore((s) => s.createPlaylist);
  const createLocalPlaylist = usePlayerStore((s) => s.createLocalPlaylist);
  const addTracksToLocalPlaylist = usePlayerStore((s) => s.addTracksToLocalPlaylist);

  const isLocalTrack = Boolean(track.localUrl || track.isLocal);
  const writable = isLocalTrack
    ? localPlaylists.map((lp) => ({ id: lp.id, name: lp.name, trackCount: lp.trackIds.length }))
    : playlists.filter((p) => p.isWritable);

  const handleCreateAndAdd = async () => {
    if (!newName.trim()) return;
    if (isLocalTrack) {
      const created = createLocalPlaylist(newName.trim(), null, [track.id]);
      setNewName('');
      if (created) setOpen(false);
      return;
    }
    const created = await createPlaylist(newName.trim());
    setNewName('');
    if (created) {
      await addTrackToPlaylist(created.id, track);
      setOpen(false);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Listeye ekle"
          aria-expanded={open}
          title="Listeye ekle"
          onClick={(e) => e.stopPropagation()}
          className={`tono-row-actions rounded p-1 text-[var(--color-muted)] transition-colors hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-accent)] focus-visible:opacity-100 ${
            revealOnRowHover
              ? open
                ? 'opacity-100 text-[var(--color-accent)]'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'
              : 'opacity-100'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="end"
          onClick={(e) => e.stopPropagation()}
          className="deck-panel z-50 w-56 p-2 shadow-xl"
        >
          <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
            Listeye Ekle
          </div>

          <div className="mb-1.5 flex gap-1 px-1">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateAndAdd();
                }
              }}
              placeholder="Yeni liste adı..."
              className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-[11px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
            />
            <button
              type="button"
              aria-label="Yeni liste oluştur"
              title="Oluştur ve ekle"
              onClick={() => void handleCreateAndAdd()}
              className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-1 text-[var(--color-accent)] hover:border-[var(--color-accent)]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </div>

          {writable.length === 0 ? (
            <div className="px-2 py-2 text-xs text-[var(--color-muted)]">
              Yazılabilir liste yok.
            </div>
          ) : (
            <div className="flex max-h-52 flex-col gap-0.5 overflow-y-auto">
              {writable.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    if (isLocalTrack) {
                      addTracksToLocalPlaylist(pl.id, [track.id]);
                    } else {
                      void addTrackToPlaylist(pl.id, track);
                    }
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
