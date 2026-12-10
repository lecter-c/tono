import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { TopBar } from './components/layout/TopBar';
import { Sidebar } from './components/layout/Sidebar';
import { SpatialPlaylistBar } from './components/layout/SpatialPlaylistBar';
import { StageSplitter } from './components/layout/StageSplitter';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { LibraryView } from './components/library/LibraryView';
import { QueueDrawer } from './components/library/QueueDrawer';
import { TransportDock } from './components/player/TransportDock';
import { SpotifyConnectModal } from './components/spotify/SpotifyConnectModal';
import { DiagnosticsModal } from './components/ui/DiagnosticsModal';
import { ShortcutGuide } from './components/ui/ShortcutGuide';
import { OfflineBand, ToastBanner, ToastStack } from './components/ui/Toast';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { initMediaSessionHandlers, syncMediaSessionState } from './lib/mediaSessionBridge';
import { acquirePlaybackOwnerLock } from './lib/tabCoordinator';
import { applyThemeToDocument } from './lib/theme-css';
import {
  exchangeCodeForToken,
  getSavedClientId,
  loadSavedTokens,
  TOKENS_STORAGE_KEY,
} from './lib/spotify-auth';
import { useThemeStore } from './store/themeStore';
import { usePlayerStore } from './store/playerStore';
import { useUiPreferencesStore } from './store/uiPreferencesStore';
import { startHistoryRecording } from './store/historyStore';
import { detectLauncher, startLauncherBridge } from './lib/launcherBridge';
import { checkSpotifyDrm, consumeMigration, isWebViewHost } from './lib/windowMode';
import { useTrackNotifications } from './hooks/useTrackNotifications';
import type { ListDockPosition } from './types/theme';
import { useReducedMotion } from './hooks/useMotion';
import { usePerformanceGuard } from './hooks/usePerformanceGuard';
import { GettingStartedCard } from './components/onboarding/GettingStartedCard';
import { SuccessorBanner } from './components/onboarding/SuccessorBanner';
import { useElementSize } from './hooks/useElementSize';
import { resolvePlaylistLayout } from './components/layout/playlistGeometry';

const LocalEqDrawer = lazy(() =>
  import('./components/player/LocalEqDrawer').then((m) => ({ default: m.LocalEqDrawer }))
);
const ZenStage = lazy(() => import('./components/zen/ZenStage').then((m) => ({ default: m.ZenStage })));
const CommandPalette = lazy(() =>
  import('./components/command/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const CustomizationStudio = lazy(() =>
  import('./components/studio/CustomizationStudio').then((m) => ({ default: m.CustomizationStudio }))
);

let oauthHandled = false;
let oauthExchange: Promise<Awaited<ReturnType<typeof exchangeCodeForToken>> | null> | null = null;
let ownerNow = false;
let spotifyBootstrapped = false;
let localCatalogHydrated = false;
let windowStartupChecked = false;
let windowStartupMounts = 0;
const windowStartupTimers = new Set<number>();
let windowStartupCancelled = false;

const OWNER_ELSEWHERE_MESSAGE = 'Tono başka bir pencerede aktif; bu pencere kumanda modunda.';
/** Kilit StrictMode çift bağlanmasında geç gelebilir; bant ancak bu süreden sonra gösterilir. */
const OWNER_GRACE_MS = 300;

function dismissOwnerElsewhereToast() {
  const st = usePlayerStore.getState();
  st.toasts.filter((t) => t.message === OWNER_ELSEWHERE_MESSAGE).forEach((t) => st.dismissToast(t.id));
}

function focusPlayerControl() {
  const el =
    document.querySelector<HTMLElement>('.cp-key--play') ??
    document.querySelector<HTMLElement>('[data-testid="flat-transport"] button');
  el?.focus();
}

const DROP_LABELS: Record<ListDockPosition, string> = {
  top: 'Oynatıcı altta · liste üstte',
  bottom: 'Oynatıcı üstte · liste altta',
  left: 'Oynatıcı sağda · yan yana',
  right: 'Oynatıcı solda · yan yana',
};

export default function App() {
  const [isPlaybackOwner, setIsPlaybackOwner] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [shortcutGuideExpanded, setShortcutGuideExpanded] = useState(false);
  const [draggingList, setDraggingList] = useState(false);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [hoverZone, setHoverZone] = useState<ListDockPosition | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const workspaceRef = useRef<HTMLDivElement>(null);
  const workspaceSize = useElementSize<HTMLDivElement>(window.innerWidth - 32, window.innerHeight - 90);
  const playlistBarMode = useUiPreferencesStore((s) => s.playlistBarMode);
  const setWorkspaceElement = useCallback((el: HTMLDivElement | null) => {
    workspaceRef.current = el;
    workspaceSize.ref(el);
  }, [workspaceSize.ref]);

  const showTopBar = useThemeStore((s) => s.theme.layout.showTopBar);
  const sidebarPosition = useThemeStore((s) => s.theme.layout.sidebarPosition);
  const listDockPosition = useThemeStore((s) => s.theme.layout.listDockPosition);
  const setLayout = useThemeStore((s) => s.setLayout);

  const workspaceDensity = useUiPreferencesStore((s) => s.workspaceDensity);
  const sideSplitRatio = useUiPreferencesStore((s) => s.sideSplitRatio);
  const setSideSplitRatio = useUiPreferencesStore((s) => s.setSideSplitRatio);
  const pinnedQueuePanel = useUiPreferencesStore((s) => s.pinnedQueuePanel);

  const reducedMotion = useReducedMotion();
  usePerformanceGuard();
  useTrackNotifications();
  useEffect(() => {
    // Warm the lazy chunks after first paint so Ctrl+K / studio / EQ open without a load delay.
    const preload = () => {
      void import('./components/command/CommandPalette');
      void import('./components/studio/CustomizationStudio');
      void import('./components/player/LocalEqDrawer');
      void import('./components/zen/ZenStage');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(preload, { timeout: 3000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(preload, 1500);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reducedMotion ? 'true' : 'false';
  }, [reducedMotion]);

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
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const unsubMedia = usePlayerStore.subscribe((st) => {
      syncMediaSessionState(
        st.playback.currentTrack,
        st.playback.isPlaying,
        st.playback.positionMs,
        st.playback.durationMs
      );
    });
    const stopHistory = startHistoryRecording();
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
    let stopBridge: () => void = () => {};
    let ownerNoticeTimer: number | null = null;
    const clearOwnerNoticeTimer = () => {
      if (ownerNoticeTimer !== null) {
        window.clearTimeout(ownerNoticeTimer);
        ownerNoticeTimer = null;
      }
    };
    const releaseTabLock = acquirePlaybackOwnerLock((isOwner) => {
      setIsPlaybackOwner(isOwner);
      // Only the playback-owner window listens to tray/hotkey commands, so a
      // second Tono window cannot apply each command twice.
      if (isOwner) {
        stopBridge();
        stopBridge = startLauncherBridge();
      }
      if (isOwner) {
        clearOwnerNoticeTimer();
        dismissOwnerElsewhereToast();
      } else if (ownerNoticeTimer === null) {
        ownerNoticeTimer = window.setTimeout(() => {
          ownerNoticeTimer = null;
          usePlayerStore.getState().pushToast(OWNER_ELSEWHERE_MESSAGE, 'info');
        }, OWNER_GRACE_MS);
      }
    });

    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      unsubMedia();
      stopHistory();
      stopBridge();
      cleanMediaHandlers();
      releaseTabLock();
      clearOwnerNoticeTimer();
    };
  }, []);

  useEffect(() => {
    if (!localCatalogHydrated) {
      localCatalogHydrated = true;
      void usePlayerStore.getState().hydrateLocalCatalog();
    }
  }, []);

  // OAuth dönüşü (?code= / error) sahiplikten bağımsız, tek sefer işlenir; yoksa kod
  // sahip olmayan pencerede URL'de bekleyip bayatlar.
  useEffect(() => {
    if (oauthHandled) return;
    oauthHandled = true;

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
      oauthExchange = exchangeCodeForToken(clientId, code)
        .then((tokens) => {
          if (!ownerNow) {
            usePlayerStore.getState().pushToast('Spotify bağlandı; çalma diğer Tono penceresinde.', 'success');
          }
          return tokens;
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'Spotify bağlantısı kurulamadı.';
          usePlayerStore.getState().pushToast(msg, 'error');
          return null;
        });
    }
  }, []);

  // Spotify yalnızca sahip pencerede bağlanır; sahiplik sonradan gelirse tek sefer başlatılır.
  useEffect(() => {
    ownerNow = isPlaybackOwner;
    if (!isPlaybackOwner) return;
    if (spotifyBootstrapped) return;
    spotifyBootstrapped = true;

    if (oauthExchange) {
      // Kod değişimi bittikten sonra bağlan.
      void oauthExchange.then((tokens) => {
        if (tokens) return usePlayerStore.getState().connectSpotifyWithTokens(tokens);
      });
      return;
    }

    const saved = loadSavedTokens();
    if (saved) {
      void usePlayerStore.getState().connectSpotifyWithTokens(saved);
    }
  }, [isPlaybackOwner]);

  // Başka sekmede tamamlanan OAuth: token anahtarı değişince sahip pencere bağlanır.
  useEffect(() => {
    if (!isPlaybackOwner) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKENS_STORAGE_KEY) return;
      if (usePlayerStore.getState().tokens) return;
      const saved = loadSavedTokens();
      if (saved) void usePlayerStore.getState().connectSpotifyWithTokens(saved);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [isPlaybackOwner]);

  // Pencere geçişi: bir kerelik ayar taşıma + WebView2'de Spotify DRM kontrolü.
  useEffect(() => {
    windowStartupMounts += 1;
    windowStartupCancelled = false;
    const cleanup = () => {
      windowStartupMounts -= 1;
      // StrictMode sahte unmount'u hemen yeniden bağlanır; gerçek unmount'ta zamanlayıcıları iptal et.
      window.setTimeout(() => {
        if (windowStartupMounts > 0) return;
        windowStartupCancelled = true;
        windowStartupTimers.forEach((t) => window.clearTimeout(t));
        windowStartupTimers.clear();
      }, 0);
    };
    if (windowStartupChecked) return cleanup;
    windowStartupChecked = true;

    const runStartup = async () => {
      if (await consumeMigration()) {
        usePlayerStore.getState().pushToast('Ayarların taşındı, yeniden yükleniyor…', 'info');
        window.setTimeout(() => window.location.reload(), 600);
        return;
      }
      if (!isWebViewHost()) return;
      const hasSpotify = Boolean(loadSavedTokens() || getSavedClientId());
      if (hasSpotify && !(await checkSpotifyDrm())) {
        usePlayerStore
          .getState()
          .pushToast(
            'Bu pencerede Spotify çalınamıyor (DRM). Ayarlar → Gelişmiş → Pencere bölümünden Chrome penceresine dönebilirsin.',
            'error',
          );
      }
    };

    // detectLauncher geçici ağ hatasında false döner (önbelleksiz): 1 sn ve 3 sn sonra yeniden dene.
    const retryDelays = [1000, 2000]; // ardışık bekleme: toplam 1 sn ve 3 sn
    const attempt = async (index: number): Promise<void> => {
      if (windowStartupCancelled) return;
      if (await detectLauncher()) {
        if (windowStartupCancelled) return;
        await runStartup();
        return;
      }
      if (index >= retryDelays.length || windowStartupCancelled) return;
      const timer = window.setTimeout(() => {
        windowStartupTimers.delete(timer);
        void attempt(index + 1);
      }, retryDelays[index]);
      windowStartupTimers.add(timer);
    };
    void attempt(0);
    return cleanup;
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

  useEffect(() => {
    if (!draggingSplit) return;
    let latestRatio = sideSplitRatio;
    const onMove = (e: PointerEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const raw = (e.clientX - rect.left) / rect.width;
      latestRatio = listDockPosition === 'right' ? 1 - raw : raw;
      setSideSplitRatio(latestRatio, false);
    };
    const onUp = () => {
      setSideSplitRatio(latestRatio, true);
      setDraggingSplit(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingSplit, listDockPosition, sideSplitRatio, setSideSplitRatio]);

  const playlistLayout = resolvePlaylistLayout(playlistBarMode, workspaceSize.width, workspaceSize.height);
  const isStageLayout = playlistLayout === 'leftFlow' || playlistLayout === 'rightFlow' || playlistLayout === 'ring';
  const isSideBySide = !isStageLayout && workspaceSize.width >= 940 && (listDockPosition === 'left' || listDockPosition === 'right');
  const stageSplitRatio = useUiPreferencesStore((s) => s.stageSplitRatio);
  const vsplitMode: 'ring' | null = playlistLayout === 'ring' ? 'ring' : null;
  const vsplitStyle: CSSProperties | undefined =
    vsplitMode === 'ring'
      ? {
          gridTemplateRows: `minmax(var(--vsplit-min-a, 120px), ${stageSplitRatio}fr) 14px minmax(var(--vsplit-min-b, 160px), ${1 - stageSplitRatio}fr) auto`,
          gridTemplateAreas: "'library' 'vsplit' 'carousel' 'player'",
        }
      : undefined;
  const maxWidthClass = 'max-w-none';
  const dockSideDockReserve =
    viewportWidth >= 1200
      ? studioOpen
        ? '484px'
        : queueOpen && pinnedQueuePanel
          ? '340px'
          : undefined
      : undefined;

  const libraryBlock = (
    <div
      className={`flex h-full min-h-0 min-w-0 flex-1 ${
        sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
      }`}
      style={{
        gap: 'var(--deck-gap)',
      }}
    >
      {sidebarPosition !== 'hidden' && <Sidebar />}
      <LibraryView onStartDragList={() => setDraggingList(true)} />
    </div>
  );

  const splitResizer = isSideBySide ? (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Kütüphane ve oynatıcı oranını ayarla"
      data-testid="workspace-resizer"
      onPointerDown={(e) => {
        e.preventDefault();
        setDraggingSplit(true);
      }}
      className="group flex w-2 shrink-0 cursor-col-resize items-center justify-center self-stretch"
    >
      <div className="h-14 w-1 rounded-full bg-[var(--color-border)] transition-colors group-hover:bg-[var(--color-accent)]" />
    </div>
  ) : null;

  const playerBlock = (
    <TransportDock
      onOpenStudio={() => setStudioOpen((v) => !v)}
      onOpenEq={() => setEqOpen(true)}
      eqOpen={eqOpen}
      onOpenQueue={toggleQueue}
      onToggleShortcuts={toggleShortcutGuide}
      sideBySide={isSideBySide}
    />
  );

  return (
    <div className="relative flex h-full w-full flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
      <a
        href="#tono-player"
        className="comic-skip"
        onClick={(e) => {
          e.preventDefault();
          focusPlayerControl();
        }}
      >
        Oynatıcıya atla
      </a>
      <AmbientBackground zenMode={zenMode} />

      {zenMode ? (
        <div
          className="flex min-h-0 flex-1 flex-col transition-[padding] duration-200"
          style={{ paddingRight: dockSideDockReserve }}
        >
          <Suspense fallback={<div className="fixed inset-0 bg-black" aria-busy="true" />}>
            <ZenStage onExitZen={exitZen} onOpenStudio={toggleStudio} />
          </Suspense>
        </div>
      ) : (
      <div
        className="relative z-10 flex min-h-0 flex-1 flex-col transition-[padding] duration-200"
        style={{
          padding: 'var(--deck-gap)',
          paddingRight: dockSideDockReserve ?? 'var(--deck-gap)',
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
            maxWidthClass={maxWidthClass}
          />
        )}
        <ToastBanner />
        <OfflineBand />
        <SuccessorBanner />
        <GettingStartedCard onOpenConnect={() => setConnectOpen(true)} />

        {/* Stable grid slots preserve navigator focus and the WebGL player while layouts change. */}
        <div
          ref={setWorkspaceElement}
          data-dock-position={listDockPosition}
          data-workspace-layout={playlistLayout}
          data-workspace-density={workspaceDensity}
          data-side-by-side={isSideBySide}
          data-vsplit={vsplitMode ?? undefined}
          className={`tono-workspace relative mx-auto min-h-0 min-w-0 w-full ${maxWidthClass} flex-1`}
          style={vsplitStyle ?? (isSideBySide ? {
            gridTemplateColumns: listDockPosition === 'right'
              ? `minmax(300px, ${1 - sideSplitRatio}fr) 8px minmax(320px, ${sideSplitRatio}fr)`
              : `minmax(320px, ${sideSplitRatio}fr) 8px minmax(300px, ${1 - sideSplitRatio}fr)`,
          } : undefined)}
        >
          <div className="tono-workspace-carousel"><SpatialPlaylistBar layout={playlistLayout} /></div>
          <div className="tono-workspace-library">{libraryBlock}</div>
          <div className="tono-workspace-split">{splitResizer}</div>
          {vsplitMode && (
            <div className="tono-workspace-vsplit">
              <StageSplitter workspaceRef={workspaceRef} listPlacement="top" />
            </div>
          )}
          <div className="tono-workspace-player">{playerBlock}</div>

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
      <Suspense fallback={null}>
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          onToggleZen={toggleZen}
          onToggleStudio={toggleStudio}
        />
        <CustomizationStudio open={studioOpen} onOpenChange={setStudioOpen} />
      </Suspense>
      <SpotifyConnectModal open={connectOpen} onOpenChange={setConnectOpen} />
      <Suspense fallback={null}>
        <LocalEqDrawer open={eqOpen} onOpenChange={setEqOpen} />
      </Suspense>
      <DiagnosticsModal open={diagnosticsOpen} onOpenChange={setDiagnosticsOpen} />
      <ShortcutGuide
        expanded={shortcutGuideExpanded}
        onToggleExpanded={toggleShortcutGuide}
        hiddenByOverlay={paletteOpen}
      />
      <ToastStack onOpenQueue={() => setQueueOpen(true)} onReconnect={() => setConnectOpen(true)} />
    </div>
  );
}
