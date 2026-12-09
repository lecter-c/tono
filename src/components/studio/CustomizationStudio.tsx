import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { Disc3, LayoutGrid, Palette, Redo2, RotateCcw, Search, Sparkles, Undo2, Wrench, X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore, type StudioMode } from '../../store/uiPreferencesStore';
import { Button, IconButton, Segmented } from '../ui/kit';
import { AdvancedTab } from './AdvancedTab';
import { DesignTab } from './DesignTab';
import { LayoutTab } from './LayoutTab';
import { PlayerTab } from './PlayerTab';
import { SimpleStudioPanel } from './SimpleStudioPanel';
import { VisualTab } from './VisualTab';

interface CustomizationStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TAB_ITEMS = [
  { value: 'design', label: 'Tasarım', Icon: Palette },
  { value: 'layout', label: 'Düzen', Icon: LayoutGrid },
  { value: 'visual', label: 'Görsel', Icon: Sparkles },
  { value: 'player', label: 'Oynatıcı', Icon: Disc3 },
  { value: 'advanced', label: 'Gelişmiş', Icon: Wrench },
] as const;

const MODE_OPTIONS: Array<{ value: StudioMode; label: string }> = [
  { value: 'simple', label: 'Basit' },
  { value: 'advanced', label: 'Gelişmiş' },
];

export function CustomizationStudio({ open, onOpenChange }: CustomizationStudioProps) {
  const resetTheme = useThemeStore((s) => s.resetTheme);
  const undoTheme = useThemeStore((s) => s.undoTheme);
  const redoTheme = useThemeStore((s) => s.redoTheme);
  const canUndo = useThemeStore((s) => s.pastThemes.length > 0);
  const canRedo = useThemeStore((s) => s.futureThemes.length > 0);
  const studioMode = useUiPreferencesStore((s) => s.studioMode);
  const setStudioMode = useUiPreferencesStore((s) => s.setStudioMode);
  const simple = studioMode === 'simple';
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed top-0 right-0 bottom-0 z-40 flex w-[430px] max-w-[95vw] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-2xl backdrop-blur-xl outline-none"
        >
          <div className="space-y-2.5 border-b border-[var(--color-border)] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Dialog.Title className="text-sm font-semibold text-[var(--color-text)]">
                  Özelleştirme
                </Dialog.Title>
                <Dialog.Description className="text-[11px] text-[var(--color-muted)]">
                  Tasarım, düzen ve oynatıcı ayarları
                </Dialog.Description>
              </div>
              <div className="flex items-center gap-1">
                <IconButton size="sm" label="Görünüm değişikliğini geri al" title="Geri al" onClick={undoTheme} disabled={!canUndo}>
                  <Undo2 className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton size="sm" label="Görünüm değişikliğini yinele" title="Yinele" onClick={redoTheme} disabled={!canRedo}>
                  <Redo2 className="h-3.5 w-3.5" />
                </IconButton>
                <Dialog.Close asChild>
                  <IconButton size="sm" label="Stüdyoyu kapat">
                    <X className="h-4 w-4" />
                  </IconButton>
                </Dialog.Close>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)]/70 bg-[var(--color-bg)]/50 px-2.5 py-1.5 text-[11px]">
              <span className="text-[var(--color-muted)]">Mod</span>
              <Segmented ariaLabel="Stüdyo modu" value={studioMode} options={MODE_OPTIONS} onChange={setStudioMode} />
            </div>

            {!simple && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ayar ara (örn: rocker, blur, font, ışık, kısayol)..."
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] py-1.5 pr-7 pl-8 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} aria-label="Aramayı temizle" className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]">
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            )}
          </div>

          {simple ? (
          <SimpleStudioPanel onShowAdvanced={() => setStudioMode('advanced')} />
          ) : (
          <Tabs.Root defaultValue="design" className="flex min-h-0 flex-1 flex-col">
            <Tabs.List className="grid grid-cols-5 gap-1 border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 p-1.5 text-[10px]">
              {TAB_ITEMS.map(({ value, label, Icon }) => (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  className="flex flex-col items-center gap-1 rounded-lg py-1.5 text-[var(--color-muted)] transition-colors data-[state=active]:bg-[var(--color-surface-elevated)] data-[state=active]:text-[var(--color-accent)]"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </Tabs.Trigger>
              ))}
            </Tabs.List>

            <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
              <Tabs.Content value="design" className="outline-none"><DesignTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="layout" className="outline-none"><LayoutTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="visual" className="outline-none"><VisualTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="player" className="outline-none"><PlayerTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="advanced" className="outline-none"><AdvancedTab searchQuery={searchQuery} /></Tabs.Content>
            </div>
          </Tabs.Root>
          )}

          <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-bg)]/80 px-4 py-2.5">
            <span className="text-[11px] text-[var(--color-muted)]">
              Kısayol: <kbd className="rounded border border-[var(--color-border)] px-1 font-mono text-[10px]">C</kbd>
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
