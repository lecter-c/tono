import { Heart, Repeat, Repeat1, Shuffle, Volume2, VolumeX } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { Transport3DCanvas } from '../deck3d/Transport3DCanvas';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { ProgressBar } from './ProgressBar';

export function TransportDock() {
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

  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);
  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;

  return (
    <footer className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 pt-2.5 pb-2">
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

      {/* Bottom strip: Genuine 3D Three.js Transport Deck + optional 2D Shuffle/Repeat */}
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

        <button
          type="button"
          aria-label="Ses"
          title="Sessize al (M) · 3D düğmeyi sürükle veya tekerlekle çevir"
          onClick={() => void toggleMute()}
          className="hidden items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)] sm:flex"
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
      </div>
    </footer>
  );
}
