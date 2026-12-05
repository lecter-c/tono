import { useEffect } from 'react';
import { usePlayerStore } from '../store/playerStore';

interface ShortcutOptions {
  onToggleStudio: () => void;
  onToggleZen?: () => void;
  onExitZen?: () => void;
  onTogglePalette?: () => void;
  onToggleQueue?: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('[contenteditable]:not([contenteditable="false"])')) return true;
  if (target.closest('[role="slider"], [role="switch"], [role="tab"], [role="combobox"], [role="listbox"]')) {
    return true;
  }
  return false;
}

export function useKeyboardShortcuts({
  onToggleStudio,
  onToggleZen,
  onExitZen,
  onTogglePalette,
  onToggleQueue,
}: ShortcutOptions) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && onTogglePalette) {
        e.preventDefault();
        onTogglePalette();
        return;
      }
      if (e.defaultPrevented || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;

      const activeTag = document.activeElement?.tagName;
      if (e.key === ' ' && (activeTag === 'BUTTON' || activeTag === 'A')) return;

      const store = usePlayerStore.getState();
      const key = e.key.toLowerCase();

      if (e.key === ' ') {
        e.preventDefault();
        void store.togglePlay();
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        store.setActiveView('search');
        requestAnimationFrame(() => {
          document.getElementById('deck-search-input')?.focus();
        });
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        onToggleStudio();
        return;
      }

      if (key === 'z' && onToggleZen) {
        e.preventDefault();
        onToggleZen();
        return;
      }

      if (key === 'q' && onToggleQueue) {
        e.preventDefault();
        onToggleQueue();
        return;
      }

      if (e.key === 'Escape' && onExitZen) {
        onExitZen();
        return;
      }

      if (key === 's') {
        e.preventDefault();
        void store.toggleShuffle();
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        void store.cycleRepeat();
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        void store.toggleMute();
        return;
      }

      if (key === 'l') {
        if (store.playback.currentTrack) {
          e.preventDefault();
          void store.toggleLike(store.playback.currentTrack);
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.shiftKey) {
          const elapsed = store.playback.isPlaying ? Date.now() - store.playback.positionUpdatedAt : 0;
          void store.seekTo(store.playback.positionMs + elapsed + 10_000);
        } else {
          void store.nextTrack();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (e.shiftKey) {
          const elapsed = store.playback.isPlaying ? Date.now() - store.playback.positionUpdatedAt : 0;
          void store.seekTo(Math.max(0, store.playback.positionMs + elapsed - 10_000));
        } else {
          void store.prevTrack();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleStudio, onToggleZen, onExitZen, onTogglePalette, onToggleQueue]);
}
