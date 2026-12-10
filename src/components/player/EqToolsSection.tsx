import { useEffect, useState } from 'react';
import { AudioWaveform, Repeat, Volume2 } from 'lucide-react';
import { localAudioEngine } from '../../lib/localAudioEngine';
import { extractWaveformPeaks } from '../../lib/waveformAnalyzer';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-studio.css';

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
        <div className="cp-box">
          <div className="cp-box__title">
            <AudioWaveform aria-hidden="true" />
            <span>Dalga Formu</span>
          </div>
          <div className="cp-wave">
            {peaks.map((pk, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (currentTrack?.durationMs) void seekTo((idx / peaks.length) * currentTrack.durationMs);
                }}
                style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                aria-label={`Dalga ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="cp-box !mb-0 space-y-1.5">
          <div className="cp-box__title justify-between">
            <span>Crossfade</span>
            <span>{crossfadeSec} sn</span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={crossfadeSec}
            onChange={(e) => setCrossfadeSec(Number(e.target.value))}
            className="cp-hslider"
            aria-label="Crossfade"
          />
        </div>
        <div className="cp-box !mb-0 flex items-center justify-between gap-1.5">
          <span className="cp-box__title">
            <Repeat aria-hidden="true" />
            <span>A–B</span>
          </span>
          <div className="flex gap-1">
            <button type="button" onClick={() => setAbLoop({ startMs: currentPosMs() })} className="cp-btn">A</button>
            <button type="button" onClick={() => setAbLoop({ endMs: currentPosMs(), enabled: true })} className="cp-btn">B</button>
            <button
              type="button"
              onClick={() => setAbLoop({ enabled: !abLoop.enabled })}
              aria-pressed={abLoop.enabled}
              className="cp-btn"
            >
              {abLoop.enabled ? 'Aktif' : 'Kapalı'}
            </button>
          </div>
        </div>
      </div>

      {sinkSupported && outputDevices.length > 0 && (
        <div className="cp-box mt-3 flex items-center justify-between gap-2">
          <span className="cp-box__title">
            <Volume2 aria-hidden="true" />
            <span>Yerel Çıkış</span>
          </span>
          <select
            value={selectedSinkId}
            onChange={(e) => {
              setSelectedSinkId(e.target.value);
              void localAudioEngine.setOutputDevice(e.target.value);
            }}
            className="cp-select"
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
