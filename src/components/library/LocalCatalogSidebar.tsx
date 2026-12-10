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
    <aside className="cl-side flex w-full shrink-0 flex-col gap-2 overflow-y-auto p-2.5 text-sm md:w-60">
      <div className="flex flex-wrap gap-1 md:flex-col">
        <button type="button" onClick={() => setLocalCatalogFilter('all')} data-active={localCatalogFilter === 'all' && !smartLongOnly ? 'true' : undefined}
          className="cl-nav flex items-center justify-between px-2.5 py-1.5 text-left">
          <span>Tüm Parçalar</span>
          <span className="cl-nav__count cl-nav__badge tabular-nums">{localTracks.length}</span>
        </button>
        <button type="button" onClick={() => setLocalCatalogFilter('liked')} data-active={localCatalogFilter === 'liked' ? 'true' : undefined}
          className="cl-nav flex items-center justify-between px-2.5 py-1.5 text-left">
          <span className="flex items-center gap-1.5"><Heart className="h-3.5 w-3.5" /> Beğenilenler</span>
          <span className="cl-nav__count cl-nav__badge tabular-nums">{localLikedIds.size}</span>
        </button>
        <button type="button" onClick={onToggleSmartLong} data-active={smartLongOnly ? 'true' : undefined}
          className="cl-nav flex items-center justify-between px-2.5 py-1.5 text-left">
          <span>5+ Dakika</span>
        </button>
      </div>

      <div className="cl-side__sec mt-1 pt-2">
        <div ref={listHeadingRef} tabIndex={-1} className="cl-side__title mb-1 px-1 outline-none">Klasörler</div>
        {localFolders.length === 0 ? (
          <p className="cl-sub px-2 py-1 text-xs">Henüz klasör yok.</p>
        ) : (
          <ul className="space-y-0.5">
            {localFolders.map((f: LocalFolder) => (
              <li key={f.id} className="cl-side__item flex items-center justify-between gap-1 px-1.5 py-1">
                <button type="button" onClick={() => setLocalCatalogFilter('folder', f.id)} data-active={localCatalogFilter === 'folder' && selectedLocalFolderId === f.id ? 'true' : undefined}
                  className="cl-side__link flex min-w-0 flex-1 items-center gap-1.5 text-left">
                  <Folder className="h-4 w-4 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </button>
                {f.needsReconnect && (
                  <button type="button" title="Yeniden bağla" aria-label="Yeniden bağla" onClick={() => void reconnectLocalFolder(f.id)} className="cl-act cl-act--always cl-act--sm">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button type="button" ref={setTriggerRef(`folder:${f.id}`)} aria-label={`${f.name} klasör işlemleri`} className="cl-act cl-act--always cl-act--sm">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content sideOffset={4} onCloseAutoFocus={onPopoverCloseAutoFocus} className="deck-panel cl-pop cl-pop--tail z-50 w-52 space-y-0.5 p-1.5 text-sm">
                      <Popover.Close asChild>
                      <button type="button" onClick={() => { const pl = createPlaylistFromFolder(f.id); if (pl) setLocalCatalogFilter('playlist', pl.id); }} className="cl-menu-item flex w-full items-center gap-2 px-2 py-1.5 text-left">
                        <ListMusic className="h-3.5 w-3.5" />
                        <span>Çalma listesi oluştur</span>
                      </button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openEditing({ kind: 'folder', id: f.id, name: f.name })} className="cl-menu-item flex w-full px-2 py-1.5 text-left">Yeniden adlandır</button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openConfirmDelete({ kind: 'folder', id: f.id, name: f.name })} className="cl-menu-item cl-menu-item--danger flex w-full px-2 py-1.5 text-left">Klasörü kaldır</button>
                      </Popover.Close>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="cl-side__sec mt-1 pt-2">
        <div className="cl-side__title mb-1 px-1">Yerel Listeler</div>
        {localPlaylists.length === 0 ? (
          <p className="cl-sub px-2 py-1 text-xs">Henüz yerel liste yok.</p>
        ) : (
          <ul className="space-y-0.5">
            {localPlaylists.map((pl: LocalPlaylist) => (
              <li key={pl.id} className="cl-side__item flex items-center justify-between gap-1 px-1.5 py-1">
                <button type="button" onClick={() => setLocalCatalogFilter('playlist', pl.id)} data-active={localCatalogFilter === 'playlist' && selectedLocalPlaylistId === pl.id ? 'true' : undefined}
                  className="cl-side__link flex min-w-0 flex-1 items-center justify-between gap-1.5 text-left">
                  <span className="truncate">{pl.name}</span>
                  {(() => {
                    const present = presentCounts.get(pl.id) ?? 0;
                    const missing = pl.trackIds.length - present;
                    return (
                      <span
                        className="cl-nav__count tabular-nums"
                        title={missing > 0 ? `${missing} parça bu cihazda yok` : undefined}
                      >
                        {present}
                        {missing > 0 && <span className="cl-missing ml-1">+{missing} eksik</span>}
                      </span>
                    );
                  })()}
                </button>
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button type="button" ref={setTriggerRef(`playlist:${pl.id}`)} aria-label={`${pl.name} liste işlemleri`} className="cl-act cl-act--always cl-act--sm">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content sideOffset={4} onCloseAutoFocus={onPopoverCloseAutoFocus} className="deck-panel cl-pop cl-pop--tail z-50 w-52 space-y-0.5 p-1.5 text-sm">
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openEditing({ kind: 'playlist', id: pl.id, name: pl.name })} className="cl-menu-item flex w-full px-2 py-1.5 text-left">Yeniden adlandır</button>
                      </Popover.Close>
                      <Popover.Close asChild>
                      <button type="button" onClick={() => duplicateLocalPlaylist(pl.id)} className="cl-menu-item flex w-full px-2 py-1.5 text-left">Çoğalt</button>
                      </Popover.Close>
                      {localFolders.length > 0 && (
                        <select aria-label="Klasöre taşı" value={pl.folderId ?? ''} onChange={(e) => moveLocalPlaylistToFolder(pl.id, e.target.value || null)} className="cl-field w-full px-1.5 py-1 text-xs">
                          <option value="">Ana seviye (Klasörsüz)</option>
                          {localFolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      )}
                      <Popover.Close asChild>
                      <button type="button" onClick={() => openConfirmDelete({ kind: 'playlist', id: pl.id, name: pl.name })} className="cl-menu-item cl-menu-item--danger flex w-full px-2 py-1.5 text-left">Listeyi sil</button>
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
        <div className="cl-box space-y-1.5 p-2">
          <input type="text" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Yeni ad"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); saveEditing(); }
              else if (e.key === 'Escape') { e.preventDefault(); closeEditing(); }
            }}
            className="cl-field w-full px-2 py-1 text-xs" autoFocus />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={closeEditing} className="cl-btn cl-btn--ghost">İptal</button>
            <button type="button" disabled={!editing.name.trim()} onClick={saveEditing} className="cl-btn cl-btn--primary disabled:opacity-50">Kaydet</button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          role="alertdialog"
          aria-labelledby="local-catalog-confirm-title"
          aria-describedby="local-catalog-confirm-desc"
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); closeConfirmDelete(); } }}
          className="cl-box cl-box--danger space-y-1.5 p-2"
        >
          <p id="local-catalog-confirm-title" className="sr-only">{confirmDelete.kind === 'folder' ? 'Klasörü kaldır' : 'Listeyi sil'}</p>
          <p id="local-catalog-confirm-desc" className="cl-pop-text text-xs">&ldquo;{confirmDelete.name}&rdquo; kaldırılsın mı?</p>
          <div className="flex justify-end gap-1">
            <button type="button" ref={cancelDeleteRef} onClick={closeConfirmDelete} className="cl-btn cl-btn--ghost">İptal</button>
            <button type="button" onClick={() => { if (confirmDelete.kind === 'folder') deleteLocalFolder(confirmDelete.id); else deleteLocalPlaylist(confirmDelete.id); closeConfirmDelete(); }} className="cl-btn cl-btn--danger">Onayla</button>
          </div>
        </div>
      )}
    </aside>
  );
}
