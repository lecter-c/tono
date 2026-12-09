import * as Dialog from '@radix-ui/react-dialog';
import { Activity, Download, X } from 'lucide-react';
import { isWebMidiSupported } from '../../lib/midiBridge';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { MidiLearnSection } from './MidiLearnSection';

export function DiagnosticsModal({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const mode = usePlayerStore((s) => s.mode);
  const connectionStatus = usePlayerStore((s) => s.connectionStatus);
  const sdkReady = usePlayerStore((s) => s.sdkReady);
  const deviceId = usePlayerStore((s) => s.deviceId);
  const devices = usePlayerStore((s) => s.devices);

  const exportReport = () => {
    const report = {
      timestamp: new Date().toISOString(),
      audioSource: mode,
      analysisMode: mode === 'local' ? 'real-fft-analyser' : 'deterministic-rhythm-simulation',
      connectionStatus,
      sdkReady,
      activeDevicePresent: Boolean(deviceId),
      availableDevicesCount: devices.length,
      viewport: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
      renderQuality: useUiPreferencesStore.getState().renderQuality,
      playlistLayout: useUiPreferencesStore.getState().playlistBarMode,
      canvases: Array.from(document.querySelectorAll('canvas')).map((canvas) => ({
        cssWidth: Math.round(canvas.getBoundingClientRect().width),
        cssHeight: Math.round(canvas.getBoundingClientRect().height),
        bufferWidth: canvas.width, bufferHeight: canvas.height,
      })),
      midiSupported: isWebMidiSupported(),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'muzik-tanilama-raporu.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
        <Dialog.Content aria-modal="true" className="deck-panel fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 shadow-2xl outline-none">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--color-accent)]" />
              <Dialog.Title className="text-sm font-semibold">Tanılama & MIDI</Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Tanılamayı kapat" className="rounded p-1 text-[var(--color-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Sistem ses kaynağı, analiz modu ve MIDI öğren
          </Dialog.Description>
          <div className="mb-4 space-y-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Ses Kaynağı</span>
              <span className="font-mono text-[var(--color-accent)] uppercase">{mode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Analiz Modu</span>
              <span className="font-mono">{mode === 'local' ? 'Gerçek FFT' : 'Simülasyon'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--color-muted)]">Bağlantı</span>
              <span className="font-mono">{connectionStatus}</span>
            </div>
          </div>

          <MidiLearnSection active={open} />

          <button
            type="button"
            onClick={exportReport}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2 text-xs font-medium hover:border-[var(--color-accent)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Arındırılmış Tanı Raporu İndir</span>
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
