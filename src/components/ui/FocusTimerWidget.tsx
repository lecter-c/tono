import { useEffect, useState } from 'react';
import { Timer, RotateCcw } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';

export function FocusTimerWidget() {
  const sessionTracksPlayed = usePlayerStore((s) => s.sessionTracksPlayed);
  const sessionStartedAt = usePlayerStore((s) => s.sessionStartedAt);
  const pushToast = usePlayerStore((s) => s.pushToast);

  const [presetMin, setPresetMin] = useState<25 | 50>(25);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [sessionMinutes, setSessionMinutes] = useState(0);

  useEffect(() => {
    const updateSession = () => {
      setSessionMinutes(Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 60_000)));
    };
    updateSession();
    const id = setInterval(updateSession, 30_000);
    return () => clearInterval(id);
  }, [sessionStartedAt]);

  useEffect(() => {
    if (!running || secondsLeft === null) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setRunning(false);
          pushToast(`Odak seansı tamamlandı (${presetMin} dk)!`, 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, secondsLeft, presetMin, pushToast]);

  const toggleStart = () => {
    if (secondsLeft === null || secondsLeft === 0) {
      setSecondsLeft(presetMin * 60);
      setRunning(true);
    } else {
      setRunning((v) => !v);
    }
  };

  const cyclePreset = () => {
    const next = presetMin === 25 ? 50 : 25;
    setPresetMin(next);
    setSecondsLeft(next * 60);
    setRunning(false);
  };

  const reset = () => {
    setRunning(false);
    setSecondsLeft(null);
  };

  const displaySec = secondsLeft ?? presetMin * 60;
  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');

  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1 text-[11px] text-[var(--color-muted)]">
      <button
        type="button"
        onClick={toggleStart}
        title="Odak sayacını başlat / duraklat"
        className="flex items-center gap-1.5 text-[var(--color-text)] hover:text-[var(--color-accent)]"
      >
        <Timer className={`h-3.5 w-3.5 ${running ? 'text-[var(--color-accent)]' : ''}`} />
        <span className="tabular-nums font-mono">
          {mm}:{ss}
        </span>
      </button>

      <button
        type="button"
        onClick={cyclePreset}
        title="25 / 50 dk değiştir"
        className="font-mono text-[10px] hover:text-[var(--color-accent)]"
      >
        {presetMin}m
      </button>

      {secondsLeft !== null && (
        <button
          type="button"
          onClick={reset}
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
