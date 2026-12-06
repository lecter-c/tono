export type RenderQuality = 'auto' | 'sharp' | 'performance';
export type RenderLayer = 'controls' | 'canvas' | 'background';

export function getRenderDpr(quality: RenderQuality, nativeDpr: number, layer: RenderLayer): number {
  const dpr = Number.isFinite(nativeDpr) && nativeDpr > 0 ? nativeDpr : 1;
  if (quality === 'performance') return layer === 'background' ? 1 : Math.min(1.5, Math.max(1, dpr));
  if (quality === 'sharp') return Math.min(2.5, Math.max(layer === 'background' ? 1.5 : 2, dpr));
  return Math.min(layer === 'background' ? 1.5 : 2.5, Math.max(layer === 'controls' ? 1.75 : 1, dpr));
}

export function sizeCanvas(canvas: HTMLCanvasElement, ctx: Pick<CanvasRenderingContext2D, 'setTransform'>, width: number, height: number, dpr: number): void {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
}

/** A media query must be replaced after each monitor/zoom DPI change. */
export function observeDisplayChanges(onChange: () => void): () => void {
  let media: MediaQueryList | undefined;
  const onDprChange = () => { watch(); onChange(); };
  const watch = () => {
    media?.removeEventListener?.('change', onDprChange);
    media = window.matchMedia?.(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    media?.addEventListener?.('change', onDprChange);
  };
  watch();
  window.addEventListener('resize', onChange, { passive: true });
  return () => {
    media?.removeEventListener?.('change', onDprChange);
    window.removeEventListener('resize', onChange);
  };
}
