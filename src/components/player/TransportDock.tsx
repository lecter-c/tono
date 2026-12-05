import * as Slider from '@radix-ui/react-slider';
import { Heart, Repeat, Repeat1, Shuffle, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { Transport3DCanvas } from '../deck3d/Transport3DCanvas';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { ProgressBar } from './ProgressBar';

interface TransportDockProps {
  onOpenStudio?: () => void;
}

export function TransportDock({ onOpenStudio }: TransportDockProps) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);
  const volume = usePlayerStore((s) => s.playback.volume);
  const muted = usePlayerStore((s) => s.playback.muted);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const setVolume = usePlayerStore((s) => s.setVolume);

  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);
  const volumeMode = useThemeStore((s) => s.theme.controls3D.volumeControlMode);
  const floatingDock = useThemeStore((s) => s.theme.layout.floatingDock);
  const showTopBar = useThemeStore((s) => s.theme.layout.showTopBar);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;

  return (
    <footer
      className={`deck-panel shrink-0 px-5 pt-2.5 pb-2 ${
        animatedBorder ? 'deck-panel-animated' : ''
      } ${floatingDock ? 'mx-auto w-full max-w-5xl shadow-2xl' : 'w-full'}`}
    >
      {/* Top strip: Photo-free Now Playing text + Like/Add + RAF ProgressBar */}
      <div className="mb-1 flex flex-col gap-1.5 md:flex-row md:items-center md:gap-6">
        <div className="flex min-w-0 items-center justify-between gap-3 md:w-72 md:shrink-0">
          <div className="min-w-0">
            <div className="deck-glow-text truncate text-sm font-medium text-[var(--color-text)]">
              {currentTrack ? currentTrack.name : 'Parça seçilmedi'}
            </div>
            <div className="truncate text-xs text-[var(--color-muted)]">
              {currentTrack ? currentTrack.artist : 'Başlamak için bir parçaya tıkla'}
            </div>
          </div>

          {currentTrack && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label={isSaved ? 'Beğenmekten vazgeç' : 'Beğen'}
                onClick={() => void toggleLike(currentTrack)}
                className={`rounded p-1.5 transition-colors hover:bg-[var(--color-surface-elevated)] ${
                  isSaved ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)]'
                }`}
              >
                <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
              <AddToPlaylistPopover track={currentTrack} />
            </div>
          )}
        </div>

        <div className="flex-1">
          <ProgressBar />
        </div>
      </div>

      {/* Bottom strip: Genuine 3D Three.js Transport Deck + optional 2D Shuffle/Repeat & 2D Volume */}
      <div className="flex items-center justify-center gap-4">
        {secondaryMode === '2d' && (
          <button
            type="button"
            aria-label="Karıştır"
            title="Karıştır (S)"
            onClick={() => void toggleShuffle()}
            className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              shuffle
                ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <Shuffle className="h-4 w-4" />
          </button>
        )}

        <Transport3DCanvas />

        {secondaryMode === '2d' && (
          <button
            type="button"
            aria-label="Tekrarla"
            title="Tekrarla (R)"
            onClick={() => void cycleRepeat()}
            className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              repeatMode !== 'off'
                ? 'deck-glow-border bg-[var(--color-surface-elevated)] text-[var(--color-accent)]'
                : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {repeatMode === 'track' ? (
              <Repeat1 className="h-4 w-4" />
            ) : (
              <Repeat className="h-4 w-4" />
            )}
          </button>
        )}

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            aria-label="Ses"
            title="Sessize al (M)"
            onClick={() => void toggleMute()}
            className="flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            )}
            <span className="tabular-nums w-8 text-right">
              {muted ? '0%' : `${Math.round(volume * 100)}%`}
            </span>
          </button>

          {(volumeMode === '2d' || volumeMode === 'both') && (
            <Slider.Root
              aria-label="Ses Seviyesi"
              value={[muted ? 0 : Math.round(volume * 100)]}
              min={0}
              max={100}
              step={1}
              onValueChange={([v]) => void setVolume(v / 100)}
              className="relative flex h-5 w-24 touch-none items-center select-none"
            >
              <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--color-surface-elevated)]">
                <Slider.Range className="absolute h-full rounded-full bg-[var(--color-accent)]" />
              </Slider.Track>
              <Slider.Thumb className="block h-3 w-3 rounded-full bg-[var(--color-accent)] shadow focus:outline-none" />
            </Slider.Root>
          )}

          {!showTopBar && onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              title="Özelleştir (C)"
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-1.5 text-[var(--color-accent)] hover:border-[var(--color-accent)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
