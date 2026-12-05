import { Keyboard, ChevronUp, ChevronDown } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';

interface ShortcutGuideProps {
  expanded: boolean;
  onToggleExpanded: () => void;
}

const PLAYBACK_SHORTCUTS = [
  { keys: 'Space', label: 'Oynat / Duraklat' },
  { keys: '← / →', label: 'Önceki / Sonraki' },
  { keys: 'Shift + ←/→', label: '10 sn Sar' },
  { keys: '↑ / ↓', label: 'Ses ±%5' },
  { keys: 'M', label: 'Sessiz' },
  { keys: 'S', label: 'Karıştır' },
  { keys: 'R', label: 'Tekrarla' },
  { keys: 'L', label: 'Beğen' },
];

const PANEL_SHORTCUTS = [
  { keys: 'C', label: 'Özelleştirme Stüdyosu' },
  { keys: 'Z', label: 'Zen Sahne Modu' },
  { keys: 'Q', label: 'Çalma Sırası' },
  { keys: 'V', label: 'Görselleştirici Değiştir' },
  { keys: '/', label: 'Aramaya Odaklan' },
  { keys: 'Ctrl + K', label: 'Komut Paleti' },
  { keys: '?', label: 'Bu Rehberi Aç / Kapat' },
  { keys: 'Esc', label: 'Zen / Panel Kapat' },
];

const QUICK_ITEMS = [
  { keys: 'Space', label: 'Oynat' },
  { keys: '← →', label: 'Parça' },
  { keys: '↑ ↓', label: 'Ses' },
  { keys: 'C', label: 'Stüdyo' },
  { keys: 'Z', label: 'Zen' },
  { keys: 'Q', label: 'Sıra' },
  { keys: 'Ctrl+K', label: 'Komut' },
];

export function ShortcutGuide({ expanded, onToggleExpanded }: ShortcutGuideProps) {
  const showShortcutGuide = useThemeStore((s) => s.theme.layout.showShortcutGuide);
  if (!showShortcutGuide) return null;

  return (
    <aside
      aria-label="Klavye Kısayolları Rehberi"
      className="fixed bottom-3 left-3 z-30 hidden max-w-[92vw] flex-col items-start gap-2 md:flex"
    >
      {expanded && (
        <div className="deck-panel w-[460px] max-w-[90vw] p-3.5 shadow-2xl">
          <div className="mb-2.5 flex items-center justify-between border-b border-[var(--color-border)] pb-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
              <Keyboard className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Tüm Klavye Kısayolları</span>
            </div>
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label="Kısayol rehberini daralt"
              className="rounded p-1 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-[11px]">
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                Oynatma & Ses
              </div>
              {PLAYBACK_SHORTCUTS.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-muted)]">{item.label}</span>
                  <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-text)]">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-muted)]">
                Görünüm & Paneller
              </div>
              {PANEL_SHORTCUTS.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-muted)]">{item.label}</span>
                  <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--color-text)]">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleExpanded}
        title="Tüm kısayolları göster / gizle (?)"
        className="deck-panel flex items-center gap-2.5 px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
      >
        <Keyboard className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
        <div className="flex items-center gap-2">
          {QUICK_ITEMS.map((item) => (
            <span key={item.keys} className="flex items-center gap-1">
              <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-bg)]/80 px-1 py-0.5 font-mono text-[9px] text-[var(--color-text)]">
                {item.keys}
              </kbd>
              <span className="hidden lg:inline">{item.label}</span>
            </span>
          ))}
        </div>
        <span className="flex items-center gap-0.5 border-l border-[var(--color-border)] pl-2 font-mono text-[10px] text-[var(--color-accent)]">
          <span>?</span>
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </span>
      </button>
    </aside>
  );
}
