import type { RhythmFrame } from './rhythmEngine';
import type { Track } from '../types/spotify';

class LocalAudioEngine {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private activeUrl: string | null = null;
  private onEndedCb: (() => void) | null = null;
  private onTimeCb: ((posMs: number, durMs: number) => void) | null = null;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = 'metadata';
      this.audio.addEventListener('ended', () => this.onEndedCb?.());
      this.audio.addEventListener('timeupdate', () => {
        if (!this.audio) return;
        const dur = Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0;
        this.onTimeCb?.(this.audio.currentTime * 1000, dur);
      });
    }
    return this.audio;
  }

  private ensureAnalyser(audio: HTMLAudioElement): void {
    if (this.analyser || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.sourceNode = this.ctx.createMediaElementSource(audio);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    } catch {
      this.analyser = null;
    }
  }

  setCallbacks(onEnded: () => void, onTime: (posMs: number, durMs: number) => void) {
    this.onEndedCb = onEnded;
    this.onTimeCb = onTime;
  }

  async createTracksFromFiles(files: FileList | File[]): Promise<{ tracks: Track[]; skipped: number }> {
    const list = Array.from(files);
    const tracks: Track[] = [];
    let skipped = 0;

    for (const file of list) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(file.name)) {
        skipped++;
        continue;
      }
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      tracks.push({
        id: `local-${file.name}-${file.size}-${file.lastModified}`,
        uri: `local:track:${file.name}`,
        name: cleanName,
        artist: 'Yerel Ses Dosyası',
        durationMs: 0,
        localUrl: url,
      });
    }
    return { tracks, skipped };
  }

  async play(track: Track, volume = 0.72): Promise<number> {
    const audio = this.ensureAudio();
    if (!audio || !track.localUrl) throw new Error('Tarayıcı ses motoru başlatılamadı.');
    this.ensureAnalyser(audio);
    if (this.ctx?.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    if (this.activeUrl !== track.localUrl) {
      audio.src = track.localUrl;
      this.activeUrl = track.localUrl;
    }
    audio.volume = Math.max(0, Math.min(1, volume));
    await audio.play();
    return Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : track.durationMs;
  }

  pause(): void {
    this.audio?.pause();
  }

  async resume(): Promise<void> {
    if (!this.audio) return;
    if (this.ctx?.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    await this.audio.play();
  }

  seek(positionMs: number): void {
    if (!this.audio) return;
    this.audio.currentTime = Math.max(0, positionMs / 1000);
  }

  setVolume(volume: number): void {
    if (!this.audio) return;
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  sampleFftFrame(): RhythmFrame | null {
    if (!this.analyser || !this.freqData || !this.audio || this.audio.paused) return null;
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
    const energy = bass * 0.5 + mid * 0.35 + treble * 0.15;
    return { bass, mid, treble, energy, bands };
  }

  revokeTracks(tracks: Track[]): void {
    for (const t of tracks) {
      if (t.localUrl) URL.revokeObjectURL(t.localUrl);
    }
  }
}

export const localAudioEngine = new LocalAudioEngine();
