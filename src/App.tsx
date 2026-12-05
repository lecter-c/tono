import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/layout/TopBar';
import { Sidebar } from './components/layout/Sidebar';
import { SpatialPlaylistBar } from './components/layout/SpatialPlaylistBar';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { LibraryView } from './components/library/LibraryView';
import { TransportDock } from './components/player/TransportDock';
import { CustomizationStudio } from './components/studio/CustomizationStudio';
import { SpotifyConnectModal } from './components/spotify/SpotifyConnectModal';
import { ToastStack } from './components/ui/Toast';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { applyThemeToDocument } from './lib/theme-css';
import {
  exchangeCodeForToken,
  getSavedClientId,
  loadSavedTokens,
} from './lib/spotify-auth';
import { useThemeStore } from './store/themeStore';
import { usePlayerStore } from './store/playerStore';

let spotifyBootstrapped = false;

export default function App() {
  const [studioOpen, setStudioOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);

  const showTopBar = useThemeStore((s) => s.theme.layout.showTopBar);
  const sidebarPosition = useThemeStore((s) => s.theme.layout.sidebarPosition);

  const toggleStudio = useCallback(() => setStudioOpen((v) => !v), []);
  useKeyboardShortcuts({ onToggleStudio: toggleStudio });

  useEffect(() => {
    applyThemeToDocument(useThemeStore.getState().theme);
  }, []);

  useEffect(() => {
    if (spotifyBootstrapped) return;
    spotifyBootstrapped = true;

    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    const error = url.searchParams.get('error');

    if (error) {
      window.history.replaceState({}, document.title, '/');
      usePlayerStore.getState().pushToast('Spotify yetkilendirmesi iptal edildi.', 'error');
      return;
    }

    if (code && url.pathname.endsWith('/callback')) {
      const clientId = getSavedClientId();
      window.history.replaceState({}, document.title, '/');
      if (!clientId) {
        usePlayerStore.getState().pushToast('Client ID bulunamadı. Lütfen tekrar bağlanın.', 'error');
        return;
      }
      void exchangeCodeForToken(clientId, code)
        .then((tokens) => usePlayerStore.getState().connectSpotifyWithTokens(tokens))
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'Spotify bağlantısı kurulamadı.';
          usePlayerStore.getState().pushToast(msg, 'error');
        });
      return;
    }

    const saved = loadSavedTokens();
    if (saved) {
      void usePlayerStore.getState().connectSpotifyWithTokens(saved);
    }
  }, []);

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <AmbientBackground />

      <div
        className="relative z-10 flex min-h-0 flex-1 flex-col"
        style={{
          padding: 'var(--deck-gap)',
          gap: 'var(--deck-gap)',
        }}
      >
        {showTopBar && (
          <TopBar
            onOpenStudio={() => setStudioOpen((v) => !v)}
            onOpenConnect={() => setConnectOpen(true)}
          />
        )}

        <SpatialPlaylistBar />

        <div
          className={`mx-auto flex min-h-0 w-full max-w-5xl flex-1 ${sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`}
          style={{ gap: 'var(--deck-gap)' }}
        >
          {sidebarPosition !== 'hidden' && <Sidebar />}
          <LibraryView />
        </div>

        <TransportDock onOpenStudio={() => setStudioOpen((v) => !v)} />
      </div>

      <CustomizationStudio open={studioOpen} onOpenChange={setStudioOpen} />
      <SpotifyConnectModal open={connectOpen} onOpenChange={setConnectOpen} />
      <ToastStack />
    </div>
  );
}
