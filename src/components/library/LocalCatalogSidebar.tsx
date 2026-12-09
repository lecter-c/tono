import { useEffect, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Folder, Heart, ListMusic, MoreHorizontal, RefreshCw } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import type { LocalFolder, LocalPlaylist } from '../../types/spotify';

interface LocalCatalogSidebarProps {
  smartLongOnly: boolean;
  onToggleSmartLong: () => void;
}

export function LocalCatalogSidebar({ smartLongOnly, onToggleSmartLong }: LocalCatalogSidebarProps) {
  const localTracks = usePlayerStore((s) => s.localTracks);
  const localFolders = usePlayerStore((s) => s.localFolders);
  const localPlaylists = usePlayerStore((s) => s.localPlaylists);
  const localLikedIds = usePlayerStore((s) => s.localLikedIds);
  const localCatalogFilter = usePlayerStore((s) => s.localCatalogFilter);
  const selectedLocalPlaylistId = usePlayerStore((s) => s.selectedLocalPlaylistId);
  const selectedLocalFolderId = usePlayerStore((s) => s.selectedLocalFolderId);

  const setLocalCatalogFilter = usePlayerStore((s) => s.setLocalCatalogFilter);
  const reconnectLocalFolder = usePlayerStore((s) => s.reconnectLocalFolder);
  const renameLocalFolder = usePlayerStore((s) => s.renameLocalFolder);
  const deleteLocalFolder = usePlayerStore((s) => s.deleteLocalFolder);
  const renameLocalPlaylist = usePlayerStore((s) => s.renameLocalPlaylist);
  const duplicateLocalPlaylist = usePlayerStore((s) => s.duplicateLocalPlaylist);
  const deleteLocalPlaylist = usePlayerStore((s) => s.deleteLocalPlaylist);
  const moveLocalPlaylistToFolder = usePlayerStore((s) => s.moveLocalPlaylistToFolder);
  const createPlaylistFromFolder = usePlayerStore((s) => s.createPlaylistFromFolder);

  const presentCounts = useMemo(() => {
    const ids = new Set(localTracks.map((t) => t.id));
    const m = new Map<string, number>();
    for (const pl of localPlaylists) {
      let n = 0;
      for (const id of pl.trackIds) if (ids.has(id)) n++;
      m.set(pl.id, n);
    }
    return m;
  }, [localTracks, localPlaylists]);

  const [editing, setEditing] = useState<{ kind: 'folder' | 'playlist'; id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'folder' | 'playlist'; id: string; name: string } | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const triggerElRef = useRef<HTMLElement | null>(null);
  const listHeadingRef = useRef<HTMLDivElement>(null);

  // Düzenlenen/silinecek öğe store'dan kaldırılırsa formu kapat.
  useEffect(() => {
    if (editing && !(editing.kind === 'folder' ? localFolders : localPlaylists).some((x) => x.id === editing.id)) {
      setEditing(null);
    }
    if (confirmDelete && !(confirmDelete.kind === 'folder' ? localFolders : localPlaylists).some((x) => x.id === confirmDelete.id)) {
      setConfirmDelete(null);
    }
  }, [editing, confirmDelete, localFolders, localPlaylists]);

  // Onay paneli açılınca odağı "İptal"e al.
  const confirmOpen = confirmDelete !== null;
  useEffect(() => {
    if (confirmOpen) cancelDeleteRef.current?.focus();
  }, [confirmOpen]);

  // Popover tetikleyici düğmeleri (odak dönüş hedefi); aria-label ile aranmaz.
  const triggerEls = useRef(new Map<string, HTMLButtonElement>());
  const skipRestoreFocusRef = useRef(false);
  const setTriggerRef = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) triggerEls.current.set(key, el);
    else triggerEls.current.delete(key);
  };
  const onPopoverCloseAutoFocus = (e: Event) => {
    if (skipRestoreFocusRef.current) {
      e.preventDefault();
      skipRestoreFocusRef.current = false;
    }
  };

  const openConfirmDelete = (target: { kind: 'folder' | 'playlist'; id: string; name: string }) => {
    triggerElRef.current = triggerEls.current.get(`${target.kind}:${target.id}`) ?? null;
    skipRestoreFocusRef.current = true;
    setConfirmDelete(target);
  };

  const openEditing = (target: { kind: 'folder' | 'playlist'; id: string; name: string }) => {
    triggerElRef.current = triggerEls.current.get(`${target.kind}:${target.id}`) ?? null;
    skipRestoreFocusRef.current = true;
    setEditing(target);
  };

  const closeEditing = () => {
    const trigger = triggerElRef.current;
    setEditing(null);
    triggerElRef.current = null;
    requestAnimationFrame(() => {
      if (trigger && trigger.isConnected) trigger.focus();
      else listHeadingRef.current?.focus();
    });
  };

  const closeConfirmDelete = () => {
    const trigger = triggerElRef.current;
    setConfirmDelete(null);
    triggerElRef.current = null;
    requestAnimationFrame(() => {
      if (trigger && trigger.isConnected) trigger.focus();
      else listHeadingRef.current?.focus();
    });
  };

  const saveEditing = () => {
    if (!editing || !editing.name.trim()) return;
    if (editing.kind === 'folder') renameLocalFolder(editing.id, editing.name);
    else renameLocalPlaylist(editing.id, editing.name);
    closeEditing();
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-2 overflow-y-auto border-b border-[var(--color-border)] p-2.5 text-xs md:w-56 md:border-r md:border-b-0">
      <div className="flex flex-wrap gap-1 md:flex-col">
        <button type="button" onClick={() => setLocalCatalogFilter('all')} className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left ${localCatalogFilter === 'all' && !smartLongOnly ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-elevated)]/60'}`}>
          <span>Tüm Parçalar</span>
          <span className="tabular-nums text-[10px] text-[var(--color-muted)]">{localTracks.length}</span>
        </button>
        <button type="button" onClick={() => setLocalCatalogFilter('liked')} className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left ${localCatalogFilter === 'liked' ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-elevated)]/60'}`}>
          <span className="flex items-center gap-1.5"><Heart className="h-3 w-3" /> Beğenilenler</span>
          <span className="tabular-nums text-[10px] text-[var(--color-muted)]">{localLikedIds.size}</span>
        </button>
        <button type="button" onClick={onToggleSmartLong} className={`flex items-center justify-between rounded px-2.5 py-1.5 text-left ${smartLongOnly ? 'bg-[var(--color-surface-elevated)] text-[var(--color-accent)]' : 'hover:bg-[var(--color-surface-elevated)]/60'}`}>
          <span>5+ Dakika</span>
        </button>
      </div>

      <div className="mt-1 border-t border-[var(--color-border)] pt-2">
        <div ref={listHeadingRef} tabIndex={-1} className="mb-1 px-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)] outline-none">Klasörler</div>
        {localFolders.length === 0 ? (
          <p className="px-2 py-1 text-[11px] text-[var(--color-muted)]">Henüz klasör yok.</p>
        ) : (
          <ul className="space-y-0.5">
            {localFolders.map((f: LocalFolder) => (
              <li key={f.id} className="flex items-center justify-between gap-1 rounded px-1.5 py-1 hover:bg-[var(--color-surface-elevated)]/60">
                <button type="button" onClick={() => setLocalCatalogFilter('folder', f.id)} className={`flex min-w-0 flex-1 items-center gap-1.5 text-left ${localCatalogFilter === 'folder' && selectedLocalFolderId === f.id ? 'font-medium text-[var(--color-accent)]' : ''}`}>
                  <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
                  <span className="truncate">{f.name}</span>
                </button>
                {f.needsReconnect && (
                  <button type="button" title="Yeniden bağla" aria-label="Yeniden bağla" onClick={() => void reconnectLocalFolder(f.id)} className="rounded p-0.5 text-amber-400">
                    <RefreshCw className="h-3 w-3" />
                  </button>
                )}
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button type="button" ref={setTriggerRef(`folder:${f.id}`)} aria-label={`${f.name} klasör işlemleri`} className="rounded p-0.5 text-[var(--color-muted)] hover:text-[var(--color-text)]">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content sideOffset={4} onCloseAutoFocus={onPopoverCloseAutoFocus} className="deck-panel z-50 w-48 space-y-0.5 p-1 text-xs shadow-xl">
                      <Popover.Close asChild>
                      <button type="button" onClick={() => { const pl = createPlaylistFromFolder(f.id); if (pl) setLocalCatalogFilter('playlist', pl.id); }} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">
                        <ListMusic className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                        <span>Çalma listesi oluştur</span>
                      </button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openEditing({ kind: 'folder', id: f.id, name: f.name })} className="flex w-full rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">Yeniden adlandır</button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openConfirmDelete({ kind: 'folder', id: f.id, name: f.name })} className="flex w-full rounded px-2 py-1.5 text-left text-rose-400 hover:bg-rose-500/10">Klasörü kaldır</button>
                      </Popover.Close>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-1 border-t border-[var(--color-border)] pt-2">
        <div className="mb-1 px-1 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">Yerel Listeler</div>
        {localPlaylists.length === 0 ? (
          <p className="px-2 py-1 text-[11px] text-[var(--color-muted)]">Henüz yerel liste yok.</p>
        ) : (
          <ul className="space-y-0.5">
            {localPlaylists.map((pl: LocalPlaylist) => (
              <li key={pl.id} className="flex items-center justify-between gap-1 rounded px-1.5 py-1 hover:bg-[var(--color-surface-elevated)]/60">
                <button type="button" onClick={() => setLocalCatalogFilter('playlist', pl.id)} className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 text-left ${localCatalogFilter === 'playlist' && selectedLocalPlaylistId === pl.id ? 'font-medium text-[var(--color-accent)]' : ''}`}>
                  <span className="truncate">{pl.name}</span>
                  {(() => {
                    const present = presentCounts.get(pl.id) ?? 0;
                    const missing = pl.trackIds.length - present;
                    return (
                      <span
                        className="tabular-nums text-[10px] text-[var(--color-muted)]"
                        title={missing > 0 ? `${missing} parça bu cihazda yok` : undefined}
                      >
                        {present}
                        {missing > 0 && <span className="ml-1 text-amber-400/80">+{missing} eksik</span>}
                      </span>
                    );
                  })()}
                </button>
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button type="button" ref={setTriggerRef(`playlist:${pl.id}`)} aria-label={`${pl.name} liste işlemleri`} className="rounded p-0.5 text-[var(--color-muted)] hover:text-[var(--color-text)]">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content sideOffset={4} onCloseAutoFocus={onPopoverCloseAutoFocus} className="deck-panel z-50 w-48 space-y-0.5 p-1 text-xs shadow-xl">
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openEditing({ kind: 'playlist', id: pl.id, name: pl.name })} className="flex w-full rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">Yeniden adlandır</button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => duplicateLocalPlaylist(pl.id)} className="flex w-full rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-elevated)]">Çoğalt</button>
                      </Popover.Close>
                      {localFolders.length > 0 && (
                        <select aria-label="Klasöre taşı" value={pl.folderId ?? ''} onChange={(e) => moveLocalPlaylistToFolder(pl.id, e.target.value || null)} className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-1 text-[11px]">
                          <option value="">Ana seviye (Klasörsüz)</option>
                          {localFolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      )}
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openConfirmDelete({ kind: 'playlist', id: pl.id, name: pl.name })} className="flex w-full rounded px-2 py-1.5 text-left text-rose-400 hover:bg-rose-500/10">Listeyi sil</button>
                      </Popover.Close>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <div className="space-y-1 rounded border border-[var(--color-border)] bg-[var(--color-bg)] p-2">
          <input type="text" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Yeni ad"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); saveEditing(); }
              else if (e.key === 'Escape') { e.preventDefault(); closeEditing(); }
            }}
            className="w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px]" autoFocus />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={closeEditing} className="px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">İptal</button>
            <button type="button" disabled={!editing.name.trim()} onClick={saveEditing} className="rounded bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-medium text-black disabled:opacity-50">Kaydet</button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          role="alertdialog"
          aria-labelledby="local-catalog-confirm-title"
          aria-describedby="local-catalog-confirm-desc"
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); closeConfirmDelete(); } }}
          className="space-y-1.5 rounded border border-rose-500/40 bg-rose-500/10 p-2"
        >
          <p id="local-catalog-confirm-title" className="sr-only">{confirmDelete.kind === 'folder' ? 'Klasörü kaldır' : 'Listeyi sil'}</p>
          <p id="local-catalog-confirm-desc" className="text-[11px]">&ldquo;{confirmDelete.name}&rdquo; kaldırılsın mı?</p>
          <div className="flex justify-end gap-1">
            <button type="button" ref={cancelDeleteRef} onClick={closeConfirmDelete} className="px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">İptal</button>
            <button type="button" onClick={() => { if (confirmDelete.kind === 'folder') deleteLocalFolder(confirmDelete.id); else deleteLocalPlaylist(confirmDelete.id); closeConfirmDelete(); }} className="rounded bg-rose-500 px-2 py-0.5 text-[10px] font-medium text-white">Onayla</button>
          </div>
        </div>
      )}
    </aside>
  );
}
