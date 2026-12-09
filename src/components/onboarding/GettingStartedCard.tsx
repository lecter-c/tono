import { useRef } from 'react';
import { X } from 'lucide-react';
import { isDirectoryPickerSupported } from '../../lib/localCatalogDb';
import { hasNativeFiles, peekShellInfo } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';

export function GettingStartedCard({ onOpenConnect }: { onOpenConnect: () => void }) {
  const dismissed = useUiPreferencesStore((s) => s.onboardingDismissed);
  const dismissOnboarding = useUiPreferencesStore((s) => s.dismissOnboarding);
  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const mode = usePlayerStore((s) => s.mode);
  const trackCount = usePlayerStore((s) => s.localTracks.length);
  const folderCount = usePlayerStore((s) => s.localFolders.length);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (dismissed || sessionMode === 'spotify' || mode === 'spotify' || trackCount > 0 || folderCount > 0) {
    return null;
  }

  const handleAddMusic = async () => {
    if (hasNativeFiles(peekShellInfo())) {
      await usePlayerStore.getState().connectNativeFolder();
      return;
    }
    if (isDirectoryPickerSupported()) {
      try {
        const picker = (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
        await usePlayerStore.getState().connectLocalDirectory(await picker());
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const reason = err instanceof Error && err.message ? err.message : 'bilinmeyen hata';
        usePlayerStore.getState().pushToast(`Klasör eklenemedi: ${reason}`, 'error');
      }
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <section
      aria-label="Başlangıç"
      data-testid="getting-started-card"
      className="deck-panel relative z-10 flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3"
    >
      <button
        type="button"
        aria-label="Kartı kapat"
        onClick={dismissOnboarding}
        className="absolute top-2 right-2 rounded-lg p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="min-w-0 pr-6">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">Tono'ya hoş geldin</h2>
        <p className="text-[11px] text-[var(--color-muted)]">
          Başlamak için müziğini ekle ya da Spotify'ı bağla. Ctrl+K ile her şeyi arayabilirsin.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 pr-6">
        <button
          type="button"
          onClick={() => void handleAddMusic()}
          className="rounded bg-[var(--color-accent)] px-3 py-1 text-[11px] font-semibold text-black"
        >
          Müzik klasörü ekle
        </button>
        <button
          type="button"
          onClick={onOpenConnect}
          className="rounded border border-[var(--color-border)] px-3 py-1 text-[11px] text-[var(--color-text)] hover:border-[var(--color-accent)]"
        >
          Spotify'ı bağla
        </button>
        <button
          type="button"
          onClick={dismissOnboarding}
          className="px-2 py-1 text-[11px] text-[var(--color-muted)] hover:text-[var(--color-text)]"
        >
          Şimdilik atla
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        data-testid="onboarding-file-input"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) void usePlayerStore.getState().addLocalFiles(files);
          e.target.value = '';
        }}
      />
    </section>
  );
}
