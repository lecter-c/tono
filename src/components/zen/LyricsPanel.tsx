import { useEffect, useState } from 'react';
import { findLineIndex, type LyricLine } from '../../lib/lyrics';
import { useLyrics } from '../../hooks/useLyrics';
import { usePlayerStore } from '../../store/playerStore';
import { SpeechBubble } from '../comic';

const MUTED = 'zl-note';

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
    <div className="zl-synced" data-testid="lyrics-synced">
      <p className="zl-cap zl-cap--prev">{prev?.text ?? ''}</p>
      <SpeechBubble variant="speech" tail="left" seed={`lyric:${index}`} className="zl-bubble">
        <p aria-live="polite" className="zl-current">
          {current?.text ?? ''}
        </p>
      </SpeechBubble>
      {next.map((l, i) => (
        <p key={`${index}-${i}`} className="zl-cap">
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
      <p className="zl-plain">
        {result.text}
      </p>
    );
  } else {
    body = <SyncedLyrics lines={result.lines} />;
  }

  return (
    <div data-testid="lyrics-panel" className="zl-panel">
      {body}
    </div>
  );
}
