import { useEffect, useRef, useState, type CSSProperties } from 'react';
import * as Popover from '@radix-ui/react-popover';
import * as Switch from '@radix-ui/react-switch';
import { Heart, MicVocal, Minimize2, Moon, SlidersHorizontal, Waves } from 'lucide-react';
import { VIZ_CYCLE_LIST, VIZ_LABELS_MAP } from '../../data/visualizerCatalog';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useZenPreferencesStore } from '../../store/zenPreferencesStore';
import { LyricsPanel } from './LyricsPanel';
import { DitherOledCanvas } from './DitherOledCanvas';
import { ZenVisualizerViewport } from './ZenVisualizerViewport';
import { CoverImage, InkBurst, SpeechBubble, Sticker } from '../comic';
import '../../styles/comic-zen.css';
import { ProgressBar } from '../player/ProgressBar';
import { PlayerEngineHost } from '../player/PlayerEngineHost';
import { AddToPlaylistPopover } from '../library/AddToPlaylistPopover';
import { FocusTimerWidget } from '../ui/FocusTimerWidget';
import { VisualizerGallery } from '../ui/VisualizerGallery';
import { Button, IconButton } from '../ui/kit';
import type { ZenScale } from '../../types/theme';

interface ZenStageProps {
  onExitZen: () => void;
  onOpenStudio: () => void;
}

const ZEN_SCALE_OPTIONS: Array<{ value: ZenScale; label: string }> = [
  { value: 'compact', label: 'Odak' },
  { value: 'stage', label: 'Vitrin' },
  { value: 'panoramic', label: 'Sinema' },
];

export function ZenStage({ onExitZen, onOpenStudio }: ZenStageProps) {
  const currentTrack = usePlayerStore((s) => s.playback.currentTrack);
  const savedTrackIds = usePlayerStore((s) => s.savedTrackIds);
  const sleepTimerEndsAt = usePlayerStore((s) => s.sleepTimerEndsAt);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const toggleLike = usePlayerStore((s) => s.toggleLike);

  const visualizerStyle = useThemeStore((s) => s.theme.layout.visualizerStyle);
  const zenScale = useThemeStore((s) => s.theme.layout.zenScale);
  const setLayout = useThemeStore((s) => s.setLayout);
  const balanceBackground = useZenPreferencesStore((s) => s.balanceBackground);
  const setBalanceBackground = useZenPreferencesStore((s) => s.setBalanceBackground);
  const lyricsEnabled = useZenPreferencesStore((s) => s.lyricsEnabled);
  const setLyricsEnabled = useZenPreferencesStore((s) => s.setLyricsEnabled);

  const isSaved = currentTrack ? savedTrackIds.has(currentTrack.id) : false;
  const remainingMin = sleepTimerEndsAt
    ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60_000))
    : null;

  const [chromeDimmed, setChromeDimmed] = useState(false);
  const [scalePopoverOpen, setScalePopoverOpen] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (zenScale !== 'panoramic' || scalePopoverOpen) {
      setChromeDimmed(false);
      return;
    }
    const wake = () => {
      setChromeDimmed(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setChromeDimmed(true), 3000);
    };
    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [zenScale, scalePopoverOpen]);

  const cycleVisualizer = () => {
    const idx = VIZ_CYCLE_LIST.indexOf(visualizerStyle);
    const next = VIZ_CYCLE_LIST[(idx + 1) % VIZ_CYCLE_LIST.length];
    setLayout({ visualizerStyle: next });
  };

  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const scaleLabel = ZEN_SCALE_OPTIONS.find((o) => o.value === zenScale)?.label ?? '';
  const vizLabel = VIZ_LABELS_MAP[visualizerStyle] ?? 'Spektrum';
  const trackName = currentTrack ? currentTrack.name : 'Sessizlik';
  const trackArtist = currentTrack ? currentTrack.artist : 'Dinlemek için bir parça başlat';
  const trackSeed = currentTrack?.id ?? 'zen';
  const titleK = trackName.length > 48 ? 'xlong' : trackName.length > 26 ? 'long' : 'normal';
  const burstText = !currentTrack ? 'SESSİZ' : isPlaying ? 'ŞİMDİ!' : 'DURAKLADI';

  const trackActions = currentTrack && (
    <div className="zs-actions flex items-center gap-2">
      <IconButton
        label={isSaved ? 'Beğenmekten vazgeç' : 'Beğen'}
        variant="secondary"
        shape="round"
        onClick={() => void toggleLike(currentTrack)}
        style={isSaved ? ({ '--tk-fg': 'var(--color-accent)' } as CSSProperties) : undefined}
      >
        <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
      </IconButton>
      <AddToPlaylistPopover track={currentTrack} />
    </div>
  );

  const coverCell = (
    <div className="zs-cover-cell">
      <div className="zs-cover-wrap" data-testid="zen-cover">
        <CoverImage
          className="zs-cover"
          src={currentTrack?.imageUrl ?? null}
          title={trackName}
          seed={trackSeed}
        />
        <div className="zs-burst" aria-hidden="true">
          <InkBurst color={isPlaying ? 'yellow' : 'cyan'} size="100%" rotate={-8} seed={`zen:${trackSeed}`}>
            {burstText}
          </InkBurst>
        </div>
      </div>
    </div>
  );

  const titleBlock = (variant: 'focus' | 'stage' | 'cinema') => (
    <div
      className={`zs-panel zs-title-panel zs-title-panel--${variant}`}
      data-title-size={titleK}
    >
      <div className="zs-rays" aria-hidden="true" />
      <div key={currentTrack?.id ?? `zen-${variant}`} className="deck-kinetic-reveal zs-title-body">
        <Sticker color="yellow" seed={`kick:${trackSeed}`}>
          Şimdi Çalıyor
        </Sticker>
        <h1 className="zs-title" title={trackName}>
          {trackName}
        </h1>
        <p className="zs-artist" title={trackArtist}>
          {trackArtist}
        </p>
      </div>
      {trackActions}
    </div>
  );

  const vizPanel = (withTimer: boolean, dimmed?: boolean) => (
    <div className="zs-panel zs-viz" data-zen-viz-panel={zenScale}>
      <Sticker color="cyan" seed={`viz:${vizLabel}`} className="zs-viz__tag">
        {vizLabel}
      </Sticker>
      {withTimer && (
        <div className="zs-viz__timer">
          <FocusTimerWidget />
        </div>
      )}
      {!isPlaying && (
        <div className="zs-viz__paused" data-testid="zen-paused-bubble">
          <SpeechBubble seed="zen-paused" tail="bottom">DURAKLATILDI</SpeechBubble>
        </div>
      )}
      <ZenVisualizerViewport
        zenScale={zenScale}
        visualizerStyle={visualizerStyle}
        chromeDimmed={dimmed}
        onScalePopoverOpenChange={setScalePopoverOpen}
      />
    </div>
  );

  return (
    <section
      data-testid="zen-stage"
      data-zen-scale={zenScale}
      aria-label="Zen Sahne Modu"
      className="zs-root spatial-stage-transition relative z-10 flex h-full min-h-0 flex-1 flex-col items-center overflow-y-auto"
    >
      <div className={`zs-top ${chromeDimmed ? 'zs-dim' : ''}`}>
        <div className="zs-top__left">
          <Sticker color="yellow" comic seed="zen-tag" className="zs-tag">
            ZEN · {scaleLabel.toLocaleUpperCase('tr-TR')}
          </Sticker>
          {zenScale !== 'compact' && <FocusTimerWidget />}
        </div>
        <div className="zs-top__right">
          <div className="zs-seg" role="group" aria-label="Sahne boyutu">
            {ZEN_SCALE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={zenScale === opt.value}
                onClick={() => setLayout({ zenScale: opt.value })}
                className="zs-seg__item"
              >
                {opt.label}
              </button>
            ))}
          </div>
          {remainingMin !== null && (
            <Button
              size="sm"
              onClick={() => setSleepTimer(null)}
              title="Uyku zamanlayıcısını iptal et"
              icon={<Moon className="h-3 w-3" />}
              style={{ '--tk-fg': 'var(--color-accent)', '--tk-border': 'var(--color-accent)' } as CSSProperties}
            >
              <span className="tabular-nums">{remainingMin} dk</span>
            </Button>
          )}
          <Button
            size="sm"
            aria-pressed={lyricsEnabled}
            onClick={() => {
              const next = !lyricsEnabled;
              setLyricsEnabled(next);
              if (next) {
                usePlayerStore
                  .getState()
                  .pushToast("Sözler açıldı: parça adı ve sanatçı lrclib.net'e gönderilir.", 'info');
              }
            }}
            title={
              lyricsEnabled
                ? 'Şarkı sözlerini gizle'
                : "Şarkı sözlerini göster (parça adı ve sanatçı lrclib.net'e gönderilir)"
            }
            icon={<MicVocal className={`h-3.5 w-3.5 ${lyricsEnabled ? '' : 'text-[var(--color-muted)]'}`} />}
          >
            <span>Sözler</span>
          </Button>
          <Popover.Root>
            <Popover.Trigger asChild>
              <Button
                size="sm"
                onDoubleClick={cycleVisualizer}
                title="Görselleştirici stilini değiştir (V)"
                icon={<Waves className="h-3.5 w-3.5 text-[var(--color-accent)]" />}
              >
                <span>{VIZ_LABELS_MAP[visualizerStyle] ?? 'Spektrum'}</span>
              </Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content sideOffset={8} align="end" className="deck-panel tono-panel-pop z-50 max-h-[68vh] w-[min(92vw,370px)] overflow-y-auto p-3 shadow-2xl outline-none">
                <VisualizerGallery
                  value={visualizerStyle}
                  onChange={(style) => setLayout({ visualizerStyle: style })}
                />
                <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-2.5 text-xs">
                  <span className="text-[var(--color-text)]">Arka planı dengele</span>
                  <Switch.Root
                    checked={balanceBackground}
                    onCheckedChange={setBalanceBackground}
                    aria-label="Arka planı dengele"
                    className="uiverse-toggle relative h-5 w-9 rounded-full bg-[var(--color-border)] data-[state=checked]:bg-[var(--color-accent)]"
                  >
                    <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
                  </Switch.Root>
                </div>
                <div className="mt-2 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-[var(--color-text)]">Şarkı sözleri</span>
                    <p className="mt-0.5 text-[10px] leading-snug text-[var(--color-muted)]">
                      Açıkken parça adı ve sanatçı, sözleri bulmak için lrclib.net'e gönderilir.
                    </p>
                  </div>
                  <Switch.Root
                    checked={lyricsEnabled}
                    onCheckedChange={setLyricsEnabled}
                    aria-label="Şarkı sözleri"
                    className="uiverse-toggle relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-[var(--color-border)] data-[state=checked]:bg-[var(--color-accent)]"
                  >
                    <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[18px]" />
                  </Switch.Root>
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <IconButton label="Özelleştir" title="Özelleştir (C)" size="sm" variant="secondary" onClick={onOpenStudio}>
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--color-accent)]" />
          </IconButton>

          <Button
            size="sm"
            onClick={onExitZen}
            aria-label="Zen modundan çık"
            title="Zen modundan çık (Z / Esc)"
            icon={<Minimize2 className="h-3.5 w-3.5" />}
          >
            <span>Çık</span>
            <kbd className="font-mono text-[10px] text-[var(--color-muted)]">Z</kbd>
          </Button>
        </div>
      </div>


      {zenScale === 'compact' && (
        <div data-testid="zen-layout-focus" className="zs-page zs-page--focus">
          <div className="zs-focus-head">
            <div className="zs-thumb-wrap" aria-hidden="true">
              <CoverImage className="zs-thumb" src={currentTrack?.imageUrl ?? null} title={trackName} seed={trackSeed} />
            </div>
            <div className="zs-focus-main">
              {titleBlock('focus')}
              <LyricsPanel />
            </div>
          </div>
          {vizPanel(true)}
        </div>
      )}

      {zenScale === 'stage' && (
        <div data-testid="zen-layout-showcase" className="zs-page zs-page--stage">
          {coverCell}
          <div className="zs-col">
            {titleBlock('stage')}
            <LyricsPanel />
            {vizPanel(false)}
          </div>
        </div>
      )}

      {zenScale === 'panoramic' && (
        <div data-testid="zen-layout-cinema" className="zs-page zs-page--cinema">
          <div className={`zs-band ${chromeDimmed ? 'zs-dim' : ''}`}>
            {titleBlock('cinema')}
            <LyricsPanel />
          </div>
          <div className="zs-cinema-row">
            {coverCell}
            {vizPanel(false, chromeDimmed)}
          </div>
        </div>
      )}

      {/* Bottom Zen Transport Deck */}
      <div
        className={`zs-dock deck-panel ${zenScale === 'compact' ? 'zs-dock--narrow' : ''} ${chromeDimmed ? 'zs-dim' : ''}`}
      >
        <ProgressBar />
        <PlayerEngineHost />
      </div>
    </section>
  );
}
