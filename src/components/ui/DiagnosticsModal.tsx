import * as Dialog from '@radix-ui/react-dialog';
import { Activity, Download, X } from 'lucide-react';
import { isWebMidiSupported } from '../../lib/midiBridge';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { MidiLearnSection } from './MidiLearnSection';
import '../../styles/comic-modals.css';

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

  const statusTone =
    connectionStatus === 'playing' || connectionStatus === 'ready' || connectionStatus === 'paused'
      ? 'ok'
      : connectionStatus === 'disconnected'
        ? 'bad'
        : connectionStatus === 'idle'
          ? 'idle'
          : 'warn';

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="tm-overlay fixed inset-0 z-50" />
        <Dialog.Content aria-modal="true" className="tm-modal tm-diag fixed z-50 outline-none">
          <div className="tm-modal__head">
            <Dialog.Title className="tm-title">
              <span className="tm-title__band" aria-hidden="true" />
              <span className="tm-title__text">Tanılama & MIDI</span>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Tanılamayı kapat" className="tm-close">
                <X strokeWidth={3} />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            Sistem ses kaynağı, analiz modu ve MIDI öğren
          </Dialog.Description>
          <div className="tm-modal__body">
            <div className="tm-report">
              <div className="tm-report__tab">
                <Activity className="h-3.5 w-3.5" />
                <span>DOSYA: SİSTEM DURUMU</span>
              </div>
              <div className="tm-report__row">
                <span className="tm-report__key">Ses Kaynağı</span>
                <span className="tm-report__val">
                  <span className="tm-badge" data-tone="info" aria-hidden="true" />
                  <span className="uppercase">{mode}</span>
                </span>
              </div>
              <div className="tm-report__row">
                <span className="tm-report__key">Analiz Modu</span>
                <span className="tm-report__val">
                  <span className="tm-badge" data-tone={mode === 'local' ? 'ok' : 'warn'} aria-hidden="true" />
                  <span>{mode === 'local' ? 'Gerçek FFT' : 'Simülasyon'}</span>
                </span>
              </div>
              <div className="tm-report__row">
                <span className="tm-report__key">Bağlantı</span>
                <span className="tm-report__val">
                  <span className="tm-badge" data-tone={statusTone} aria-hidden="true" />
                  <span>{connectionStatus}</span>
                </span>
              </div>
            </div>

            <MidiLearnSection active={open} />

            <button type="button" onClick={exportReport} className="tm-btn tm-btn--primary tm-btn--wide">
              <Download className="h-3.5 w-3.5" />
              <span>Arındırılmış Tanı Raporu İndir</span>
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
