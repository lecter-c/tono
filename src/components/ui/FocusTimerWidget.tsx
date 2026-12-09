import { useEffect, useState } from 'react';
import { Timer, RotateCcw } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-modals.css';

export function FocusTimerWidget() {
  const sessionTracksPlayed = usePlayerStore((s) => s.sessionTracksPlayed);
  const sessionStartedAt = usePlayerStore((s) => s.sessionStartedAt);
  const focusTimer = usePlayerStore((s) => s.focusTimer);
  const toggleFocusTimer = usePlayerStore((s) => s.toggleFocusTimer);
  const cycleFocusPreset = usePlayerStore((s) => s.cycleFocusPreset);
  const resetFocusTimer = usePlayerStore((s) => s.resetFocusTimer);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const sessionMinutes = Math.max(0, Math.floor((nowMs - sessionStartedAt) / 60_000));
  const displaySec =
    focusTimer.running && focusTimer.endsAt
      ? Math.max(0, Math.ceil((focusTimer.endsAt - nowMs) / 1000))
      : focusTimer.pausedRemainingSec ?? focusTimer.presetMin * 60;

  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');
  const hasProgress = focusTimer.running || focusTimer.pausedRemainingSec !== null;

  const totalSec = focusTimer.presetMin * 60;
  const pct = Math.max(0, Math.min(100, Math.round(((totalSec - displaySec) / Math.max(1, totalSec)) * 100)));

  return (
    <div className="tm-focus" data-running={focusTimer.running || undefined}>
      <div className="tm-focus__main">
        <button
          type="button"
          onClick={toggleFocusTimer}
          title="Odak sayacını başlat / duraklat"
          className="tm-focus__time"
        >
          <Timer className="tm-focus__icon" />
          <span className="tm-focus__digits">
            {mm}:{ss}
          </span>
        </button>

        <button
          type="button"
          onClick={cycleFocusPreset}
          title="25 / 50 dk değiştir"
          className="tm-focus__preset"
        >
          {focusTimer.presetMin}m
        </button>

        {hasProgress && (
          <button
            type="button"
            onClick={resetFocusTimer}
            aria-label="Sayacı sıfırla"
            className="tm-focus__reset"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}

        <span className="tm-focus__stat">
          {sessionTracksPlayed === 0 ? 'HENÜZ PARÇA YOK' : `${sessionTracksPlayed} parça · ${sessionMinutes} dk`}
        </span>
      </div>
      <div className="tm-focus__bar" aria-hidden="true">
        <span className="tm-focus__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
