import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { Playlist } from '../../types/spotify';

export function PlaylistActionsMenu({ playlist }: { playlist: Playlist }) {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftName, setDraftName] = useState(playlist.name);

  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const mode = usePlayerStore((s) => s.mode);
  const renamePlaylist = usePlayerStore((s) => s.renamePlaylist);
  const duplicatePlaylist = usePlayerStore((s) => s.duplicatePlaylist);
  const deletePlaylist = usePlayerStore((s) => s.deletePlaylist);

  const isSpotify = sessionMode === 'spotify' || mode === 'spotify';
  const deleteLabel = isSpotify ? 'Kütüphanemden kaldır' : 'Listeyi sil';

  const handleRename = async () => {
    const clean = draftName.trim();
    if (!clean) return;
    if (await renamePlaylist(playlist.id, clean)) {
      setRenaming(false);
      setOpen(false);
    }
  };

  const handleDelete = async () => {
    if (await deletePlaylist(playlist.id)) {
      setConfirmingDelete(false);
      setOpen(false);
    }
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDraftName(playlist.name);
        if (!next) {
          setRenaming(false);
          setConfirmingDelete(false);
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Liste işlemleri"
          title="Liste işlemleri"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          className="deck-panel tono-panel-pop z-50 w-60 space-y-1 p-1.5 text-xs shadow-2xl outline-none"
        >
          {renaming ? (
            <div className="space-y-1.5 p-1">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); void handleRename(); }
                  else if (e.key === 'Escape') setRenaming(false);
                }}
                aria-label="Yeni liste adı"
                autoFocus
                className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
              />
              <div className="flex justify-end gap-1">
                <button type="button" onClick={() => setRenaming(false)} className="rounded px-2 py-1 text-[11px] text-[var(--color-muted)]">
                  İptal
                </button>
                <button type="button" onClick={() => void handleRename()} className="rounded bg-[var(--color-accent)] px-2.5 py-1 text-[11px] font-medium text-black">
                  Kaydet
                </button>
              </div>
            </div>
          ) : confirmingDelete ? (
            <div className="space-y-2 p-1.5">
              <p className="text-[11px] text-[var(--color-text)]">
                &ldquo;{playlist.name}&rdquo; {isSpotify ? 'kütüphanenden kaldırılsın mı?' : 'silinsin mi?'}
              </p>
              <div className="flex justify-end gap-1">
                <button type="button" onClick={() => setConfirmingDelete(false)} className="rounded px-2 py-1 text-[11px] text-[var(--color-muted)]">
                  Vazgeç
                </button>
                <button type="button" onClick={() => void handleDelete()} className="rounded bg-rose-500 px-2.5 py-1 text-[11px] font-medium text-white">
                  Onayla
                </button>
              </div>
            </div>
          ) : (
            <>
              {playlist.isWritable && (
                <button type="button" onClick={() => setRenaming(true)} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">
                  <Pencil className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  <span>Yeniden adlandır</span>
                </button>
              )}
              <button type="button" onClick={() => { void duplicatePlaylist(playlist.id); setOpen(false); }} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">
                <Copy className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                <span>Çoğalt</span>
              </button>
              <button type="button" onClick={() => setConfirmingDelete(true)} className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-rose-400 hover:bg-rose-500/10">
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deleteLabel}</span>
              </button>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}