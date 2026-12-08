import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { Box, LayoutGrid, Palette, Redo2, RotateCcw, Search, Sparkles, SwatchBook, Undo2, X } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { SimpleStudioPanel } from './SimpleStudioPanel';
import { ColorFontTab } from './ColorFontTab';
import { Deck3DTab } from './Deck3DTab';
import { LayoutCodeTab } from './LayoutCodeTab';
import { ThemesTab } from './ThemesTab';
import { VisualTab } from './VisualTab';

interface CustomizationStudioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TAB_ITEMS = [
  { value: 'themes', label: 'Temalar', Icon: SwatchBook },
  { value: '3d', label: '3D Tuşlar', Icon: Box },
  { value: 'visual', label: 'Görünüm', Icon: Sparkles },
  { value: 'colorFont', label: 'Renk & Font', Icon: Palette },
  { value: 'layoutCode', label: 'Düzen', Icon: LayoutGrid },
] as const;

export function CustomizationStudio({ open, onOpenChange }: CustomizationStudioProps) {
  const resetTheme = useThemeStore((s) => s.resetTheme);
  const undoTheme = useThemeStore((s) => s.undoTheme);
  const redoTheme = useThemeStore((s) => s.redoTheme);
  const canUndo = useThemeStore((s) => s.pastThemes.length > 0);
  const canRedo = useThemeStore((s) => s.futureThemes.length > 0);
  const workspaceDensity = useUiPreferencesStore((s) => s.workspaceDensity);
  const setWorkspaceDensity = useUiPreferencesStore((s) => s.setWorkspaceDensity);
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
                  Tema, 3B oynatıcı ve yerleşim ayarları
                </Dialog.Description>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={undoTheme}
                  disabled={!canUndo}
                  aria-label="Görünüm değişikliğini geri al"
                  title="Geri al"
                  className="rounded-lg p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)] disabled:opacity-35"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={redoTheme}
                  disabled={!canRedo}
                  aria-label="Görünüm değişikliğini yinele"
                  title="Yinele"
                  className="rounded-lg p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)] disabled:opacity-35"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
                <Dialog.Close asChild>
                  <button type="button" aria-label="Stüdyoyu kapat" className="rounded-lg p-1.5 text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]">
                    <X className="h-4 w-4" />
                  </button>
                </Dialog.Close>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)]/70 bg-[var(--color-bg)]/50 px-2.5 py-1.5 text-[11px]">
              <span className="text-[var(--color-muted)]">Mod</span>
              <div className="flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
                {(['simple', 'advanced'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStudioMode(m)}
                    aria-pressed={studioMode === m}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      studioMode === m
                        ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                        : 'text-[var(--color-muted)]'
                    }`}
                  >
                    {m === 'simple' ? 'Basit' : 'Gelişmiş'}
                  </button>
                ))}
              </div>
            </div>

            {!simple && (
            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)]/70 bg-[var(--color-bg)]/50 px-2.5 py-1.5 text-[11px]">
              <span className="text-[var(--color-muted)]">Çalışma Alanı</span>
              <div className="flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setWorkspaceDensity('balanced')}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    workspaceDensity === 'balanced'
                      ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)]'
                  }`}
                >
                  Dengeli
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceDensity('wide')}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    workspaceDensity === 'wide'
                      ? 'bg-[var(--color-surface-elevated)] font-medium text-[var(--color-accent)]'
                      : 'text-[var(--color-muted)]'
                  }`}
                >
                  Geniş
                </button>
              </div>
            </div>
            )}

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
          <Tabs.Root defaultValue="3d" className="flex min-h-0 flex-1 flex-col">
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
              <Tabs.Content value="themes" className="outline-none"><ThemesTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="3d" className="outline-none"><Deck3DTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="visual" className="outline-none"><VisualTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="colorFont" className="outline-none"><ColorFontTab searchQuery={searchQuery} /></Tabs.Content>
              <Tabs.Content value="layoutCode" className="outline-none"><LayoutCodeTab searchQuery={searchQuery} /></Tabs.Content>
            </div>
          </Tabs.Root>
          )}

          <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-bg)]/80 px-4 py-2.5">
            <span className="text-[11px] text-[var(--color-muted)]">
              Kısayol: <kbd className="rounded border border-[var(--color-border)] px-1 font-mono text-[10px]">C</kbd>
            </span>
            <button type="button" onClick={resetTheme} className="flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs text-[var(--color-muted)] transition-colors hover:border-rose-500/60 hover:text-rose-400">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Varsayılana Sıfırla</span>
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
