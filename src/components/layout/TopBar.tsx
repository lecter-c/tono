import { SlidersHorizontal, Radio, Sparkles } from 'lucide-react';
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
  const activePresetId = useThemeStore((s) => s.activePresetId);
  const customPresets = useThemeStore((s) => s.customPresets);
  const applyPreset = useThemeStore((s) => s.applyPreset);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets];
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  return (
    <header
      className={`deck-panel flex h-12 shrink-0 items-center justify-between px-4 ${
        animatedBorder ? 'deck-panel-animated' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className="deck-glow-text text-sm tracking-[0.22em] text-[var(--color-accent)]"
          style={{ fontWeight: 'var(--font-weight-heading)' as unknown as number }}
        >
          DECK
        </span>
        <span className="h-3.5 w-px bg-[var(--color-border)]" />
        <button
          type="button"
          onClick={onOpenConnect}
          className={`flex items-center gap-2 rounded-md border bg-[var(--color-surface-elevated)] px-2.5 py-1 text-xs text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)] ${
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
          <span>
            {needsReconnect
              ? 'Oturum Süresi Doldu · Tekrar Bağlan'
              : mode === 'spotify'
                ? sdkReady
                  ? 'Spotify Canlı'
                  : 'Spotify Bağlanıyor...'
                : 'Demo Modu · Spotify Bağla'}
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden items-center gap-1.5 sm:flex">
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-muted)]" />
          <select
            aria-label="Hızlı Tema Seçimi"
            value={activePresetId ?? ''}
            onChange={(e) => {
              if (e.target.value) applyPreset(e.target.value);
            }}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2 py-1 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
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
          className="deck-glow-border flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--color-text)] transition-transform active:scale-95"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          <span>Özelleştir</span>
          <kbd className="ml-1 rounded bg-[var(--color-bg)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
            C
          </kbd>
        </button>
      </div>
    </header>
  );
}
