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
      {/* Left: Tono T+✦ emblem + non-AI crisp LED status */}
      <div className="flex items-center gap-3.5">
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" aria-hidden="true">
            <rect
              x="1"
              y="1"
              width="30"
              height="30"
              rx={shellDesign === 'tactical' ? '4' : '8'}
              fill="var(--color-surface-elevated)"
              stroke="var(--color-border)"
              strokeWidth="1.2"
            />
            <rect x="6" y="9.5" width="13.2" height="3.1" rx="0.9" fill="var(--color-text)" />
            <rect x="10.4" y="9.5" width="3.4" height="15.5" rx="0.9" fill="var(--color-text)" />
            <path
              d="M 21.4 4.6 Q 21.8 10.3 27.4 11 Q 21.8 11.7 21.4 17.4 Q 21 11.7 15.4 11 Q 21 10.3 21.4 4.6 Z"
              fill="var(--color-accent)"
            />
          </svg>
          <span
            className="deck-glow-text text-sm tracking-[0.16em] text-[var(--color-text)]"
            style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
          >
            Tono
          </span>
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
