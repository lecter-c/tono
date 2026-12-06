import { describe, it, expect } from 'vitest';
import { computeZenVisualizerDimensions } from './zenLayoutMath';

describe('computeZenVisualizerDimensions', () => {
  it('scales up naturally on large displays compared to fixed 210px', () => {
    const stage1080 = computeZenVisualizerDimensions(760, 620, 'stage', 1);
    expect(stage1080.baseHeight).toBeGreaterThan(320);
    expect(stage1080.height).toBeGreaterThan(320);
    expect(stage1080.atScreenLimit).toBe(false);

    const stageScaled = computeZenVisualizerDimensions(760, 620, 'stage', 1.4);
    expect(stageScaled.height).toBeGreaterThan(stage1080.height);
  });

  it('clamps to safe viewport bounds on narrow/short screens and flags atScreenLimit', () => {
    const tight = computeZenVisualizerDimensions(360, 260, 'stage', 1.75);
    expect(tight.width).toBeLessThanOrEqual(348);
    expect(tight.height).toBeLessThanOrEqual(248);
    expect(tight.atScreenLimit).toBe(true);
  });
});
