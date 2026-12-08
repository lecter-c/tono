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
      <IconButton label="Karıştır" title="Karıştır (S)" pressed={shuffle} onClick={() => void toggleShuffle()}>
        <Shuffle className="h-4 w-4" />
      </IconButton>
      <IconButton label="Önceki" onClick={() => void prevTrack()}>
        <SkipBack className="h-4 w-4" />
      </IconButton>
      <IconButton
        label={isPlaying ? 'Duraklat' : 'Oynat'}
        variant="primary"
        size="lg"
        shape="round"
        onClick={() => void togglePlay()}
      >
        {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      </IconButton>
      <IconButton label="Sonraki" onClick={() => void nextTrack()}>
        <SkipForward className="h-4 w-4" />
      </IconButton>
      <IconButton
        label={repeatLabel}
        title={`${repeatLabel} (R)`}
        pressed={repeatMode !== 'off'}
        onClick={() => void cycleRepeat()}
      >
        {repeatMode === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
      </IconButton>
    </div>
  );
}
