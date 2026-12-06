import { useEffect, useState } from 'react';
import { Activity, ArrowDownToLine, Command, FileAudio, Heart, Maximize2, PictureInPicture2, Search, SlidersHorizontal } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { applyUpdate, checkForUpdate, type UpdateStatus } from '../../lib/updater';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { isDocumentPipSupported, openMiniPipDeck } from '../player/MiniPipController';
import { DevicePickerPopover } from '../spotify/DevicePickerPopover';

interface TopBarProps {
  onOpenStudio: () => void;
  onOpenConnect: () => void;
  onOpenPalette?: () => void;
  onOpenDiagnostics?: () => void;
  onToggleZen?: () => void;
}

export function TopBar({ onOpenStudio, onOpenConnect, onOpenPalette, onOpenDiagnostics, onToggleZen }: TopBarProps) {
  const mode = usePlayerStore((s) => s.mode);
  const sdkReady = usePlayerStore((s) => s.sdkReady);
  const needsReconnect = usePlayerStore((s) => s.needsReconnect);
  const activeView = usePlayerStore((s) => s.activeView);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const setActiveView = usePlayerStore((s) => s.setActiveView);
  const pushToast = usePlayerStore((s) => s.pushToast);

  const [updateInfo, setUpdateInfo] = useState<UpdateStatus | null>(null);
  const [updating, setUpdating] = useState(false);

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
    pushToast(`Tono v${updateInfo?.latestVersion ?? ''} indiriliyor...`, 'info');
    const res = await applyUpdate();
    if (res.ok) {
      pushToast('Güncelleme hazır, Tono yeniden başlatılıyor...', 'success');
      setTimeout(() => window.location.reload(), 2400);
    } else {
      setUpdating(false);
      pushToast(res.error || 'Güncelleme uygulanamadı.', 'error');
    }
  };

  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);
  const shellDesign = useThemeStore((s) => s.theme.layout.shellDesign);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];

  const isLive = mode === 'spotify' && sdkReady && !needsReconnect;
  const dotColor = needsReconnect
    ? '#fb7185'
    : isLive
      ? '#22c55e'
      : mode === 'spotify'
        ? '#f59e0b'
        : 'var(--color-accent)';

  const statusText =
    shellDesign === 'tactical'
      ? needsReconnect
        ? 'ERR::AUTH'
        : isLive
          ? 'SYS::LIVE'
          : mode === 'spotify'
            ? 'SYS::SYNC'
            : 'SYS::DEMO'
      : needsReconnect
        ? 'TEKRAR BAĞLAN'
        : isLive
          ? 'LIVE'
          : mode === 'spotify'
            ? 'SYNC'
            : 'DEMO';

  return (
    <header
      className={`deck-panel deck-topbar mx-auto flex h-12 w-full max-w-6xl shrink-0 items-center justify-between gap-3 px-4 ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      {/* Left: Custom Tono emblem + wordmark (dynamically adapts to active theme colors) */}
      <div className="flex items-center gap-3.5">
        <div className="flex items-center" aria-label="Tono">
          <svg
            viewBox="42 28 710 200"
            className="h-6 w-auto shrink-0 transition-all duration-300"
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

        {updateInfo?.updateAvailable && (
          <button
            type="button"
            disabled={updating}
            onClick={() => void handleApplyUpdate()}
            title={`Tono v${updateInfo.latestVersion} sürümüne güncelle`}
            className="deck-glow-border flex items-center gap-1 rounded-full bg-[var(--color-surface-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-accent)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <ArrowDownToLine className="h-3 w-3" />
            <span>{updating ? 'Güncelleniyor…' : `v${updateInfo.latestVersion}`}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenConnect}
          title={
            needsReconnect
              ? 'Spotify oturumu sona erdi — tekrar bağlan'
              : isLive
                ? 'Spotify canlı bağlı — bağlantı ayarları'
                : 'Spotify hesabını bağla'
          }
          className="group flex items-center gap-2 rounded px-1.5 py-1 text-[10px] font-mono tracking-[0.18em] text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)]"
        >
          <span
            className="h-2 w-2 rounded-full transition-transform group-hover:scale-125"
            style={{
              backgroundColor: dotColor,
              boxShadow: `0 0 8px ${dotColor}`,
            }}
          />
          {shellDesign !== 'editorial' && (
            <span className={needsReconnect ? 'text-rose-400' : ''}>{statusText}</span>
          )}
        </button>
      </div>

      {/* Center: Icon-only Search & Icon-only Liked Songs */}
      <nav className="flex items-center gap-2" aria-label="Üst Gezinme">
        <button
          type="button"
          aria-label="Arama"
          title="Arama (/)"
          onClick={() => setActiveView('search')}
          className={`uiverse-btn deck-dock-icon flex h-8 w-8 items-center justify-center rounded-full border ${
            activeView === 'search'
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)]'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-label="Beğendiklerim"
          title={`Beğendiklerim (${likedTotal})`}
          onClick={() => setActiveView('liked')}
          className={`uiverse-btn deck-dock-icon flex h-8 w-8 items-center justify-center rounded-full border ${
            activeView === 'liked'
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)]'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${activeView === 'liked' ? 'fill-current' : ''}`} />
        </button>

        {onToggleZen && (
          <button
            type="button"
            aria-label="Zen Modu"
            title="Zen Sahne Modu (Z)"
            onClick={onToggleZen}
            className="uiverse-btn deck-dock-icon flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)] hover:text-[var(--color-accent)]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          aria-label="Yerel Ses Dosyaları"
          title="Yerel Ses Dosyaları (Gerçek FFT)"
          onClick={() => setActiveView('local')}
          className={`uiverse-btn deck-dock-icon flex h-8 w-8 items-center justify-center rounded-full border ${
            activeView === 'local'
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)]'
          }`}
        >
          <FileAudio className="h-3.5 w-3.5" />
        </button>
      </nav>

      {/* Right: Device picker, PiP Mini Deck, theme selector + minimal Studio trigger */}
      <div className="flex items-center gap-2">
        <DevicePickerPopover />

        {isDocumentPipSupported() && (
          <button
            type="button"
            onClick={() => void openMiniPipDeck()}
            title="Her Zaman Üstte Mini Deck"
            aria-label="Her Zaman Üstte Mini Deck"
            className="uiverse-btn deck-dock-icon hidden h-8 w-8 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/70 text-[var(--color-muted)] hover:text-[var(--color-accent)] sm:flex"
          >
            <PictureInPicture2 className="h-3.5 w-3.5" />
          </button>
        )}
        <select
          aria-label="Hızlı Tema Seçimi"
          value={activePresetId ?? ''}
          onChange={(e) => {
            if (e.target.value) applyPreset(e.target.value);
          }}
          className="hidden rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-2.5 py-1 text-[11px] text-[var(--color-muted)] outline-none hover:text-[var(--color-text)] focus:border-[var(--color-accent)] sm:block"
        >
          {!activePresetId && <option value="">Özel</option>}
          {allPresets.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>

        {onOpenPalette && (
          <button
            type="button"
            onClick={onOpenPalette}
            title="Komut Paleti (Ctrl+K)"
            aria-label="Komut Paleti"
            className="uiverse-btn flex h-8 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/70 px-2 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            <Command className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <kbd className="hidden font-mono text-[10px] sm:inline">Ctrl+K</kbd>
          </button>
        )}

        {onOpenDiagnostics && (
          <button
            type="button"
            onClick={onOpenDiagnostics}
            title="Tanılama & MIDI"
            aria-label="Tanılama ve MIDI"
            className="uiverse-btn deck-dock-icon hidden h-8 w-8 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]/70 text-[var(--color-muted)] hover:text-[var(--color-accent)] sm:flex"
          >
            <Activity className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenStudio}
          title="Özelleştir (C)"
          aria-label="Özelleştir"
          className="uiverse-btn flex h-8 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 text-xs text-[var(--color-text)]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          <kbd className="font-mono text-[10px] text-[var(--color-muted)]">C</kbd>
        </button>
      </div>
    </header>
  );
}
