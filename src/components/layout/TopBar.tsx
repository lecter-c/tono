import { Heart, Radio, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

interface TopBarProps {
  onOpenStudio: () => void;
  onOpenConnect: () => void;
}

export function TopBar({ onOpenStudio, onOpenConnect }: TopBarProps) {
  const mode = usePlayerStore((s) => s.mode);
  const sdkReady = usePlayerStore((s) => s.sdkReady);
  const needsReconnect = usePlayerStore((s) => s.needsReconnect);
  const activeView = usePlayerStore((s) => s.activeView);
  const likedTotal = usePlayerStore((s) => s.likedTotal);
  const setActiveView = usePlayerStore((s) => s.setActiveView);

  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const applyPreset = useThemeStore((s) => s.applyPreset);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];

  return (
    <header
      className={`deck-panel mx-auto flex h-12 w-full max-w-5xl shrink-0 items-center justify-between gap-3 px-4 ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <svg
            viewBox="0 0 32 32"
            className="h-6 w-6 shrink-0"
            aria-hidden="true"
          >
            <rect
              x="1"
              y="1"
              width="30"
              height="30"
              rx="8"
              fill="var(--color-surface-elevated)"
              stroke="var(--color-border)"
              strokeWidth="1.2"
            />
            <path
              d="M7.5 23 L7.5 9.5 L11.5 9.5 L16 16.2 L20.5 9.5 L24.5 9.5 L24.5 23 L21.2 23 L21.2 14.5 L16 21.6 L10.8 14.5 L10.8 23 Z"
              fill="var(--color-text)"
            />
            <polygon points="14.2,9.5 17.8,9.5 16,12.2" fill="var(--color-accent)" />
          </svg>
          <span
            className="deck-glow-text text-sm tracking-[0.14em] text-[var(--color-text)]"
            style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
          >
            Müzik
          </span>
        </div>
        <span className="h-3.5 w-px bg-[var(--color-border)]" />
        <button
          type="button"
          onClick={onOpenConnect}
          className={`uiverse-btn flex items-center gap-2 rounded-full border bg-[var(--color-surface-elevated)] px-2.5 py-1 text-xs text-[var(--color-text)] ${
            needsReconnect ? 'border-rose-500/70 text-rose-300' : 'border-[var(--color-border)]'
          }`}
        >
          <Radio
            className="h-3.5 w-3.5"
            style={{
              color: needsReconnect
                ? '#fb7185'
                : mode === 'spotify' && sdkReady
                  ? '#22c55e'
                  : 'var(--color-accent)',
            }}
          />
          <span className="hidden md:inline">
            {needsReconnect
              ? 'Oturum Süresi Doldu · Tekrar Bağlan'
              : mode === 'spotify'
                ? sdkReady
                  ? 'Spotify Canlı'
                  : 'Spotify Bağlanıyor...'
                : 'Demo · Bağla'}
          </span>
        </button>
      </div>

      {/* Spatial Center Navigation Pills: Arama & Beğendiklerim */}
      <nav className="flex items-center gap-1.5" aria-label="Üst Gezinme">
        <button
          type="button"
          onClick={() => setActiveView('search')}
          className={`uiverse-btn flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
            activeView === 'search'
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)]'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Arama</span>
          <kbd className="hidden text-[10px] text-[var(--color-muted)] sm:inline">/</kbd>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('liked')}
          className={`uiverse-btn flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
            activeView === 'liked'
              ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-bg)]/60 text-[var(--color-text)]'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          <span>Beğendiklerim</span>
          <span className="tabular-nums text-[10px] text-[var(--color-muted)]">{likedTotal}</span>
        </button>
      </nav>

      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-1.5 lg:flex">
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-muted)]" />
          <select
            aria-label="Hızlı Tema Seçimi"
            value={activePresetId ?? ''}
            onChange={(e) => {
              if (e.target.value) applyPreset(e.target.value);
            }}
            className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
          >
            {!activePresetId && <option value="">Özel Ayar</option>}
            {allPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenStudio}
          className="uiverse-btn deck-glow-border flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--color-text)]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          <span className="hidden sm:inline">Özelleştir</span>
          <kbd className="rounded bg-[var(--color-bg)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
            C
          </kbd>
        </button>
      </div>
    </header>
  );
}
