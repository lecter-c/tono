import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Save, X } from 'lucide-react';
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
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content aria-modal="true" className="deck-panel cp-eq fixed top-1/2 left-1/2 z-50 max-h-[86vh] w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 shadow-2xl outline-none">
          <div className="cp-eq__head">
            <div className="min-w-0">
              <span className="cp-eq__big" aria-hidden="true">EQ</span>
              <Dialog.Title className="cp-eq__sub">Yerel Ses Konsolu & 10 Bant EQ</Dialog.Title>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={eqEnabled}
                onClick={() => setEqEnabled(!eqEnabled)}
                className="cp-btn"
              >
                {eqEnabled ? 'EQ Açık' : 'Bypass'}
              </button>
              <Dialog.Close asChild>
                <button type="button" aria-label="EQ kapat" className="cp-btn cp-btn--icon">
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          <Dialog.Description className="sr-only">
            Yerel dosyalar için 10 bant ekolayzır ve ses araçları
          </Dialog.Description>

          {mode !== 'local' && (
            <div className="cp-note">
              Yalnızca yerel ses dosyalarında kullanılabilir · Spotify sesine uygulanmaz.
            </div>
          )}

          <div className="cp-presets">
            {[...BUILT_IN_EQ_PRESETS, ...customEqPresets].map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={activeEqPresetId === p.id}
                onClick={() => applyEqPreset(p.id)}
                className="cp-btn"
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
                className="cp-input"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="cp-btn cp-btn--icon"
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
