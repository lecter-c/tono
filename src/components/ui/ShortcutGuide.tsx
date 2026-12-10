import { ChevronUp, ChevronDown, X } from 'lucide-react';
import { PLAYBACK_SHORTCUT_COUNT, SHORTCUTS } from '../../lib/shortcuts';
import { useThemeStore } from '../../store/themeStore';
import { InkRule } from '../comic';
import '../../styles/comic-shell.css';
import '../../styles/comic-keys.css';

interface ShortcutGuideProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  hiddenByOverlay?: boolean;
}

const PLAYBACK_SHORTCUTS = SHORTCUTS.slice(0, PLAYBACK_SHORTCUT_COUNT);
const PANEL_SHORTCUTS = SHORTCUTS.slice(PLAYBACK_SHORTCUT_COUNT);

function ShortcutList({ title, items }: { title: string; items: typeof SHORTCUTS }) {
  return (
    <div>
      <div className="comic-kicker comic-keys__col-title">{title}</div>
      {items.map((item) => (
        <div key={item.keys} className="comic-keys__row">
          <span>{item.label}</span>
          <kbd className="comic-keycap">{item.keys}</kbd>
        </div>
      ))}
    </div>
  );
}

export function ShortcutGuide({ expanded, onToggleExpanded, hiddenByOverlay = false }: ShortcutGuideProps) {
  const showShortcutGuide = useThemeStore((s) => s.theme.layout.showShortcutGuide);
  if (!showShortcutGuide || hiddenByOverlay) return null;

  return (
    <aside
      aria-label="Klavye Kısayolları Rehberi"
      className="comic-keys-drawer fixed right-3 z-30 hidden max-w-[92vw] flex-col items-end gap-3 md:flex"
    >
      {expanded && (
        <div className="comic-keys">
          <div className="comic-keys__head">
            <span className="comic-keys__title">Klavye Kısayolları</span>
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-label="Kısayol rehberini daralt"
              className="comic-caption__btn comic-caption__close"
            >
              <X className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          </div>
          <InkRule variant="double" seed="keys-head" />

          <div className="comic-keys__grid">
            <ShortcutList title="Oynatma & Ses" items={PLAYBACK_SHORTCUTS} />
            <ShortcutList title="Görünüm & Paneller" items={PANEL_SHORTCUTS} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleExpanded}
        title="Tüm kısayolları göster / gizle (?)"
        className="comic-keys-toggle"
      >
        <span>Kısayollar</span>
        <span className="comic-keycap">?</span>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" strokeWidth={3} /> : <ChevronUp className="h-3.5 w-3.5" strokeWidth={3} />}
      </button>
    </aside>
  );
}
