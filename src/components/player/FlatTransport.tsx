import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { IconButton } from '../ui/kit';

const REPEAT_LABELS = {
  off: 'Tekrar: kapalı',
  context: 'Tekrar: liste',
  track: 'Tekrar: parça',
} as const;

/** Varsayılan düz (SVG) oynatma tuşları. 3B tuşlar yalnızca Malzeme: Fiziksel iken yüklenir. */
export function FlatTransport({ large = false }: { large?: boolean } = {}) {
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  const repeatLabel = REPEAT_LABELS[repeatMode] ?? REPEAT_LABELS.off;

  return (
    <div
      role="group"
      aria-label="Oynatma Kontrolleri"
      data-testid="flat-transport"
      data-large={large || undefined}
      className="tono-flat-transport flex items-center justify-center gap-2"
    >
      <IconButton label="Karıştır" title="Karıştır (S)" variant="secondary" className="cp-key" pressed={shuffle} onClick={() => void toggleShuffle()}>
        <Shuffle aria-hidden="true" />
      </IconButton>
      <IconButton label="Önceki" variant="secondary" className="cp-key" onClick={() => void prevTrack()}>
        <SkipBack aria-hidden="true" />
      </IconButton>
      <IconButton
        label={isPlaying ? 'Duraklat' : 'Oynat'}
        variant="primary"
        size="lg"
        className="cp-key cp-key--play"
        onClick={() => void togglePlay()}
      >
        {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </IconButton>
      <IconButton label="Sonraki" variant="secondary" className="cp-key" onClick={() => void nextTrack()}>
        <SkipForward aria-hidden="true" />
      </IconButton>
      <IconButton
        label={repeatLabel}
        variant="secondary"
        className="cp-key"
        title={`${repeatLabel} (R)`}
        pressed={repeatMode !== 'off'}
        onClick={() => void cycleRepeat()}
      >
        {repeatMode === 'track' ? <Repeat1 aria-hidden="true" /> : <Repeat aria-hidden="true" />}
      </IconButton>
    </div>
  );
}
