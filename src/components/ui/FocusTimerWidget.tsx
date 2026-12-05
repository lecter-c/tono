import { useEffect, useState } from 'react';
import { Timer, RotateCcw } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';

export function FocusTimerWidget() {
  const sessionTracksPlayed = usePlayerStore((s) => s.sessionTracksPlayed);
  const sessionStartedAt = usePlayerStore((s) => s.sessionStartedAt);
  const focusTimer = usePlayerStore((s) => s.focusTimer);
  const toggleFocusTimer = usePlayerStore((s) => s.toggleFocusTimer);
  const cycleFocusPreset = usePlayerStore((s) => s.cycleFocusPreset);
  const resetFocusTimer = usePlayerStore((s) => s.resetFocusTimer);
  const pushToast = usePlayerStore((s) => s.pushToast);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const ft = usePlayerStore.getState().focusTimer;
      if (ft.running && ft.endsAt && now >= ft.endsAt) {
        usePlayerStore.getState().resetFocusTimer();
        pushToast(`Odak seansı tamamlandı (${ft.presetMin} dk)!`, 'success');
      }
    }, 1000);
    return () => clearInterval(id);
  }, [pushToast]);

  const sessionMinutes = Math.max(0, Math.floor((nowMs - sessionStartedAt) / 60_000));
  const displaySec =
    focusTimer.running && focusTimer.endsAt
      ? Math.max(0, Math.ceil((focusTimer.endsAt - nowMs) / 1000))
      : focusTimer.pausedRemainingSec ?? focusTimer.presetMin * 60;

  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');
  const hasProgress = focusTimer.running || focusTimer.pausedRemainingSec !== null;

  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1 text-[11px] text-[var(--color-muted)]">
      <button
        type="button"
        onClick={toggleFocusTimer}
        title="Odak sayacını başlat / duraklat"
        className="flex items-center gap-1.5 text-[var(--color-text)] hover:text-[var(--color-accent)]"
      >
        <Timer className={`h-3.5 w-3.5 ${focusTimer.running ? 'text-[var(--color-accent)]' : ''}`} />
        <span className="tabular-nums font-mono">
          {mm}:{ss}
        </span>
      </button>

      <button
        type="button"
        onClick={cycleFocusPreset}
        title="25 / 50 dk değiştir"
        className="font-mono text-[10px] hover:text-[var(--color-accent)]"
      >
        {focusTimer.presetMin}m
      </button>

      {hasProgress && (
        <button
          type="button"
          onClick={resetFocusTimer}
          aria-label="Sayacı sıfırla"
          className="hover:text-[var(--color-text)]"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      )}

      <span className="h-3 w-px bg-[var(--color-border)]" />
      <span className="tabular-nums font-mono text-[10px]">
        {sessionTracksPlayed} parça · {sessionMinutes} dk
      </span>
    </div>
  );
}
