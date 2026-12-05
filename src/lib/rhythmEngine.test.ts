import { describe, it, expect } from 'vitest';
import { sampleRhythmFrame } from './rhythmEngine';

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

  it('returns near-zero idle energy when paused', () => {
    const frame = sampleRhythmFrame(2.5, false, 'track-123');
    expect(frame.bass).toBeLessThan(0.05);
    expect(frame.energy).toBeLessThan(0.05);
  });
});
