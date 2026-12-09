import { EQ_FREQUENCIES } from './eqPresets';
import { volumeToGain } from './volume';
import { parseFileNameFallback } from './audioTags';
import { AUDIO_EXT_RE } from './localCatalogDb';
import type { RhythmFrame } from './rhythmEngine';
import type { Track } from '../types/spotify';

/** Stable track id for a local file; shared by track creation and persistence matching. */
export function localTrackIdFor(file: File, relativePath?: string): string {
  const rel = relativePath || file.webkitRelativePath || file.name;
  return `local-${rel}-${file.size}-${file.lastModified}`;
}

export class LocalAudioEngine {
  private decks: [HTMLAudioElement | null, HTMLAudioElement | null] = [null, null];
  private deckGains: [GainNode | null, GainNode | null] = [null, null];
  private deckSources: [MediaElementAudioSourceNode | null, MediaElementAudioSourceNode | null] = [null, null];
  private activeDeck: 0 | 1 = 0;

  private ctx: AudioContext | null = null;
  private preampNode: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private activeUrls: [string | null, string | null] = [null, null];
  private eqEnabled = true;
  private eqPreampDb = 0;
  private eqGains = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  private crossfadeSec = 0;
  private crossfadeStartedForTrack = false;
  private playSeq = 0;
  private fadeTimer: ReturnType<typeof setTimeout> | undefined;
  private abLoop: { startMs: number | null; endMs: number | null; enabled: boolean } = {
    startMs: null,
    endMs: null,
    enabled: false,
  };

  private onEndedCb: (() => void) | null = null;
  private onTimeCb: ((posMs: number, durMs: number) => void) | null = null;
  private onAutoCrossfadeCb: (() => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const ctx = new AudioCtx();
      const preamp = ctx.createGain();
      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.1;
        f.gain.value = 0;
        return f;
      });
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      let prev: AudioNode = preamp;
      for (const f of filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.preampNode = preamp;
      this.eqFilters = filters;
      this.analyser = analyser;
      this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.applyEqToNodes();
      return ctx;
    } catch {
      return null;
    }
  }

  private ensureDeck(idx: 0 | 1): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.decks[idx]) {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.addEventListener('ended', () => {
        if (idx === this.activeDeck) this.onEndedCb?.();
      });
      audio.addEventListener('timeupdate', () => {
        if (idx !== this.activeDeck) return;
        const posMs = audio.currentTime * 1000;
        const durMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : 0;

        if (
          this.abLoop.enabled &&
          this.abLoop.startMs !== null &&
          this.abLoop.endMs !== null &&
          this.abLoop.endMs > this.abLoop.startMs + 250 &&
          posMs >= this.abLoop.endMs
        ) {
          audio.currentTime = this.abLoop.startMs / 1000;
        }

        if (
          this.crossfadeSec > 0 &&
          durMs > (this.crossfadeSec + 2) * 1000 &&
          !this.crossfadeStartedForTrack &&
          durMs - posMs <= this.crossfadeSec * 1000
        ) {
          this.crossfadeStartedForTrack = true;
          this.onAutoCrossfadeCb?.();
        }
        this.onTimeCb?.(audio.currentTime * 1000, durMs);
      });
      this.decks[idx] = audio;

      const ctx = this.ensureContext();
      if (ctx && this.preampNode) {
        try {
          const src = ctx.createMediaElementSource(audio);
          const g = ctx.createGain();
          g.gain.value = idx === this.activeDeck ? 1 : 0;
          src.connect(g);
          g.connect(this.preampNode);
          this.deckSources[idx] = src;
          this.deckGains[idx] = g;
        } catch {
          // Fallback without Web Audio graph
        }
      }
    }
    return this.decks[idx];
  }

  setCallbacks(onEnded: () => void, onTime: (posMs: number, durMs: number) => void, onAutoCrossfade?: () => void) {
    this.onEndedCb = onEnded;
    this.onTimeCb = onTime;
    this.onAutoCrossfadeCb = onAutoCrossfade ?? null;
  }

  setEqConfig(enabled: boolean, preampDb: number, gains: number[]): void {
    this.eqEnabled = enabled;
    this.eqPreampDb = Math.max(-12, Math.min(12, preampDb));
    this.eqGains = gains.slice(0, 10).map((g) => Math.max(-12, Math.min(12, g)));
    while (this.eqGains.length < 10) this.eqGains.push(0);
    this.applyEqToNodes();
  }

  private applyEqToNodes(): void {
    if (!this.ctx || !this.preampNode) return;
    const now = this.ctx.currentTime;
    const maxBoost = this.eqEnabled ? Math.max(0, ...this.eqGains) : 0;
    const autoHeadroomDb = maxBoost > 3 ? -(maxBoost - 3) * 0.45 : 0;
    const totalPreampDb = this.eqEnabled ? this.eqPreampDb + autoHeadroomDb : 0;
    this.preampNode.gain.setTargetAtTime(Math.pow(10, totalPreampDb / 20), now, 0.025);
    this.eqFilters.forEach((f, i) => f.gain.setTargetAtTime(this.eqEnabled ? (this.eqGains[i] ?? 0) : 0, now, 0.025));
  }

  setCrossfadeSeconds(sec: number): void {
    this.crossfadeSec = Math.max(0, Math.min(8, sec));
  }

  setAbLoop(startMs: number | null, endMs: number | null, enabled: boolean): void {
    this.abLoop = { startMs, endMs, enabled };
  }

  async createTracksFromFiles(
    files: FileList | File[],
    opts?: { folderId?: string | null; relativePaths?: string[] }
  ): Promise<{ tracks: Track[]; skipped: number }> {
    const list = Array.from(files);
    const tracks: Track[] = [];
    let skipped = 0;

    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (!file.type.startsWith('audio/') && !AUDIO_EXT_RE.test(file.name)) {
        skipped++;
        continue;
      }
      const url = URL.createObjectURL(file);
      const fallback = parseFileNameFallback(file.name.replace(/\.[^.]+$/, ''));
      const rel = opts?.relativePaths?.[i] || file.webkitRelativePath || file.name;
      tracks.push({
        id: localTrackIdFor(file, opts?.relativePaths?.[i]),
        uri: `local:track:${rel}`,
        name: fallback.title,
        artist: fallback.artist ?? 'Yerel Ses Dosyası',
        durationMs: 0,
        localUrl: url,
        isLocal: true,
        folderId: opts?.folderId ?? null,
        relativePath: rel,
      });
    }
    return { tracks, skipped };
  }

  async play(track: Track, volume = 0.72, useCrossfade = false): Promise<number> {
    if (!track.localUrl) throw new Error('Yerel ses adresi bulunamadı.');
    const seq = ++this.playSeq;
    const prevIdx = this.activeDeck;
    const nextIdx: 0 | 1 = useCrossfade && this.crossfadeSec > 0 ? (prevIdx === 0 ? 1 : 0) : prevIdx;

    const audio = this.ensureDeck(nextIdx);
    if (!audio) throw new Error('Tarayıcı ses motoru başlatılamadı.');
    if (this.ctx?.state === 'suspended') await this.ctx.resume().catch(() => {});

    const prevCrossfadeStarted = this.crossfadeStartedForTrack;
    this.crossfadeStartedForTrack = false;
    clearTimeout(this.fadeTimer);
    this.fadeTimer = undefined;
    if (this.activeUrls[nextIdx] !== track.localUrl) {
      audio.src = track.localUrl;
      this.activeUrls[nextIdx] = track.localUrl;
    } else {
      audio.currentTime = 0;
    }
    audio.volume = volumeToGain(volume);
    this.activeDeck = nextIdx;

    const prevAudio = this.decks[prevIdx];
    const prevGain = this.deckGains[prevIdx];
    const nextGain = this.deckGains[nextIdx];

    // Drop any in-flight crossfade curve so new gain automation cannot throw NotSupportedError.
    if (this.ctx) {
      const t = this.ctx.currentTime;
      for (const g of [prevGain, nextGain]) {
        if (!g) continue;
        if (typeof g.gain.cancelAndHoldAtTime === 'function') {
          g.gain.cancelAndHoldAtTime(t);
        } else {
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(g.gain.value, t);
        }
      }
    }

    if (useCrossfade && this.crossfadeSec > 0 && prevIdx !== nextIdx && this.ctx && prevGain && nextGain) {
      const now = this.ctx.currentTime;
      const dur = this.crossfadeSec;
      const steps = 16;
      const curveOut = new Float32Array(steps);
      const curveIn = new Float32Array(steps);
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        curveOut[i] = Math.cos(t * Math.PI * 0.5);
        curveIn[i] = Math.sin(t * Math.PI * 0.5);
      }
      prevGain.gain.cancelScheduledValues(now);
      nextGain.gain.cancelScheduledValues(now);
      prevGain.gain.setValueCurveAtTime(curveOut, now, dur);
      nextGain.gain.setValueCurveAtTime(curveIn, now, dur);
      try {
        await audio.play();
      } catch (err) {
        // Araya yeni play() girdiyse geri alma yapma.
        if (seq !== this.playSeq) throw err;
        // Crossfade iptali: eski deste dön, kazançları eski haline getir.
        this.crossfadeStartedForTrack = prevCrossfadeStarted;
        this.activeDeck = prevIdx;
        audio.pause();
        const t = this.ctx.currentTime;
        prevGain.gain.cancelScheduledValues(t);
        nextGain.gain.cancelScheduledValues(t);
        prevGain.gain.setValueAtTime(1, t);
        nextGain.gain.setValueAtTime(0, t);
        throw err;
      }
      this.fadeTimer = window.setTimeout(() => {
        this.fadeTimer = undefined;
        if (this.activeDeck !== prevIdx) prevAudio?.pause();
      }, dur * 1000 + 80);
    } else {
      if (prevIdx !== nextIdx) prevAudio?.pause();
      // A cleared fade timer must not leave the other deck playing.
      this.decks[nextIdx === 0 ? 1 : 0]?.pause();
      if (this.ctx && nextGain) nextGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.015);
      try {
        await audio.play();
      } catch (err) {
        if (seq !== this.playSeq) throw err;
        this.crossfadeStartedForTrack = prevCrossfadeStarted;
        this.activeDeck = prevIdx;
        throw err;
      }
    }
    return Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : track.durationMs;
  }

  /** Herhangi bir deste şu an çalıyor mu (crossfade iptalinde eski deste için). */
  isPlaying(): boolean {
    return this.decks.some((d) => Boolean(d) && !d!.paused);
  }

  pause(): void {
    this.decks[0]?.pause();
    this.decks[1]?.pause();
  }

  async resume(): Promise<void> {
    const audio = this.decks[this.activeDeck];
    if (!audio) return;
    if (this.ctx?.state === 'suspended') await this.ctx.resume().catch(() => {});
    await audio.play();
  }

  seek(positionMs: number): void {
    const audio = this.decks[this.activeDeck];
    if (audio) audio.currentTime = Math.max(0, positionMs / 1000);
  }

  setVolume(volume: number): void {
    const v = volumeToGain(volume);
    if (this.decks[0]) this.decks[0].volume = v;
    if (this.decks[1]) this.decks[1].volume = v;
  }

  isSinkIdSupported(): boolean {
    const ctx = this.ensureContext();
    return Boolean(ctx && 'setSinkId' in ctx && typeof (ctx as unknown as { setSinkId?: unknown }).setSinkId === 'function');
  }

  async listOutputDevices(): Promise<MediaDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
    const list = await navigator.mediaDevices.enumerateDevices();
    return list.filter((d) => d.kind === 'audiooutput');
  }

  async setOutputDevice(sinkId: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !('setSinkId' in ctx)) return false;
    try {
      await (ctx as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId(sinkId);
      return true;
    } catch {
      return false;
    }
  }

  sampleFftFrame(): RhythmFrame | null {
    const audio = this.decks[this.activeDeck];
    if (!this.analyser || !this.freqData || !audio || audio.paused) return null;
    this.analyser.getByteFrequencyData(this.freqData);
    const bands = new Array<number>(32);
    let bass = 0;
    let mid = 0;
    let treble = 0;
    const len = Math.min(32, this.freqData.length);
    for (let i = 0; i < 32; i++) {
      const v = i < len ? this.freqData[i] / 255 : 0;
      bands[i] = v;
      if (i < 8) bass += v;
      else if (i < 20) mid += v;
      else treble += v;
    }
    bass /= 8;
    mid /= 12;
    treble /= 12;
    return { bass, mid, treble, energy: bass * 0.5 + mid * 0.35 + treble * 0.15, bands };
  }

  revokeTracks(tracks: Track[]): void {
    for (const t of tracks) {
      if (t.localUrl) URL.revokeObjectURL(t.localUrl);
    }
  }
}

export const localAudioEngine = new LocalAudioEngine();
