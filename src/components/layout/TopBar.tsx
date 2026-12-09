import { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as Popover from '@radix-ui/react-popover';
import {
  Activity,
  ArrowDownToLine,
  ChevronDown,
  Command,
  FileAudio,
  Heart,
  Maximize2,
  MoreHorizontal,
  PictureInPicture2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { applyUpdate, checkForUpdate, updateCopy, waitForUpdatedLauncher, type UpdateStatus } from '../../lib/updater';
import { useShellInfo } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { isDocumentPipSupported, openMiniPipDeck } from '../player/MiniPipController';
import { DevicePickerPopover } from '../spotify/DevicePickerPopover';
import { Button, IconButton } from '../ui/kit';
import { ThemeGallery } from '../ui/ThemeGallery';
import { Sticker } from '../comic';
import '../../styles/comic-shell.css';

const BRAND_LETTERS = ['T', 'O', 'N', 'O'];
const BRAND_TILTS = [-3, 2, -2, 3];
const BRAND_LIFT = [0, -1, 1, -1];

interface TopBarProps {
  onOpenStudio: () => void;
  onOpenConnect: () => void;
  onOpenPalette?: () => void;
  onOpenDiagnostics?: () => void;
  onToggleZen?: () => void;
  maxWidthClass?: string;
}

export function TopBar({
  onOpenStudio,
  onOpenConnect,
  onOpenPalette,
  onOpenDiagnostics,
  onToggleZen,
  maxWidthClass = 'max-w-6xl',
}: TopBarProps) {
  const mode = usePlayerStore((s) => s.mode);
  const sessionMode = usePlayerStore((s) => s.sessionMode);
  const sdkReady = usePlayerStore((s) => s.sdkReady);
  const needsReconnect = usePlayerStore((s) => s.needsReconnect);
  const activeView = usePlayerStore((s) => s.activeView);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const setActiveView = usePlayerStore((s) => s.setActiveView);
  const pushToast = usePlayerStore((s) => s.pushToast);

  const [updateInfo, setUpdateInfo] = useState<UpdateStatus | null>(null);
  const [updating, setUpdating] = useState(false);
  const shellKind = useShellInfo()?.shell;
  const [toolsOpen, setToolsOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  const updatingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (updatingTimerRef.current) clearTimeout(updatingTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void checkForUpdate().then((info) => {
      if (active && info?.updateAvailable) {
        setUpdateInfo(info);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleApplyUpdate = async () => {
    if (updating) return;
    setUpdating(true);
    const copy = updateCopy(shellKind, updateInfo?.latestVersion ?? '');
    pushToast(copy.downloading, 'info');
    const res = await applyUpdate();
    if (res.ok) {
      pushToast(copy.installing, 'info');
      // The Tauri app is closed and restarted by its installer; nothing to wait for here.
      if (shellKind === 'tauri') {
        // Safety net: if the app is not closed by the installer, re-enable the button.
        updatingTimerRef.current = setTimeout(() => setUpdating(false), 60_000);
        return;
      }
      const ready = await waitForUpdatedLauncher(updateInfo?.latestVersion ?? '');
      if (ready) {
        pushToast('Güncelleme hazır, Tono yenileniyor...', 'success');
        window.location.reload();
      } else {
        setUpdating(false);
        pushToast("Yeni sürüm henüz yanıt vermedi; Tono'yu kapatıp yeniden açabilirsin.", 'info');
      }
    } else {
      setUpdating(false);
      pushToast(res.error || 'Güncelleme uygulanamadı.', 'error');
    }
  };

  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const currentColors = useThemeStore((s) => s.theme.colors);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];
  const activePreset = allPresets.find((p) => p.id === activePresetId);

  const hasSpotify = sessionMode === 'spotify' || mode === 'spotify';
  const isLive = hasSpotify && sdkReady && !needsReconnect;
  const dotColor = needsReconnect
    ? '#fb7185'
    : isLive
      ? '#22c55e'
      : hasSpotify
        ? '#f59e0b'
        : 'var(--color-accent)';

  const statusTooltip = needsReconnect
    ? 'Spotify oturumu sona erdi — tekrar bağlan'
    : isLive
      ? 'Spotify canlı bağlı — bağlantı ayarları'
      : hasSpotify
        ? 'Spotify senkronize ediliyor — bağlantı ayarları'
        : 'Demo Modu — Spotify hesabını bağla';

  return (
    <header
      className={`deck-panel deck-topbar comic-masthead mx-auto flex w-full ${maxWidthClass} shrink-0 items-center justify-between ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      {/* Sol: masthead (marka), bağlantı noktası, güncelleme */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="comic-brand">
          <span className="sr-only">Tono</span>
          <span className="comic-brand__mark" aria-hidden="true">
            <span className="comic-brand__block" />
            <span className="comic-brand__word">
              {BRAND_LETTERS.map((ch, i) => (
                <span key={i} style={{ transform: `rotate(${BRAND_TILTS[i]}deg) translateY(${BRAND_LIFT[i]}px)` }}>
                  {ch}
                </span>
              ))}
            </span>
          </span>
          <span className="comic-brand__issue" aria-hidden="true">
            <Sticker color="white" rotate={3} comic>
              No. 01
            </Sticker>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenConnect}
          title={statusTooltip}
          aria-label={statusTooltip}
          className="comic-status"
        >
          <span className="comic-status__dot" style={{ backgroundColor: dotColor }} />
          {needsReconnect && <span className="comic-hide-sm">TEKRAR BAĞLAN</span>}
        </button>

        {updateInfo?.updateAvailable && (
          <Button
            size="sm"
            variant="secondary"
            disabled={updating}
            onClick={() => void handleApplyUpdate()}
            title={updateCopy(shellKind, updateInfo.latestVersion).title}
            icon={<ArrowDownToLine className="h-3 w-3" />}
            style={{ '--tk-fg': 'var(--color-accent)' } as CSSProperties}
          >
            <span>{updating ? 'Güncelleniyor…' : `v${updateInfo.latestVersion}`}</span>
          </Button>
        )}
      </div>

      {/* Orta: bitişik tuş takımı (Arama, Beğendiklerim, Yerel, Zen) */}
      <nav className="comic-keypad" aria-label="Üst Gezinme">
        <IconButton
          label="Arama"
          title="Arama (/)"
          size="sm"
          pressed={activeView === 'search'}
          onClick={() => setActiveView('search')}
        >
          <Search className="h-4 w-4" strokeWidth={2.5} />
        </IconButton>

        <IconButton
          label="Beğendiklerim"
          title={`Beğendiklerim (${likedTotal})`}
          size="sm"
          pressed={activeView === 'liked'}
          onClick={() => setActiveView('liked')}
        >
          <Heart className={`h-4 w-4 ${activeView === 'liked' ? 'fill-current' : ''}`} strokeWidth={2.5} />
        </IconButton>

        <IconButton
          label="Yerel Kütüphane"
          title="Yerel Kütüphane"
          size="sm"
          className="comic-hide-sm"
          pressed={activeView === 'local'}
          onClick={() => setActiveView('local')}
        >
          <FileAudio className="h-4 w-4" strokeWidth={2.5} />
        </IconButton>

        {onToggleZen && (
          <IconButton label="Zen Modu" title="Zen Sahne Modu (Z)" size="sm" className="comic-hide-sm" onClick={onToggleZen}>
            <Maximize2 className="h-4 w-4" strokeWidth={2.5} />
          </IconButton>
        )}
      </nav>

      {/* Right: Visual Theme Gallery Popover, Spotify Devices (only when live), Tools Menu, Studio */}
      <div className="comic-masthead__right">
        <Popover.Root open={themeOpen} onOpenChange={setThemeOpen}>
          <Popover.Trigger asChild>
            <Button
              size="sm"
              data-testid="topbar-theme-trigger"
              aria-label="Hızlı Tema Seçimi"
              title="Tema Galerisini Aç"
            >
              <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full border border-[var(--color-border)]" style={{ backgroundColor: currentColors.accent }} />
                <span className="h-2 w-2 rounded-full border border-[var(--color-border)]" style={{ backgroundColor: currentColors.accentSecondary }} />
              </span>
              <span className="hidden max-w-[118px] truncate sm:inline">
                {activePreset ? activePreset.name : 'Özel'}
              </span>
              <ChevronDown className="h-3 w-3 text-[var(--color-muted)]" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              data-testid="topbar-theme-popover"
              className="deck-panel tono-panel-pop z-50 max-h-[75vh] w-[min(94vw,470px)] overflow-y-auto p-3 shadow-2xl outline-none"
            >
              <div className="mb-2 flex items-center justify-between px-0.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--color-muted)]">
                  Tema Galerisi
                </span>
                <span className="font-mono text-[10px] text-[var(--color-muted)]">
                  {allPresets.length} tema
                </span>
              </div>
              <ThemeGallery onSelect={() => setThemeOpen(false)} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <DevicePickerPopover />

        <Popover.Root open={toolsOpen} onOpenChange={setToolsOpen}>
          <Popover.Trigger asChild>
            <IconButton
              label="Araçlar"
              title="Araçlar (Yerel Ses, PiP, Komut Paleti, MIDI)"
              size="sm"
              style={activeView === 'local' ? ({ '--tk-fg': 'var(--color-accent)' } as CSSProperties) : undefined}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </IconButton>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              className="deck-panel z-50 w-52 space-y-1 p-1.5 text-xs shadow-2xl outline-none"
            >
              {onToggleZen && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onToggleZen();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-elevated)] sm:hidden"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Zen Modu
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveView('local');
                  setToolsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--color-surface-elevated)] ${
                  activeView === 'local' ? 'text-[var(--color-accent)]' : 'text-[var(--color-text)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FileAudio className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Yerel Ses (FFT)
                </span>
              </button>

              {isDocumentPipSupported() && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    openMiniPipDeck().catch(() => pushToast('Mini oynatıcı açılamadı.', 'error'));
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-elevated)]"
                >
                  <PictureInPicture2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Mini Deck (PiP)
                </button>
              )}

              {onOpenPalette && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenPalette();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-elevated)]"
                >
                  <span className="flex items-center gap-2">
                    <Command className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                    Komut Paleti
                  </span>
                  <kbd className="font-mono text-[10px] text-[var(--color-muted)]">Ctrl+K</kbd>
                </button>
              )}

              {onOpenDiagnostics && (
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenDiagnostics();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-elevated)]"
                >
                  <Activity className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                  Tanılama & MIDI
                </button>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <IconButton label="Özelleştir" title="Özelleştir (C)" size="sm" variant="secondary" onClick={onOpenStudio}>
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
        </IconButton>
      </div>
    </header>
  );
}
