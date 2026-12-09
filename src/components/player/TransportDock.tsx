import type { CSSProperties } from 'react';
import * as Slider from '@radix-ui/react-slider';
import { Heart, HelpCircle, ListOrdered, Repeat, Repeat1, Shuffle, SlidersHorizontal, SlidersVertical, Volume2, VolumeX } from 'lucide-react';
import { IconButton } from '../ui/kit';
import { CoverImage, HalftonePatch, Sticker } from '../comic';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { PlayerEngineHost } from './PlayerEngineHost';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { ProgressBar } from './ProgressBar';
import { VuMeterWidget } from './VuMeterWidget';
import '../../styles/comic-player.css';

interface TransportDockProps {
  onOpenStudio?: () => void;
  onOpenEq?: () => void;
  eqOpen?: boolean;
  onOpenQueue?: () => void;
  onToggleShortcuts?: () => void;
  sideBySide?: boolean;
}

export function TransportDock({
  onOpenStudio,
  onOpenEq,
  eqOpen = false,
  onOpenQueue,
  onToggleShortcuts,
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
  const showShortcutGuide = useThemeStore((s) => s.theme.layout.showShortcutGuide);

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

  const statusColor =
    connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
      ? 'cyan'
      : isPlaying
        ? 'red'
        : mode === 'demo' && !currentTrack
          ? 'cyan'
          : 'yellow';
  const statusSticker = (
    <span className="cp-status">
      <Sticker color={statusColor} rotate={-3}>
        {statusLabel}
      </Sticker>
    </span>
  );

  const queueButton = onOpenQueue ? (
    <button
      type="button"
      className="cp-cell comic-press"
      onClick={onOpenQueue}
      data-testid="transport-queue-btn"
      aria-label="Sıra"
      title="Sıradaki Parçalar (Q)"
    >
      <ListOrdered aria-hidden="true" />
      <span className="cp-lbl">Sıra</span>
      {queueCount > 0 && <span className="cp-count">{queueCount}</span>}
    </button>
  ) : null;

  const eqButton = onOpenEq ? (
    <button
      type="button"
      className="cp-cell comic-press"
      aria-pressed={eqOpen}
      aria-label="Yerel Ekolayzır"
      title="Yerel 10 Bant EQ & Ses Araçları"
      onClick={onOpenEq}
    >
      <SlidersVertical aria-hidden="true" />
      <span className="cp-lbl">EQ</span>
    </button>
  ) : null;

  const muteButton = (
    <button
      type="button"
      className="cp-cell comic-press"
      aria-label="Ses"
      title="Sessize al (M)"
      onClick={() => void toggleMute()}
    >
      {muted || volume === 0 ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      <span className="cp-pct">{muted ? '0%' : `${Number((volume * 100).toFixed(1))}%`}</span>
    </button>
  );

  const volumeSlider =
    !physical || volumeMode === '2d' || volumeMode === 'both' ? (
      <div className="cp-cell cp-cell--vol">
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
    ) : null;

  const studioButton =
    !showTopBar && onOpenStudio ? (
      <button
        type="button"
        className="cp-cell comic-press"
        aria-label="Özelleştir"
        title="Özelleştir (C)"
        onClick={onOpenStudio}
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="cp-lbl">Stüdyo</span>
      </button>
    ) : null;

  const keysButton =
    onToggleShortcuts && showShortcutGuide ? (
      <button
        type="button"
        className="cp-cell cp-cell--keys comic-press"
        aria-label="Kısayollar"
        title="Tüm kısayolları göster / gizle (?)"
        onClick={onToggleShortcuts}
      >
        <HelpCircle aria-hidden="true" />
        <span className="cp-lbl">Kısayollar</span>
      </button>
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
        <div className="tono-np-source cp-source">
          <span className={`tono-np-dot ${isPlaying ? 'is-on' : ''}`} />
          <span className="truncate">{sourceLabel}</span>
        </div>

        <div className="tono-np-hero" data-testid="now-playing-hero">
          <div className="cp-cover">
            <HalftonePatch position="tr" size={130} dot={1.8} color="var(--line, var(--ink))" opacity={0.22} />
            {statusSticker}
            <div className="tono-np-heading">
              <div key={currentTrack?.id ?? 'idle'} className="deck-kinetic-reveal tono-np-titles">
                <div title={currentTrack?.name} className="tono-np-title">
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
        </div>

        <div className="tono-np-progress">
          <ProgressBar />
        </div>

        <div className="tono-np-transport tono-transport-engine">
          {secondaryButtons && (
            <IconButton label="Karıştır" title="Karıştır (S)" variant="secondary" className="cp-key" pressed={shuffle} onClick={() => void toggleShuffle()}>
              <Shuffle className="h-4 w-4" />
            </IconButton>
          )}
          <PlayerEngineHost large />
          {secondaryButtons && (
            <IconButton label="Tekrarla" title="Tekrarla (R)" variant="secondary" className="cp-key" pressed={repeatMode !== 'off'} onClick={() => void cycleRepeat()}>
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

        <div className="tono-np-tools tono-transport-tools cp-tools" role="group" aria-label="Kontrol paneli">
          {queueButton}
          {eqButton}
          {muteButton}
          {volumeSlider}
          <VuMeterWidget alwaysVisible />
          {studioButton}
          {keysButton}
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={`deck-panel deck-transport-panel cp-dock shrink-0 px-5 py-3 ${
        animatedBorder ? 'deck-panel-animated' : ''
      } ${floatingDock ? 'mx-auto w-full shadow-2xl' : 'w-full'}`}
    >
      {/* Top strip: Photo-free Now Playing OLED/Editorial readout + ProgressBar */}
      <div className="cp-dock__top mb-1 flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <div className="deck-oled-readout cp-readout flex min-w-0 items-center justify-between gap-3 md:w-80 md:shrink-0">
          {statusSticker}
          <span className="cp-art" data-testid="now-playing-art" aria-hidden="true">
            <CoverImage
              src={currentTrack?.imageUrl ?? null}
              title={currentTrack?.name ?? 'Tono'}
              seed={currentTrack?.id ?? 'idle'}
              alt=""
            />
          </span>
          <div key={currentTrack?.id ?? 'idle'} className="deck-kinetic-reveal min-w-0 flex-1">
            <div
              title={currentTrack?.name}
              className="cp-title"
            >
              {currentTrack ? currentTrack.name : 'Parça seçilmedi'}
            </div>
            <div className="cp-artist truncate">
              {currentTrack ? currentTrack.artist : 'Başlamak için bir parçaya tıkla'}
            </div>
            <div className="cp-meta truncate">
              {sourceLabel}
              {nextUp && (
                <>
                  {' · Sıradaki: '}
                  <span>{nextUp.name}</span>
                </>
              )}
            </div>
          </div>
          {likeControls}
        </div>

        <div className="cp-dock__progress flex-1">
          <ProgressBar />
        </div>
      </div>

      {/* Bottom strip: Genuine 3D Three.js Transport Deck + optional 2D Shuffle/Repeat & Volume */}
      <div className="cp-dock__bottom tono-transport-controls flex min-w-0 flex-row items-center justify-center gap-3">
        <div className="tono-transport-engine flex min-w-0 flex-1 items-center justify-center gap-3">
          {secondaryButtons && (
            <IconButton
              label="Karıştır"
              title="Karıştır (S)"
              variant="secondary"
              className="cp-key"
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
              variant="secondary"
              className="cp-key"
              pressed={repeatMode !== 'off'}
              onClick={() => void cycleRepeat()}
            >
              {repeatMode === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </IconButton>
          )}
        </div>

        <div className="tono-transport-tools cp-tools" role="group" aria-label="Kontrol paneli">
          <VuMeterWidget />
          {queueButton}
          {eqButton}
          {muteButton}
          {volumeSlider}
          {studioButton}
          {keysButton}
        </div>
      </div>
    </footer>
  );
}
