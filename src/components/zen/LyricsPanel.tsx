import { useEffect, useState } from 'react';
import { findLineIndex, type LyricLine } from '../../lib/lyrics';
import { useLyrics } from '../../hooks/useLyrics';
import { usePlayerStore } from '../../store/playerStore';

const MUTED = 'text-xs text-[var(--color-muted)] opacity-70';

function SyncedLyrics({ lines }: { lines: LyricLine[] }) {
  const [index, setIndex] = useState(-1);

  useEffect(() => {
    const tick = () => {
      const { playback } = usePlayerStore.getState();
      const pos =
        playback.positionMs + (playback.isPlaying ? Date.now() - playback.positionUpdatedAt : 0);
      const next = findLineIndex(lines, pos);
      setIndex((prev) => (prev === next ? prev : next));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [lines]);

  const prev = index > 0 ? lines[index - 1] : undefined;
  const current = index >= 0 ? lines[index] : undefined;
  const next = lines.slice(index + 1, index + 3);

  return (
    <div className="space-y-1 leading-snug" data-testid="lyrics-synced">
      <p className="min-h-[1.25em] truncate text-xs text-[var(--color-muted)] opacity-50">
        {prev?.text ?? ''}
      </p>
      <p
        aria-live="polite"
        className="min-h-[1.4em] text-base font-medium text-[var(--color-accent)]"
      >
        {current?.text ?? ''}
      </p>
      {next.map((l, i) => (
        <p
          key={`${index}-${i}`}
          className="min-h-[1.25em] truncate text-xs text-[var(--color-muted)] opacity-50"
        >
          {l.text}
        </p>
      ))}
    </div>
  );
}

export function LyricsPanel() {
  const { status, result } = useLyrics();
  if (status === 'off') return null;

  let body: React.ReactNode;
  if (status === 'loading' || !result) {
    body = <p className={MUTED}>Sözler yükleniyor…</p>;
  } else if (result.kind === 'none') {
    body = <p className={MUTED}>Bu parça için söz bulunamadı.</p>;
  } else if (result.kind === 'instrumental') {
    body = <p className={MUTED}>Enstrümantal</p>;
  } else if (result.kind === 'plain') {
    body = (
      <p className="max-h-28 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-[var(--color-muted)] opacity-80">
        {result.text}
      </p>
    );
  } else {
    body = <SyncedLyrics lines={result.lines} />;
  }

  return (
    <div data-testid="lyrics-panel" className="mt-2 w-full max-w-md min-w-0">
      {body}
    </div>
  );
}
