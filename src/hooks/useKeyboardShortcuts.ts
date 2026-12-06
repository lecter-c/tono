import { useEffect } from 'react';
import { VIZ_CYCLE_LIST } from '../data/visualizerCatalog';
import { playButtonSound } from '../lib/tactileSound';
import { usePlayerStore } from '../store/playerStore';
import { useThemeStore } from '../store/themeStore';

function triggerKeyFeedback(glyph: string) {
  window.dispatchEvent(new CustomEvent('deck:key-press', { detail: { glyph } }));
  const { playerStyle, tactileSound, tactileVolume, organicProfiles } =
    useThemeStore.getState().theme.controls3D;
  if (!tactileSound) return;
  if (playerStyle === 'mechanical') {
    playButtonSound('mechanical', tactileVolume);
  } else {
    const prof = organicProfiles[playerStyle];
    const soundProfile = prof.soundAuto ? playerStyle : prof.soundProfile;
    playButtonSound(soundProfile, tactileVolume, {
      shapeVariant: prof.shapeVariant,
      surfaceVariant: prof.surfaceVariant,
    });
  }
}

interface ShortcutOptions {
  onToggleStudio: () => void;
  onToggleZen?: () => void;
  onExitZen?: () => void;
  onTogglePalette?: () => void;
  onToggleQueue?: () => void;
  onToggleShortcutGuide?: () => void;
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
  onToggleShortcutGuide,
}: ShortcutOptions) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && onTogglePalette) {
        e.preventDefault();
        onTogglePalette();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('[data-theme-gallery], [data-radix-popper-content-wrapper]') &&
        e.key !== 'Escape'
      ) {
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (e.key === ' ' && (activeTag === 'BUTTON' || activeTag === 'A')) return;

      const store = usePlayerStore.getState();
      const key = e.key.toLowerCase();

      if (e.key === ' ') {
        e.preventDefault();
        triggerKeyFeedback('playPause');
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
        triggerKeyFeedback('shuffle');
        void store.toggleShuffle();
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        triggerKeyFeedback('repeat');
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

      if (key === 'v') {
        e.preventDefault();
        const themeStore = useThemeStore.getState();
        const current = themeStore.theme.layout.visualizerStyle;
        const next = VIZ_CYCLE_LIST[(VIZ_CYCLE_LIST.indexOf(current) + 1) % VIZ_CYCLE_LIST.length];
        themeStore.setLayout({ visualizerStyle: next });
        return;
      }

      if (e.key === '?' && onToggleShortcutGuide) {
        e.preventDefault();
        onToggleShortcutGuide();
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        void store.setVolume(Math.min(1, store.playback.volume + 0.05));
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        void store.setVolume(Math.max(0, store.playback.volume - 0.05));
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.shiftKey) {
          const elapsed = store.playback.isPlaying ? Date.now() - store.playback.positionUpdatedAt : 0;
          void store.seekTo(store.playback.positionMs + elapsed + 10_000);
        } else {
          triggerKeyFeedback('next');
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
          triggerKeyFeedback('prev');
          void store.prevTrack();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleStudio, onToggleZen, onExitZen, onTogglePalette, onToggleQueue, onToggleShortcutGuide]);
}
