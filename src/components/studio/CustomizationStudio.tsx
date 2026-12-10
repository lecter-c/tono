import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { LayoutGrid, Palette, Redo2, RotateCcw, Search, Sparkles, Undo2, Wrench, X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type StudioMode } from '../../store/uiPreferencesStore';
import { Button, IconButton, Segmented } from '../ui/kit';
import { AdvancedTab } from './AdvancedTab';
import { DesignTab } from './DesignTab';
import { LayoutTab } from './LayoutTab';
import { SimpleStudioPanel } from './SimpleStudioPanel';
import { VisualTab } from './VisualTab';
import '../../styles/comic-modals.css';

interface CustomizationStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TAB_ITEMS = [
  { value: 'design', label: 'Tasarım', Icon: Palette },
  { value: 'layout', label: 'Düzen', Icon: LayoutGrid },
  { value: 'visual', label: 'Görsel', Icon: Sparkles },
  { value: 'advanced', label: 'Gelişmiş', Icon: Wrench },
] as const;

const MODE_OPTIONS: Array<{ value: StudioMode; label: string }> = [
  { value: 'simple', label: 'Basit' },
  { value: 'advanced', label: 'Gelişmiş' },
];

const COMPACT_QUERY = '(max-width: 600px)';

/** Dar ekranda mod ve arama satırı sabit başlıktan kaydırılan gövdeye taşınır. */
function useCompactStudio(): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(COMPACT_QUERY).matches
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(COMPACT_QUERY);
    const onChange = () => setCompact(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return compact;
}

export function CustomizationStudio({ open, onOpenChange }: CustomizationStudioProps) {
  const resetTheme = useThemeStore((s) => s.resetTheme);
  const undoTheme = useThemeStore((s) => s.undoTheme);
  const redoTheme = useThemeStore((s) => s.redoTheme);
  const canUndo = useThemeStore((s) => s.pastThemes.length > 0);
  const canRedo = useThemeStore((s) => s.futureThemes.length > 0);
  const studioMode = useUiPreferencesStore((s) => s.studioMode);
  const setStudioMode = useUiPreferencesStore((s) => s.setStudioMode);
  const simple = studioMode === 'simple';
  const compact = useCompactStudio();
  const [searchQuery, setSearchQuery] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const resetBodyScroll = () => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };

  const controls = (
    <>
      <div className="tm-mode">
        <span className="tm-mode__label">Mod</span>
        <Segmented ariaLabel="Stüdyo modu" value={studioMode} options={MODE_OPTIONS} onChange={setStudioMode} className="tm-mode__seg" />
      </div>

      {!simple && (
      <div className="tm-search">
        <Search className="tm-search__icon" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Ayar ara (örn: rocker, font, renk, kısayol)..."
          className="tm-search__input"
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery('')} aria-label="Aramayı temizle" className="tm-search__clear">
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      )}
    </>
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="tm-studio fixed top-0 right-0 bottom-0 z-40 flex w-[460px] max-w-[100vw] flex-col outline-none"
        >
          <div className="tm-head">
            <div className="tm-head__row">
              <div className="tm-head__text">
                <Dialog.Title className="tm-title">
                  <span className="tm-title__band" aria-hidden="true" />
                  <span className="tm-title__text">Özelleştirme</span>
                </Dialog.Title>
                <Dialog.Description className="tm-sub">
                  Tasarım, düzen ve oynatıcı ayarları
                </Dialog.Description>
              </div>
              <div className="tm-head__tools">
                <IconButton size="sm" label="Görünüm değişikliğini geri al" title="Geri al" onClick={undoTheme} disabled={!canUndo}>
                  <Undo2 className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton size="sm" label="Görünüm değişikliğini yinele" title="Yinele" onClick={redoTheme} disabled={!canRedo}>
                  <Redo2 className="h-3.5 w-3.5" />
                </IconButton>
                <Dialog.Close asChild>
                  <button type="button" className="tm-close" aria-label="Stüdyoyu kapat" title="Stüdyoyu kapat">
                    <X strokeWidth={3} />
                  </button>
                </Dialog.Close>
              </div>
            </div>

            {!compact && controls}
          </div>

          {simple ? (
          <SimpleStudioPanel onShowAdvanced={() => setStudioMode('advanced')} header={compact ? <div className="tm-controls">{controls}</div> : undefined} />
          ) : (
          <Tabs.Root defaultValue="design" onValueChange={resetBodyScroll} className="flex min-h-0 flex-1 flex-col">
            <Tabs.List className="tm-tabs">
              {TAB_ITEMS.map(({ value, label, Icon }) => (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  className="tm-tab"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </Tabs.Trigger>
              ))}
            </Tabs.List>

            <div ref={bodyRef} className="tm-body min-h-0 flex-1 overflow-y-auto">
              {compact && <div className="tm-controls">{controls}</div>}
              <Tabs.Content value="design" className="outline-none"><DesignTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="layout" className="outline-none"><LayoutTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="visual" className="outline-none"><VisualTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="advanced" className="outline-none"><AdvancedTab searchQuery={searchQuery} /></Tabs.Content>
            </div>
          </Tabs.Root>
          )}

          <div className="tm-foot">
            <span className="tm-foot__hint">
              Kısayol: <kbd className="tm-kbd">C</kbd>
            </span>
            <Button size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => {
                if (window.confirm('Tema varsayılana sıfırlansın mı? Geri Al ile geri dönebilirsin.')) {
                  resetTheme();
                }
              }}>
              Varsayılana Sıfırla
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
