import * as Dialog from '@radix-ui/react-dialog';
import * as Slider from '@radix-ui/react-slider';
import {
  Heart,
  ListOrdered,
  Repeat,
  Repeat1,
  Shuffle,
  SlidersHorizontal,
  SlidersVertical,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import '../../styles/comic-player.css';

const REPEAT_LABELS = {
  off: 'Tekrar: kapalı',
  context: 'Tekrar: liste',
  track: 'Tekrar: parça',
} as const;

interface DockMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQueue?: () => void;
  onOpenEq?: () => void;
  eqOpen?: boolean;
  queueCount: number;
  /** Yalnızca üst çubuk gizliyken (Stüdyo düğmesi dock'ta yaşar). */
  onOpenStudio?: () => void;
}

/**
 * Mobil (<= 600px) dock "⋯" alt sayfası: karıştır, tekrar, beğen, sıra, EQ ve ses.
 * Dock tek satıra inebilsin diye ikincil kontroller burada toplanır.
 */
export function DockMoreSheet({
  open,
  onOpenChange,
  onOpenQueue,
  onOpenEq,
  eqOpen = false,
  queueCount,
  onOpenStudio,
}: DockMoreSheetProps) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);
  const volume = usePlayerStore((s) => s.playback.volume);
  const muted = usePlayerStore((s) => s.playback.muted);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const setVolume = usePlayerStore((s) => s.setVolume);

  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;
  const repeatLabel = REPEAT_LABELS[repeatMode] ?? REPEAT_LABELS.off;
  const closeThen = (fn?: () => void) => () => {
    onOpenChange(false);
    fn?.();
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cp-sheet-overlay" />
        <Dialog.Content className="cp-sheet" aria-describedby={undefined} data-testid="dock-more-sheet">
          <div className="cp-sheet__head">
            <Dialog.Title className="cp-sheet__title">KONTROLLER</Dialog.Title>
            <Dialog.Close className="cp-sheet__close" aria-label="Kapat">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="cp-sheet__grid">
            <button
              type="button"
              className="cp-cell cp-sheet__btn comic-press"
              aria-pressed={shuffle}
              onClick={() => void toggleShuffle()}
            >
              <Shuffle aria-hidden="true" />
              <span>Karıştır</span>
            </button>
            <button
              type="button"
              className="cp-cell cp-sheet__btn comic-press"
              aria-pressed={repeatMode !== 'off'}
              onClick={() => void cycleRepeat()}
            >
              {repeatMode === 'track' ? <Repeat1 aria-hidden="true" /> : <Repeat aria-hidden="true" />}
              <span>{repeatLabel}</span>
            </button>
            {currentTrack && (
              <button
                type="button"
                className="cp-cell cp-sheet__btn comic-press"
                aria-pressed={isSaved}
                onClick={() => void toggleLike(currentTrack)}
              >
                <Heart aria-hidden="true" className={isSaved ? 'fill-current' : ''} />
                <span>{isSaved ? 'Beğenildi' : 'Beğen'}</span>
              </button>
            )}
            {onOpenQueue && (
              <button
                type="button"
                className="cp-cell cp-sheet__btn comic-press"
                data-testid="sheet-queue-btn"
                onClick={closeThen(onOpenQueue)}
              >
                <ListOrdered aria-hidden="true" />
                <span>Sıra</span>
                {queueCount > 0 && <span className="cp-count">{queueCount}</span>}
              </button>
            )}
            {onOpenEq && (
              <button
                type="button"
                className="cp-cell cp-sheet__btn comic-press"
                aria-pressed={eqOpen}
                data-testid="sheet-eq-btn"
                onClick={closeThen(onOpenEq)}
              >
                <SlidersVertical aria-hidden="true" />
                <span>Ekolayzır</span>
              </button>
            )}
            {onOpenStudio && (
              <button
                type="button"
                className="cp-cell cp-sheet__btn comic-press"
                onClick={closeThen(onOpenStudio)}
              >
                <SlidersHorizontal aria-hidden="true" />
                <span>Stüdyo</span>
              </button>
            )}
          </div>

          <div className="cp-sheet__volume">
            <button
              type="button"
              className="cp-cell cp-sheet__btn comic-press"
              aria-label="Sesi kapat / aç"
              onClick={() => void toggleMute()}
            >
              {muted || volume === 0 ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
              <span className="cp-pct">{muted ? '0%' : `${Number((volume * 100).toFixed(1))}%`}</span>
            </button>
            <Slider.Root
              aria-label="Ses Seviyesi"
              value={[muted ? 0 : Math.round(volume * 100)]}
              min={0}
              max={100}
              step={1}
              onValueChange={([v]) => void setVolume(v / 100)}
              className="cp-vol"
            >
              <Slider.Track className="cp-vol__track">
                <Slider.Range className="cp-vol__range" />
              </Slider.Track>
              <Slider.Thumb className="cp-vol__thumb" />
            </Slider.Root>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
