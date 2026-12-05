import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../../store/playerStore';
import { formatDuration } from '../library/TrackList';

export function ProgressBar() {
  const fillRef = useRef<HTMLDivElement>(null);
  const currentTimeRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const durationMs = usePlayerStore((s) => s.playback.durationMs);
  const seekTo = usePlayerStore((s) => s.seekTo);

  useEffect(() => {
    let rafId = 0;
    let lastTimeText = '';

    const tick = () => {
      const { playback, mode, nextTrack } = usePlayerStore.getState();
      const elapsed = playback.isPlaying ? Date.now() - playback.positionUpdatedAt : 0;
      const pos = Math.min(playback.durationMs, playback.positionMs + elapsed);
      const ratio = playback.durationMs > 0 ? pos / playback.durationMs : 0;

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
      }

      const formatted = formatDuration(pos);
      if (formatted !== lastTimeText && currentTimeRef.current) {
        lastTimeText = formatted;
        currentTimeRef.current.textContent = formatted;
      }

      // Auto-advance in demo mode when track reaches end
      if (mode === 'demo' && playback.isPlaying && playback.durationMs > 0 && pos >= playback.durationMs) {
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
  }, []);

  const handleSeek = (clientX: number) => {
    if (!barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const dur = usePlayerStore.getState().playback.durationMs;
    void seekTo(ratio * dur);
  };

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
        aria-valuemax={durationMs}
        tabIndex={0}
        onPointerDown={(e) => {
          handleSeek(e.clientX);
          const onMove = (ev: PointerEvent) => handleSeek(ev.clientX);
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
        className="group relative flex h-4 flex-1 cursor-pointer items-center"
      >
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
          <div
            ref={fillRef}
            className="deck-glow-box h-full w-full origin-left rounded-full bg-[var(--color-accent)] will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>

      <span className="tabular-nums w-10 text-[11px] text-[var(--color-muted)]">
        {formatDuration(durationMs)}
      </span>
    </div>
  );
}
