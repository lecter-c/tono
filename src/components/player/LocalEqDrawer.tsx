import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Save, SlidersVertical, X } from 'lucide-react';
import { BUILT_IN_EQ_PRESETS } from '../../lib/eqPresets';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import { usePlayerStore } from '../../store/playerStore';
import { EqSlidersSection } from './EqSlidersSection';
import { EqToolsSection } from './EqToolsSection';

export function LocalEqDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const mode = usePlayerStore((s) => s.mode);
  const eqEnabled = useEqAndMacroStore((s) => s.eqEnabled);
  const activeEqPresetId = useEqAndMacroStore((s) => s.activeEqPresetId);
  const customEqPresets = useEqAndMacroStore((s) => s.customEqPresets);
  const setEqEnabled = useEqAndMacroStore((s) => s.setEqEnabled);
  const applyEqPreset = useEqAndMacroStore((s) => s.applyEqPreset);
  const saveCustomEqPreset = useEqAndMacroStore((s) => s.saveCustomEqPreset);

  const [presetName, setPresetName] = useState('');

  const handleSavePreset = () => {
    saveCustomEqPreset(presetName);
    setPresetName('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
        <Dialog.Content aria-modal="true" className="deck-panel fixed top-1/2 left-1/2 z-50 max-h-[86vh] w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 shadow-2xl outline-none">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
            <div className="flex items-center gap-2">
              <SlidersVertical className="h-4 w-4 text-[var(--color-accent)]" />
              <Dialog.Title className="text-sm font-semibold text-[var(--color-text)]">
                Yerel Ses Konsolu & 10 Bant EQ
              </Dialog.Title>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={eqEnabled}
                onClick={() => setEqEnabled(!eqEnabled)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  eqEnabled
                    ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] text-[var(--color-muted)]'
                }`}
              >
                {eqEnabled ? 'EQ Açık' : 'Bypass'}
              </button>
              <Dialog.Close asChild>
                <button type="button" aria-label="EQ kapat" className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-text)]">
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <Dialog.Description className="sr-only">
            Yerel dosyalar için 10 bant ekolayzır ve ses araçları
          </Dialog.Description>

          {mode !== 'local' && (
            <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              Yalnızca yerel ses dosyalarında kullanılabilir · Spotify sesine uygulanmaz.
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {[...BUILT_IN_EQ_PRESETS, ...customEqPresets].map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={activeEqPresetId === p.id}
                onClick={() => applyEqPreset(p.id)}
                className={`rounded-md border px-2.5 py-1 text-xs ${
                  activeEqPresetId === p.id
                    ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                    : 'border-[var(--color-border)] text-[var(--color-muted)]'
                }`}
              >
                {p.name}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-1">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSavePreset();
                  }
                }}
                aria-label="Özel EQ adı"
                placeholder="Özel EQ adı..."
                className="w-28 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-[11px] outline-none focus:border-[var(--color-accent)]"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="rounded border border-[var(--color-border)] p-1 text-[var(--color-accent)]"
                title="Kaydet"
              >
                <Save className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <EqSlidersSection />
          <EqToolsSection open={open} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
