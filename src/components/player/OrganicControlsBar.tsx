import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

export function OrganicControlsBar({ onPulse }: { onPulse: () => void }) {
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);

  return (
    <div className="relative z-10 flex items-center gap-4 sm:gap-6">
      {secondaryMode === '3d' && (
        <button
          type="button"
          aria-label="Karıştır"
          title="Karıştır (S)"
          onClick={() => {
            onPulse();
            void toggleShuffle();
          }}
          className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-90 ${
            shuffle
              ? 'border-[var(--color-accent)] bg-[var(--color-surface)]/85 text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)]/65 text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <Shuffle className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        aria-label="Önceki Parça"
        title="Önceki (←)"
        onClick={() => {
          onPulse();
          void prevTrack();
        }}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/75 text-[var(--color-text)] backdrop-blur-md transition-transform hover:border-[var(--color-accent)] active:scale-90"
      >
        <SkipBack className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
        title="Oynat / Duraklat (Space)"
        onClick={() => {
          onPulse();
          void togglePlay();
        }}
        className="deck-glow-border flex h-14 w-14 items-center justify-center rounded-full border bg-[var(--color-surface-elevated)]/85 text-[var(--color-accent)] shadow-xl backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
      >
        {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
      </button>
      <button
        type="button"
        aria-label="Sonraki Parça"
        title="Sonraki (→)"
        onClick={() => {
          onPulse();
          void nextTrack();
        }}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/75 text-[var(--color-text)] backdrop-blur-md transition-transform hover:border-[var(--color-accent)] active:scale-90"
      >
        <SkipForward className="h-4 w-4" />
      </button>
      {secondaryMode === '3d' && (
        <button
          type="button"
          aria-label="Tekrarla"
          title="Tekrarla (R)"
          onClick={() => {
            onPulse();
            void cycleRepeat();
          }}
          className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition-transform active:scale-90 ${
            repeatMode !== 'off'
              ? 'border-[var(--color-accent)] bg-[var(--color-surface)]/85 text-[var(--color-accent)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)]/65 text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {repeatMode === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
