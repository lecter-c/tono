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
      className={`deck-panel deck-topbar mx-auto flex h-11 w-full ${maxWidthClass} shrink-0 items-center justify-between gap-3 px-4 ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      {/* Left: Clean Tono emblem + minimal status dot */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center" aria-label="Tono">
          <svg
            viewBox="42 28 710 200"
            className="h-[22px] w-auto shrink-0 transition-all duration-300"
            role="img"
            style={{
              filter:
                'drop-shadow(0 0 calc(var(--glow-enabled, 1) * 7px) color-mix(in srgb, var(--glow-color) 42%, transparent))',
            }}
          >
            <title>Tono</title>
            <defs>
              <linearGradient id="tonoEmblemThemeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--color-accent)" />
                <stop offset="100%" stopColor="var(--color-accent-2, var(--color-accent))" />
              </linearGradient>
            </defs>
            <g fillRule="evenodd">
              <path
                id="T"
                transform="translate(50 36)"
                fill="url(#tonoEmblemThemeGrad)"
                d="M0 52 H98 C116 52 129 29 139 0 C138 42 158 61 206 54 C163 67 138 85 134 136 C130 104 118 77 98 77 H78 V184 H47 V77 H0 Z"
              />
              <g id="tono" fill="var(--color-text)">
                <path
                  id="t"
                  transform="translate(291 64)"
                  d="M15 12 L46 0 V36 H86 L80 61 H46 V104 C46 121 55 127 70 124 L82 121 L79 147 C73 149 67 150 59 150 C30 150 15 135 15 106 V61 H0 V36 H15 Z"
                />
                <path
                  id="o1"
                  transform="translate(378 64)"
                  d="M59 34 C94 34 117 58 117 91 C117 125 93 150 58 150 C23 150 0 126 0 93 C0 59 24 34 59 34 Z M61 59 C43 59 31 74 31 95 C31 113 41 125 56 125 C74 125 86 110 86 89 C86 71 76 59 61 59 Z"
                />
                <path
                  id="n"
                  transform="translate(507 64)"
                  d="M0 36 H29 V53 C37 41 49 34 66 34 C92 34 107 51 107 81 V148 H76 V85 C76 69 69 61 56 61 C40 61 31 73 31 91 V148 H0 Z"
                />
                <path
                  id="o2"
                  transform="translate(625 64)"
                  d="M59 34 C94 34 117 58 117 91 C117 125 93 150 58 150 C23 150 0 126 0 93 C0 59 24 34 59 34 Z M61 59 C43 59 31 74 31 95 C31 113 41 125 56 125 C74 125 86 110 86 89 C86 71 76 59 61 59 Z"
                />
              </g>
            </g>
          </svg>
        </div>

        <button
          type="button"
          onClick={onOpenConnect}
          title={statusTooltip}
          aria-label={statusTooltip}
          className="group flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[10px] font-mono tracking-[0.14em] text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)]"
        >
          <span
            className="h-2 w-2 rounded-full transition-transform group-hover:scale-125"
            style={{
              backgroundColor: dotColor,
              boxShadow: `0 0 8px ${dotColor}`,
            }}
          />
          {needsReconnect && <span className="text-rose-400">TEKRAR BAĞLAN</span>}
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

      {/* Center: Clean unified 3-icon pill (Search, Liked, Zen) */}
      <nav
        className="flex items-center gap-1 rounded-full border border-[var(--color-border)]/70 bg-[var(--color-bg)]/50 p-0.5"
        aria-label="Üst Gezinme"
      >
        <IconButton
          label="Arama"
          title="Arama (/)"
          size="sm"
          pressed={activeView === 'search'}
          onClick={() => setActiveView('search')}
        >
          <Search className="h-3.5 w-3.5" />
        </IconButton>

        <IconButton
          label="Beğendiklerim"
          title={`Beğendiklerim (${likedTotal})`}
          size="sm"
          pressed={activeView === 'liked'}
          onClick={() => setActiveView('liked')}
        >
          <Heart className={`h-3.5 w-3.5 ${activeView === 'liked' ? 'fill-current' : ''}`} />
        </IconButton>

        <IconButton
          label="Yerel Kütüphane"
          title="Yerel Kütüphane"
          size="sm"
          pressed={activeView === 'local'}
          onClick={() => setActiveView('local')}
        >
          <FileAudio className="h-3.5 w-3.5" />
        </IconButton>

        {onToggleZen && (
          <IconButton label="Zen Modu" title="Zen Sahne Modu (Z)" size="sm" onClick={onToggleZen}>
            <Maximize2 className="h-3.5 w-3.5" />
          </IconButton>
        )}
      </nav>

      {/* Right: Visual Theme Gallery Popover, Spotify Devices (only when live), Tools Menu, Studio */}
      <div className="flex items-center gap-1.5">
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
