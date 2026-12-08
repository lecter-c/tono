import type { CSSProperties } from 'react';
import * as Slider from '@radix-ui/react-slider';
import { Heart, ListOrdered, Repeat, Repeat1, Shuffle, SlidersHorizontal, SlidersVertical, Volume2, VolumeX } from 'lucide-react';
import { Button, IconButton } from '../ui/kit';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { PlayerEngineHost } from './PlayerEngineHost';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { ProgressBar } from './ProgressBar';
import { VuMeterWidget } from './VuMeterWidget';

interface TransportDockProps {
  onOpenStudio?: () => void;
  onOpenEq?: () => void;
  onOpenQueue?: () => void;
  sideBySide?: boolean;
}

export function TransportDock({
  onOpenStudio,
  onOpenEq,
  onOpenQueue,
  sideBySide = false,
}: TransportDockProps) {
  const mode = usePlayerStore((s) => s.mode);
  const connectionStatus = usePlayerStore((s) => s.connectionStatus);
  const devices = usePlayerStore((s) => s.devices);
  const deviceId = usePlayerStore((s) => s.deviceId);
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);
  const volume = usePlayerStore((s) => s.playback.volume);
  const muted = usePlayerStore((s) => s.playback.muted);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const queueTracks = usePlayerStore((s) => s.queueTracks);
  const spotifyQueue = usePlayerStore((s) => s.spotifyQueue);
  const toggleLike = usePlayerStore((s) => s.toggleLike);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const setVolume = usePlayerStore((s) => s.setVolume);

  const physical = useThemeStore((s) => s.theme.design.material) === 'physical';
  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);
  const volumeMode = useThemeStore((s) => s.theme.controls3D.volumeControlMode);
  const floatingDock = useThemeStore((s) => s.theme.layout.floatingDock);
  const showTopBar = useThemeStore((s) => s.theme.layout.showTopBar);
  const animatedBorder = useThemeStore((s) => s.theme.surface.animatedBorder);

  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;
  const activeDevice = devices.find((d) => d.id === deviceId || d.isActive);
  const sourceLabel =
    mode === 'local' || currentTrack?.localUrl
      ? 'Yerel dosya'
      : mode === 'spotify'
        ? `Spotify${activeDevice ? ` · ${activeDevice.name}` : ''}`
        : 'Demo';
  const statusLabel =
    connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
      ? 'Bağlanıyor…'
      : isPlaying
        ? 'Çalıyor'
        : currentTrack
          ? 'Duraklatıldı'
          : 'Hazır';
  const upcoming = mode === 'spotify' ? spotifyQueue : queueTracks;
  const nextUp = upcoming[0];
  const queueCount = mode === 'spotify' ? spotifyQueue.length || queueTracks.length : queueTracks.length;

  const likeControls = currentTrack ? (
    <div className="flex shrink-0 items-center gap-1">
      <IconButton
        label={isSaved ? 'Beğenmekten vazgeç' : 'Beğen'}
        size="sm"
        onClick={() => void toggleLike(currentTrack)}
        style={isSaved ? ({ '--tk-fg': 'var(--color-accent)' } as CSSProperties) : undefined}
      >
        <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
      </IconButton>
      <AddToPlaylistPopover track={currentTrack} />
    </div>
  ) : null;

  const queueButton = onOpenQueue ? (
    <Button
      size="sm"
      onClick={onOpenQueue}
      data-testid="transport-queue-btn"
      aria-label="Sıra"
      title="Sıradaki Parçalar (Q)"
      icon={<ListOrdered className="h-3.5 w-3.5 text-[var(--color-accent)]" />}
    >
      <span>Sıra</span>
      {queueCount > 0 && (
        <span className="rounded-full bg-[var(--color-bg)] px-1.5 font-mono text-[10px] tabular-nums text-[var(--color-accent)]">
          {queueCount}
        </span>
      )}
    </Button>
  ) : null;

  const eqButton = onOpenEq ? (
    <IconButton
      label="Yerel Ekolayzır"
      title="Yerel 10 Bant EQ & Ses Araçları"
      size="sm"
      variant="secondary"
      onClick={onOpenEq}
    >
      <SlidersVertical className="h-3.5 w-3.5 text-[var(--color-accent)]" />
    </IconButton>
  ) : null;

  const muteButton = (
    <Button
      size="sm"
      aria-label="Ses"
      title="Sessize al (M)"
      onClick={() => void toggleMute()}
      icon={
        muted || volume === 0 ? (
          <VolumeX className="h-3.5 w-3.5" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[var(--color-accent)]" />
        )
      }
    >
      <span className="tabular-nums w-8 text-right">
        {muted ? '0%' : `${Number((volume * 100).toFixed(1))}%`}
      </span>
    </Button>
  );

  const volumeSlider =
    !physical || volumeMode === '2d' || volumeMode === 'both' ? (
      <Slider.Root
        aria-label="Ses Seviyesi"
        value={[muted ? 0 : Math.round(volume * 100)]}
        min={0}
        max={100}
        step={1}
        onValueChange={([v]) => void setVolume(v / 100)}
        className={`relative flex h-5 touch-none items-center select-none ${
          sideBySide ? 'min-w-16 flex-1' : 'w-24'
        }`}
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--color-surface-elevated)]">
          <Slider.Range className="absolute h-full rounded-full bg-[var(--color-accent)]" />
        </Slider.Track>
        <Slider.Thumb className="block h-3 w-3 rounded-full bg-[var(--color-accent)] shadow focus:outline-none" />
      </Slider.Root>
    ) : null;

  const studioButton =
    !showTopBar && onOpenStudio ? (
      <IconButton
        label="Özelleştir"
        title="Özelleştir (C)"
        size="sm"
        variant="secondary"
        onClick={onOpenStudio}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
      </IconButton>
    ) : null;

  const secondaryButtons = physical && secondaryMode === '2d';

  if (sideBySide) {
    const upNext = upcoming.slice(0, 3);
    return (
      <footer
        data-testid="now-playing-panel"
        className={`deck-panel deck-transport-panel tono-nowplaying h-full w-full min-w-0 ${
          animatedBorder ? 'deck-panel-animated' : ''
        }`}
      >
        <div className="tono-np-source">
          <span className={`tono-np-dot ${isPlaying ? 'is-on' : ''}`} />
          <span className="truncate font-medium text-[var(--color-text)]/80">{sourceLabel}</span>
          <span>·</span>
          <span className="shrink-0">{statusLabel}</span>
        </div>

        <div className="tono-np-hero" data-testid="now-playing-hero">
          <div className="tono-np-heading">
            <div key={currentTrack?.id ?? 'idle'} className="deck-kinetic-reveal tono-np-titles">
              <div title={currentTrack?.name} className="tono-np-title deck-glow-text">
                {currentTrack ? currentTrack.name : 'Parça seçilmedi'}
              </div>
              <div className="tono-np-artist">
                {currentTrack ? currentTrack.artist : 'Başlamak için bir parçaya tıkla'}
              </div>
              {currentTrack?.album && <div className="tono-np-album">{currentTrack.album}</div>}
            </div>
            {likeControls}
          </div>
        </div>

        <div className="tono-np-progress">
          <ProgressBar />
        </div>

        <div className="tono-np-transport tono-transport-engine">
          {secondaryButtons && (
            <IconButton label="Karıştır" title="Karıştır (S)" pressed={shuffle} onClick={() => void toggleShuffle()}>
              <Shuffle className="h-4 w-4" />
            </IconButton>
          )}
          <PlayerEngineHost large />
          {secondaryButtons && (
            <IconButton label="Tekrarla" title="Tekrarla (R)" pressed={repeatMode !== 'off'} onClick={() => void cycleRepeat()}>
              {repeatMode === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </IconButton>
          )}
        </div>

        {upNext.length > 0 && (
          <section className="tono-np-next" aria-label="Sıradaki" data-testid="now-playing-next">
            <div className="tono-meta-label">Sıradaki</div>
            <ol>
              {upNext.map((t, i) => (
                <li key={`${t.id}-${i}`} title={`${t.name} · ${t.artist}`}>
                  <span className="tono-np-next-name">{t.name}</span>
                  <span className="tono-np-next-artist">{t.artist}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="tono-np-tools tono-transport-tools">
          {queueButton}
          {eqButton}
          {muteButton}
          {volumeSlider}
          <VuMeterWidget alwaysVisible />
          {studioButton}
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={`deck-panel deck-transport-panel shrink-0 px-5 py-3 ${
        animatedBorder ? 'deck-panel-animated' : ''
      } ${floatingDock ? 'mx-auto w-full shadow-2xl' : 'w-full'}`}
    >
      {/* Top strip: Photo-free Now Playing OLED/Editorial readout + ProgressBar */}
      <div className="mb-1 flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <div className="deck-oled-readout flex min-w-0 items-center justify-between gap-3 md:w-80 md:shrink-0">
          <div key={currentTrack?.id ?? 'idle'} className="deck-kinetic-reveal min-w-0 flex-1">
            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-[var(--color-muted)]">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isPlaying ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-muted)]/60'
                }`}
              />
              <span className="truncate font-medium text-[var(--color-text)]/80">{sourceLabel}</span>
              <span>·</span>
              <span className="shrink-0">{statusLabel}</span>
            </div>
            <div
              title={currentTrack?.name}
              className="deck-glow-text line-clamp-1 text-sm font-semibold text-[var(--color-text)]"
            >
              {currentTrack ? currentTrack.name : 'Parça seçilmedi'}
            </div>
            <div className="truncate text-xs text-[var(--color-muted)]">
              {currentTrack ? currentTrack.artist : 'Başlamak için bir parçaya tıkla'}
            </div>
            {nextUp && (
              <div className="mt-0.5 truncate text-[10px] text-[var(--color-muted)]/85">
                Sıradaki: <span className="text-[var(--color-text)]/80">{nextUp.name}</span>
              </div>
            )}
          </div>
          {likeControls}
        </div>

        <div className="flex-1">
          <ProgressBar />
        </div>
      </div>

      {/* Bottom strip: Genuine 3D Three.js Transport Deck + optional 2D Shuffle/Repeat & Volume */}
      <div className="tono-transport-controls flex min-w-0 flex-row items-center justify-center gap-3">
        <div className="tono-transport-engine flex min-w-0 flex-1 items-center justify-center gap-3">
          {secondaryButtons && (
            <IconButton
              label="Karıştır"
              title="Karıştır (S)"
              pressed={shuffle}
              onClick={() => void toggleShuffle()}
            >
              <Shuffle className="h-4 w-4" />
            </IconButton>
          )}

          <PlayerEngineHost />

          {secondaryButtons && (
            <IconButton
              label="Tekrarla"
              title="Tekrarla (R)"
              pressed={repeatMode !== 'off'}
              onClick={() => void cycleRepeat()}
            >
              {repeatMode === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </IconButton>
          )}
        </div>

        <div className="tono-transport-tools hidden shrink-0 items-center gap-2 sm:flex">
          <VuMeterWidget />
          {queueButton}
          {eqButton}
          {muteButton}
          {volumeSlider}
          {studioButton}
        </div>
      </div>
    </footer>
  );
}
