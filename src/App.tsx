import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar } from './components/layout/TopBar';
import { Sidebar } from './components/layout/Sidebar';
import { SpatialPlaylistBar } from './components/layout/SpatialPlaylistBar';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { LibraryView } from './components/library/LibraryView';
import { QueueDrawer } from './components/library/QueueDrawer';
import { TransportDock } from './components/player/TransportDock';
import { LocalEqDrawer } from './components/player/LocalEqDrawer';
import { ZenStage } from './components/zen/ZenStage';
import { CommandPalette } from './components/command/CommandPalette';
import { CustomizationStudio } from './components/studio/CustomizationStudio';
import { SpotifyConnectModal } from './components/spotify/SpotifyConnectModal';
import { DiagnosticsModal } from './components/ui/DiagnosticsModal';
import { ShortcutGuide } from './components/ui/ShortcutGuide';
import { ToastStack } from './components/ui/Toast';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { initMediaSessionHandlers, syncMediaSessionState } from './lib/mediaSessionBridge';
import { acquirePlaybackOwnerLock } from './lib/tabCoordinator';
import { applyThemeToDocument } from './lib/theme-css';
import {
  exchangeCodeForToken,
  getSavedClientId,
  loadSavedTokens,
} from './lib/spotify-auth';
import { useThemeStore } from './store/themeStore';
import { usePlayerStore } from './store/playerStore';
import type { ListDockPosition } from './types/theme';

let spotifyBootstrapped = false;

const DROP_LABELS: Record<ListDockPosition, string> = {
  top: 'Üstte (Oynatıcı Altta Sabit)',
  bottom: 'Altta (Oynatıcı Üstte Sabit)',
  left: 'Solda · Yan Yana (Oynatıcı Sağda Sabit)',
  right: 'Sağda · Yan Yana (Oynatıcı Solda Sabit)',
};

export default function App() {
  const [studioOpen, setStudioOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [shortcutGuideExpanded, setShortcutGuideExpanded] = useState(false);
  const [draggingList, setDraggingList] = useState(false);
  const [hoverZone, setHoverZone] = useState<ListDockPosition | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const showTopBar = useThemeStore((s) => s.theme.layout.showTopBar);
  const sidebarPosition = useThemeStore((s) => s.theme.layout.sidebarPosition);
  const listDockPosition = useThemeStore((s) => s.theme.layout.listDockPosition);
  const setLayout = useThemeStore((s) => s.setLayout);

  const toggleStudio = useCallback(() => setStudioOpen((v) => !v), []);
  const toggleZen = useCallback(() => setZenMode((v) => !v), []);
  const exitZen = useCallback(() => setZenMode(false), []);
  const togglePalette = useCallback(() => setPaletteOpen((v) => !v), []);
  const toggleQueue = useCallback(() => setQueueOpen((v) => !v), []);
  const toggleShortcutGuide = useCallback(() => setShortcutGuideExpanded((v) => !v), []);
  useKeyboardShortcuts({
    onToggleStudio: toggleStudio,
    onToggleZen: toggleZen,
    onExitZen: exitZen,
    onTogglePalette: togglePalette,
    onToggleQueue: toggleQueue,
    onToggleShortcutGuide: toggleShortcutGuide,
  });

  useEffect(() => {
    applyThemeToDocument(useThemeStore.getState().theme);
    const syncAutoTheme = () => {
      useThemeStore.getState().applyAutoThemeForHour(new Date().getHours());
    };
    syncAutoTheme();
    const timer = setInterval(syncAutoTheme, 60_000);

    // Zero-re-render VisionOS specular cursor glint tracker on hovered .deck-panel
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const panel = target?.closest?.('.deck-panel') as HTMLElement | null;
      if (!panel) return;
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
      panel.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const unsubMedia = usePlayerStore.subscribe((st) => {
      syncMediaSessionState(
        st.playback.currentTrack,
        st.playback.isPlaying,
        st.playback.positionMs,
        st.playback.durationMs
      );
    });
    const cleanMediaHandlers = initMediaSessionHandlers({
      onPlay: () => {
        if (!usePlayerStore.getState().playback.isPlaying) void usePlayerStore.getState().togglePlay();
      },
      onPause: () => {
        if (usePlayerStore.getState().playback.isPlaying) void usePlayerStore.getState().togglePlay();
      },
      onNext: () => void usePlayerStore.getState().nextTrack(),
      onPrev: () => void usePlayerStore.getState().prevTrack(),
      onSeekTo: (ms) => void usePlayerStore.getState().seekTo(ms),
    });
    const releaseTabLock = acquirePlaybackOwnerLock((isOwner) => {
      if (!isOwner) {
        usePlayerStore
          .getState()
          .pushToast('Müzik başka bir pencerede aktif; bu pencere kumanda modunda.', 'info');
      }
    });

    return () => {
      clearInterval(timer);
      window.removeEventListener('pointermove', onPointerMove);
      unsubMedia();
      cleanMediaHandlers();
      releaseTabLock();
    };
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

  // Non-overlapping magnetic drag-to-dock handler for the track list panel
  useEffect(() => {
    if (!draggingList) return;
    let latestZone: ListDockPosition = listDockPosition;

    const computeZone = (clientX: number, clientY: number): ListDockPosition => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return listDockPosition;
      const rx = (clientX - rect.left) / rect.width;
      const ry = (clientY - rect.top) / rect.height;
      if (rx < 0.3) return 'left';
      if (rx > 0.7) return 'right';
      if (ry > 0.62) return 'bottom';
      return 'top';
    };

    const onMove = (e: PointerEvent) => {
      latestZone = computeZone(e.clientX, e.clientY);
      setHoverZone(latestZone);
    };

    const onUp = () => {
      setLayout({ listDockPosition: latestZone });
      setDraggingList(false);
      setHoverZone(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingList, listDockPosition, setLayout]);

  const isSideBySide = listDockPosition === 'left' || listDockPosition === 'right';

  const libraryBlock = (
    <div
      className={`flex min-h-0 min-w-0 flex-1 ${
        sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
      }`}
      style={{ gap: 'var(--deck-gap)' }}
    >
      {sidebarPosition !== 'hidden' && <Sidebar />}
      <LibraryView onStartDragList={() => setDraggingList(true)} />
    </div>
  );

  const playerBlock = (
    <TransportDock
      onOpenStudio={() => setStudioOpen((v) => !v)}
      onOpenEq={() => setEqOpen(true)}
      sideBySide={isSideBySide}
    />
  );

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <AmbientBackground />

      {zenMode ? (
        <ZenStage onExitZen={exitZen} onOpenStudio={toggleStudio} />
      ) : (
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
            onOpenPalette={togglePalette}
            onOpenDiagnostics={() => setDiagnosticsOpen(true)}
            onToggleZen={toggleZen}
          />
        )}

        <SpatialPlaylistBar />

        {/* Non-overlapping Tiling Workspace: List + Pinned Player */}
        <div
          ref={workspaceRef}
          data-dock-position={listDockPosition}
          className={`relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 ${
            isSideBySide ? 'flex-row' : 'flex-col'
          }`}
          style={{ gap: 'var(--deck-gap)' }}
        >
          {listDockPosition === 'top' && (
            <>
              {libraryBlock}
              {playerBlock}
            </>
          )}
          {listDockPosition === 'bottom' && (
            <>
              {playerBlock}
              {libraryBlock}
            </>
          )}
          {listDockPosition === 'left' && (
            <>
              {libraryBlock}
              {playerBlock}
            </>
          )}
          {listDockPosition === 'right' && (
            <>
              {playerBlock}
              {libraryBlock}
            </>
          )}

          {/* Magnetic non-overlapping drop zone preview while dragging list */}
          {draggingList && hoverZone && (
            <div className="pointer-events-none absolute inset-0 z-40">
              <div
                className={`deck-glow-border absolute flex items-center justify-center rounded-2xl border-2 border-dashed bg-[var(--color-accent)]/12 text-xs font-semibold tracking-wider text-[var(--color-accent)] backdrop-blur-xs transition-all duration-150 ${
                  hoverZone === 'left'
                    ? 'top-0 bottom-0 left-0 w-[62%]'
                    : hoverZone === 'right'
                      ? 'top-0 right-0 bottom-0 w-[62%]'
                      : hoverZone === 'bottom'
                        ? 'right-0 bottom-0 left-0 h-[55%]'
                        : 'top-0 right-0 left-0 h-[55%]'
                }`}
              >
                {DROP_LABELS[hoverZone]}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      <QueueDrawer open={queueOpen} onOpenChange={setQueueOpen} />
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onToggleZen={toggleZen}
        onToggleStudio={toggleStudio}
      />
      <CustomizationStudio open={studioOpen} onOpenChange={setStudioOpen} />
      <SpotifyConnectModal open={connectOpen} onOpenChange={setConnectOpen} />
      <LocalEqDrawer open={eqOpen} onOpenChange={setEqOpen} />
      <DiagnosticsModal open={diagnosticsOpen} onOpenChange={setDiagnosticsOpen} />
      <ShortcutGuide
        expanded={shortcutGuideExpanded}
        onToggleExpanded={toggleShortcutGuide}
        hiddenByOverlay={paletteOpen}
      />
      <ToastStack />
    </div>
  );
}
