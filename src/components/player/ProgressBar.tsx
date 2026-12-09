import { useEffect, useRef, useState } from 'react';
import { extractWaveformPeaks } from '../../lib/waveformAnalyzer';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { formatDuration } from '../library/TrackList';

export function ProgressBar() {
  const fillRef = useRef<HTMLDivElement>(null);
  const currentTimeRef = useRef<HTMLSpanElement>(null);
  const rightTimeRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const scrubRatioRef = useRef<number | null>(null);

  const durationMs = usePlayerStore((s) => s.playback.durationMs);
  const currentTrackId = usePlayerStore((s) => s.playback.currentTrack?.id ?? null);
  const localUrl = usePlayerStore((s) => s.playback.currentTrack?.localUrl);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const progressStyle = useThemeStore((s) => s.theme.layout.progressStyle);
  const showRemainingTime = useUiPreferencesStore((s) => s.showRemainingTime);
  const toggleShowRemainingTime = useUiPreferencesStore((s) => s.toggleShowRemainingTime);
  const showLocalWaveform = useUiPreferencesStore((s) => s.showLocalWaveform);

  const [hoverInfo, setHoverInfo] = useState<{ ratio: number; ms: number } | null>(null);
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);

  useEffect(() => {
    if (!showLocalWaveform || !localUrl || !currentTrackId) {
      setPeaks([]);
      return;
    }
    let active = true;
    void extractWaveformPeaks(currentTrackId, localUrl)
      .then((res) => {
        if (active) setPeaks(res);
      })
      .catch(() => {
        if (active) setPeaks([]);
      });
    return () => {
      active = false;
    };
  }, [currentTrackId, localUrl, showLocalWaveform]);

  useEffect(() => {
    let rafId = 0;
    let lastTimeText = '';
    let lastRightText = '';
    let lastAriaSec = -1;

    const tick = () => {
      const { playback, mode, nextTrack } = usePlayerStore.getState();
      const elapsed = playback.isPlaying ? Date.now() - playback.positionUpdatedAt : 0;
      const pos =
        scrubRatioRef.current !== null && playback.durationMs > 0
          ? scrubRatioRef.current * playback.durationMs
          : Math.min(playback.durationMs, playback.positionMs + elapsed);
      const ratio = playback.durationMs > 0 ? pos / playback.durationMs : 0;

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
      }

      const formatted = formatDuration(pos);
      if (formatted !== lastTimeText && currentTimeRef.current) {
        lastTimeText = formatted;
        currentTimeRef.current.textContent = formatted;
      }

      const posSec = Math.floor(Math.max(0, pos) / 1000);
      if (posSec !== lastAriaSec && barRef.current) {
        lastAriaSec = posSec;
        barRef.current.setAttribute('aria-valuenow', String(posSec));
        barRef.current.setAttribute(
          'aria-valuetext',
          `${formatDuration(posSec * 1000)} / ${formatDuration(playback.durationMs)}`
        );
      }

      if (rightTimeRef.current) {
        const rightText =
          showRemainingTime && playback.durationMs > 0
            ? `-${formatDuration(Math.max(0, playback.durationMs - pos))}`
            : formatDuration(playback.durationMs);
        if (rightText !== lastRightText) {
          lastRightText = rightText;
          rightTimeRef.current.textContent = rightText;
        }
      }

      if (
        mode === 'demo' &&
        scrubRatioRef.current === null &&
        playback.isPlaying &&
        playback.durationMs > 0 &&
        pos >= playback.durationMs
      ) {
        if (playback.repeatMode === 'track') {
          void usePlayerStore.getState().seekTo(0);
        } else {
          void nextTrack();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [showRemainingTime]);

  const computeRatio = (clientX: number): number | null => {
    if (!barRef.current) return null;
    const rect = barRef.current.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const commitSeekRatio = (ratio: number) => {
    const dur = usePlayerStore.getState().playback.durationMs;
    if (dur <= 0) return;
    void seekTo(ratio * dur);
  };

  const displayPreview = scrubMs !== null
    ? { ratio: durationMs > 0 ? scrubMs / durationMs : 0, ms: scrubMs }
    : hoverInfo;

  return (
    <div className="flex w-full items-center gap-3">
      <span
        ref={currentTimeRef}
        className="tabular-nums w-10 text-right text-[11px] text-[var(--color-muted)]"
      >
        0:00
      </span>

      <div
        ref={barRef}
        role="slider"
        aria-label="Parça Konumu"
        aria-valuemin={0}
        aria-valuemax={Math.floor(durationMs / 1000)}
        tabIndex={0}
        onPointerMove={(e) => {
          if (durationMs <= 0) return;
          const r = computeRatio(e.clientX);
          if (r !== null) setHoverInfo({ ratio: r, ms: Math.round(r * durationMs) });
        }}
        onPointerLeave={() => {
          if (scrubRatioRef.current === null) setHoverInfo(null);
        }}
        onPointerDown={(e) => {
          if (durationMs <= 0) return;
          const r0 = computeRatio(e.clientX);
          if (r0 === null) return;
          scrubRatioRef.current = r0;
          setScrubMs(Math.round(r0 * durationMs));
          const onMove = (ev: PointerEvent) => {
            const r = computeRatio(ev.clientX);
            if (r !== null) {
              scrubRatioRef.current = r;
              setScrubMs(Math.round(r * durationMs));
            }
          };
          const onUp = () => {
            const finalRatio = scrubRatioRef.current;
            scrubRatioRef.current = null;
            setScrubMs(null);
            if (finalRatio !== null) commitSeekRatio(finalRatio);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        }}
        onKeyDown={(e) => {
          const pb = usePlayerStore.getState().playback;
          if (pb.durationMs <= 0) return;
          const elapsed = pb.isPlaying ? Date.now() - pb.positionUpdatedAt : 0;
          const cur = Math.min(pb.durationMs, pb.positionMs + elapsed);
          const step = e.shiftKey ? 15_000 : 5_000;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            void seekTo(Math.min(pb.durationMs, cur + step));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            void seekTo(Math.max(0, cur - step));
          } else if (e.key === 'Home') {
            e.preventDefault();
            void seekTo(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            void seekTo(pb.durationMs);
          }
        }}
        className="group relative flex h-5 flex-1 cursor-pointer items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
      >
        {displayPreview && durationMs > 0 && (
          <div
            data-testid="progress-hover-tooltip"
            style={{ left: `${Math.round(displayPreview.ratio * 100)}%` }}
            className="pointer-events-none absolute -top-6 z-20 -translate-x-1/2 rounded border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--color-text)] shadow-md"
          >
            {formatDuration(displayPreview.ms)}
          </div>
        )}

        {peaks.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 flex h-3.5 -translate-y-1/2 items-center gap-px opacity-30"
          >
            {peaks.slice(0, 48).map((pk, idx) => (
              <span
                key={idx}
                className="flex-1 rounded-xs bg-[var(--color-accent)]"
                style={{ height: `${Math.max(18, Math.round(pk * 100))}%` }}
              />
            ))}
          </div>
        )}

        <div
          className={`w-full overflow-hidden bg-[var(--color-surface-elevated)] transition-[height] duration-150 ${
            progressStyle === 'line'
              ? 'h-0.5 group-hover:h-1 rounded-none'
              : progressStyle === 'block'
                ? 'h-3 rounded-none border border-[var(--color-border)]'
                : progressStyle === 'segmented'
                  ? 'h-2 rounded-sm'
                  : 'h-1.5 group-hover:h-2 rounded-full'
          }`}
          style={
            progressStyle === 'segmented'
              ? {
                  maskImage:
                    'repeating-linear-gradient(90deg, #000 0px, #000 8px, transparent 8px, transparent 11px)',
                  WebkitMaskImage:
                    'repeating-linear-gradient(90deg, #000 0px, #000 8px, transparent 8px, transparent 11px)',
                }
              : undefined
          }
        >
          <div
            ref={fillRef}
            className={`deck-dual-gradient h-full w-full origin-left will-change-transform ${
              progressStyle === 'neon' || progressStyle === 'segmented' ? 'deck-glow-box' : ''
            }`}
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={toggleShowRemainingTime}
        title={showRemainingTime ? 'Toplam süreyi göster' : 'Kalan süreyi göster'}
        aria-label={showRemainingTime ? 'Toplam süreyi göster' : 'Kalan süreyi göster'}
        className="tabular-nums w-11 text-left text-[11px] text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)]"
      >
        <span ref={rightTimeRef}>{formatDuration(durationMs)}</span>
      </button>
    </div>
  );
}
