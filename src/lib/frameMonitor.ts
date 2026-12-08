export class FpsWindow {
  private readonly windowMs: number;
  private readonly warmupMs: number;
  private warmupEnd = 0;
  private windowStart = -1;
  private frames = 0;

  constructor(opts: { windowMs?: number; warmupMs?: number } = {}) {
    this.windowMs = opts.windowMs ?? 5000;
    this.warmupMs = opts.warmupMs ?? 6000;
  }

  reset(nowMs: number): void {
    this.warmupEnd = nowMs + this.warmupMs;
    this.windowStart = -1;
    this.frames = 0;
  }

  addFrame(nowMs: number): number | null {
    if (nowMs < this.warmupEnd) return null;
    if (this.windowStart < 0) {
      this.windowStart = nowMs;
      this.frames = 0;
      return null;
    }
    this.frames += 1;
    const elapsed = nowMs - this.windowStart;
    if (elapsed < this.windowMs) return null;
    const fps = (this.frames * 1000) / elapsed;
    this.windowStart = nowMs;
    this.frames = 0;
    return fps;
  }
}

export function startFrameMonitor(opts: { minFps?: number; onLow: (fps: number) => void }): () => void {
  const minFps = opts.minFps ?? 45;
  const win = new FpsWindow();
  let rafId = 0;
  let stopped = false;

  const tick = (now: number) => {
    if (stopped) return;
    if (document.visibilityState !== 'hidden') {
      const fps = win.addFrame(now);
      if (fps !== null && fps < minFps) {
        stop();
        opts.onLow(fps);
        return;
      }
    }
    rafId = requestAnimationFrame(tick);
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible') win.reset(performance.now());
  };

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  win.reset(performance.now());
  document.addEventListener('visibilitychange', onVisibility);
  rafId = requestAnimationFrame(tick);
  return stop;
}
