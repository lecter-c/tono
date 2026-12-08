import { describe, it, expect } from 'vitest';
import { FpsWindow } from './frameMonitor';

function run(win: FpsWindow, start: number, frameMs: number, durationMs: number): number[] {
  const out: number[] = [];
  for (let t = start; t <= start + durationMs; t += frameMs) {
    const fps = win.addFrame(t);
    if (fps !== null) out.push(fps);
  }
  return out;
}

describe('FpsWindow', () => {
  it('returns null during warmup', () => {
    const win = new FpsWindow({ windowMs: 1000, warmupMs: 500 });
    win.reset(0);
    expect(run(win, 0, 1000 / 60, 450)).toEqual([]);
  });

  it('reports about 60 fps for a full window of 60 fps frames', () => {
    const win = new FpsWindow({ windowMs: 1000, warmupMs: 500 });
    win.reset(0);
    const res = run(win, 0, 1000 / 60, 2000);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0]).toBeGreaterThan(58);
    expect(res[0]).toBeLessThan(62);
  });

  it('reports about 30 fps for 30 fps frames', () => {
    const win = new FpsWindow({ windowMs: 1000, warmupMs: 500 });
    win.reset(0);
    const res = run(win, 0, 1000 / 30, 2000);
    expect(res[0]).toBeGreaterThan(28);
    expect(res[0]).toBeLessThan(32);
  });

  it('restarts warmup on reset', () => {
    const win = new FpsWindow({ windowMs: 1000, warmupMs: 500 });
    win.reset(0);
    expect(run(win, 0, 1000 / 60, 1800).length).toBeGreaterThan(0);
    win.reset(10_000);
    expect(run(win, 10_000, 1000 / 60, 450)).toEqual([]);
    expect(run(win, 10_500, 1000 / 60, 1800).length).toBeGreaterThan(0);
  });
});
