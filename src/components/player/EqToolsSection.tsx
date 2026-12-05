import { useEffect, useState } from 'react';
import { AudioWaveform, Repeat, Volume2 } from 'lucide-react';
import { localAudioEngine } from '../../lib/localAudioEngine';
import { extractWaveformPeaks } from '../../lib/waveformAnalyzer';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import { usePlayerStore } from '../../store/playerStore';

export function EqToolsSection({ open }: { open: boolean }) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const positionMs = usePlayerStore((s) => s.playback.positionMs);
  const positionUpdatedAt = usePlayerStore((s) => s.playback.positionUpdatedAt);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const seekTo = usePlayerStore((s) => s.seekTo);

  const crossfadeSec = useEqAndMacroStore((s) => s.crossfadeSec);
  const selectedSinkId = useEqAndMacroStore((s) => s.selectedSinkId);
  const abLoop = useEqAndMacroStore((s) => s.abLoop);
  const setCrossfadeSec = useEqAndMacroStore((s) => s.setCrossfadeSec);
  const setSelectedSinkId = useEqAndMacroStore((s) => s.setSelectedSinkId);
  const setAbLoop = useEqAndMacroStore((s) => s.setAbLoop);

  const [peaks, setPeaks] = useState<number[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const sinkSupported = typeof window !== 'undefined' && localAudioEngine.isSinkIdSupported();

  useEffect(() => {
    if (!open) return;
    if (sinkSupported) void localAudioEngine.listOutputDevices().then(setOutputDevices).catch(() => {});
    if (currentTrack?.localUrl) {
      void extractWaveformPeaks(currentTrack.id, currentTrack.localUrl)
        .then(setPeaks)
        .catch(() => setPeaks([]));
    } else {
      setPeaks([]);
    }
  }, [open, currentTrack?.id, currentTrack?.localUrl, sinkSupported]);

  const currentPosMs = () => Math.round(positionMs + (isPlaying ? Date.now() - positionUpdatedAt : 0));

  return (
    <>
      {peaks.length > 0 && (
        <div className="mb-3 space-y-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/60 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
            <AudioWaveform className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Dalga Formu</span>
          </div>
          <div className="flex h-10 items-end gap-px">
            {peaks.map((pk, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (currentTrack?.durationMs) void seekTo((idx / peaks.length) * currentTrack.durationMs);
                }}
                style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                className="flex-1 rounded-xs bg-[var(--color-accent)]/70 hover:bg-[var(--color-accent)]"
                aria-label={`Dalga ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/50 p-2.5 text-xs">
          <div className="flex justify-between">
            <span>Crossfade</span>
            <span className="font-mono text-[var(--color-accent)]">{crossfadeSec} sn</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={crossfadeSec}
            onChange={(e) => setCrossfadeSec(Number(e.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </div>
        <div className="flex items-center justify-between gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/50 p-2.5 text-xs">
          <span className="flex items-center gap-1 text-[var(--color-muted)]">
            <Repeat className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>A–B</span>
          </span>
          <div className="flex gap-1">
            <button type="button" onClick={() => setAbLoop({ startMs: currentPosMs() })} className="rounded border border-[var(--color-border)] px-2 py-0.5 text-[10px]">A</button>
            <button type="button" onClick={() => setAbLoop({ endMs: currentPosMs(), enabled: true })} className="rounded border border-[var(--color-border)] px-2 py-0.5 text-[10px]">B</button>
            <button
              type="button"
              onClick={() => setAbLoop({ enabled: !abLoop.enabled })}
              className={`rounded border px-2 py-0.5 text-[10px] ${
                abLoop.enabled ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : 'border-[var(--color-border)]'
              }`}
            >
              {abLoop.enabled ? 'Aktif' : 'Kapalı'}
            </button>
          </div>
        </div>
      </div>

      {sinkSupported && outputDevices.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/50 p-2.5 text-xs">
          <span className="flex items-center gap-1.5 text-[var(--color-muted)]">
            <Volume2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>Yerel Çıkış</span>
          </span>
          <select
            value={selectedSinkId}
            onChange={(e) => {
              setSelectedSinkId(e.target.value);
              void localAudioEngine.setOutputDevice(e.target.value);
            }}
            className="max-w-[220px] rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-[11px]"
          >
            <option value="">Sistem Varsayılanı</option>
            {outputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || d.deviceId.slice(0, 6)}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
