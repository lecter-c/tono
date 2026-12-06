import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRenderDpr, observeDisplayChanges, sizeCanvas } from './renderQuality';

afterEach(() => vi.unstubAllGlobals());
describe('resolution policy', () => {
  it('keeps native DPI and supersamples controls without oversampling the full screen', () => {
    expect(getRenderDpr('auto', 1, 'controls')).toBe(1.75);
    expect(getRenderDpr('auto', 1.5, 'canvas')).toBe(1.5);
    expect(getRenderDpr('sharp', 1, 'canvas')).toBe(2);
    expect(getRenderDpr('performance', 1.5, 'background')).toBe(1);
    expect(getRenderDpr('auto', 0, 'canvas')).toBe(1);
  });
  it('matches the backing store to fractional CSS size and updated DPR', () => {
    const canvas = document.createElement('canvas');
    const ctx = { setTransform: vi.fn() };
    sizeCanvas(canvas, ctx as any, 321.5, 120, 1.25);
    expect(canvas.width).toBe(402);
    expect(canvas.height).toBe(150);
    expect(ctx.setTransform).toHaveBeenLastCalledWith(402 / 321.5, 0, 0, 1.25, 0, 0);
    sizeCanvas(canvas, ctx as any, 321.5, 120, 1.5);
    expect(canvas.width).toBe(482);
  });
  it('rearms DPR media queries and cleans up old display listeners', () => {
    const queries: Array<{ addEventListener: ReturnType<typeof vi.fn>; removeEventListener: ReturnType<typeof vi.fn> }> = [];
    vi.stubGlobal('matchMedia', vi.fn(() => {
      const query = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
      queries.push(query); return query;
    }));
    const changed = vi.fn();
    const cleanup = observeDisplayChanges(changed);
    const handler = queries[0].addEventListener.mock.calls[0][1];
    handler();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(queries[0].removeEventListener).toHaveBeenCalled();
    expect(queries).toHaveLength(2);
    cleanup();
    expect(queries[1].removeEventListener).toHaveBeenCalled();
    window.dispatchEvent(new Event('resize'));
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
