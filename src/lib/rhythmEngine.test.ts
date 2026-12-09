import { describe, it, expect, vi } from 'vitest';
import { sampleRhythmFrame } from './rhythmEngine';
import { localAudioEngine } from './localAudioEngine';

describe('rhythmEngine', () => {
  it('returns active non-zero energy and 32 normalized bands when playing', () => {
    const frame = sampleRhythmFrame(2.5, true, 'track-123');
    expect(frame.bands).toHaveLength(32);
    expect(frame.bass).toBeGreaterThan(0);
    expect(frame.energy).toBeGreaterThan(0);
    for (const v of frame.bands) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('uses real FFT for local- and native: tracks but not for remote ones', () => {
    const fake = { bass: 0.9, mid: 0.8, treble: 0.7, energy: 0.85, bands: new Array<number>(32).fill(0.5) };
    const spy = vi.spyOn(localAudioEngine, 'sampleFftFrame').mockReturnValue(fake);
    expect(sampleRhythmFrame(1, true, 'local-abc')).toBe(fake);
    expect(sampleRhythmFrame(1, true, 'native:f1:a/b.mp3')).toBe(fake);
    expect(sampleRhythmFrame(1, true, 'spotify-xyz')).not.toBe(fake);
    expect(sampleRhythmFrame(1, false, 'native:f1:a/b.mp3')).not.toBe(fake);
    spy.mockRestore();
  });

  it('returns near-zero idle energy when paused', () => {
    const frame = sampleRhythmFrame(2.5, false, 'track-123');
    expect(frame.bass).toBeLessThan(0.05);
    expect(frame.energy).toBeLessThan(0.05);
  });
});
