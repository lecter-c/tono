import { useRef } from 'react';
import { X } from 'lucide-react';
import { isDirectoryPickerSupported } from '../../lib/localCatalogDb';
import { hasNativeFiles, peekShellInfo } from '../../lib/nativeShell';
import { SpeechBubble, Sticker } from '../comic';
import { Button } from '../ui/kit';
import '../../styles/comic-shell.css';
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
      className="comic-hello"
    >
      <SpeechBubble variant="speech" tail="left" seed="hello-card">
        <button
          type="button"
          aria-label="Kartı kapat"
          onClick={dismissOnboarding}
          className="comic-hello__close"
        >
          <X className="h-4 w-4" strokeWidth={3} />
        </button>
        <div className="comic-hello__body min-w-0">
          <div className="comic-hello__head">
            <h2 className="comic-hello__title">Sahne senin.</h2>
            <Sticker color="yellow" rotate={-4} comic className="comic-hello__step">İLK ADIM</Sticker>
          </div>
          <p className="comic-hello__text">
            Müzik klasörünü göster ya da Spotify'ı bağla, gerisini biz hallederiz.
            {' '}Ctrl+K ile her şeyi arayabilirsin.
          </p>
        </div>
        <div className="comic-hello__actions">
          <span className="comic-hello__primary">
            <Button variant="primary" size="lg" onClick={() => void handleAddMusic()}>
              Müzik klasörü ekle
            </Button>
          </span>
          <Button variant="secondary" className="comic-hello__connect" onClick={onOpenConnect}>
            Spotify'ı bağla
          </Button>
          <button type="button" onClick={dismissOnboarding} className="comic-hello__link">
            Şimdilik atla
          </button>
        </div>
      </SpeechBubble>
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
