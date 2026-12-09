import { useEffect, useRef } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { sizeCanvas } from '../../lib/renderQuality';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

// 4x4 Bayer ordered dithering threshold matrix (0..15)
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 56,
      parseInt(clean.slice(2, 4), 16) || 189,
      parseInt(clean.slice(4, 6), 16) || 248,
    ];
  }
  return [56, 189, 248];
}

export function DitherOledCanvas({
  width,
  height = 140,
  pixelSize = 4,
  className = '',
}: {
  width?: number;
  height?: number;
  pixelSize?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dpr = useRenderDpr('canvas');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cols = 64;
    let rows = 32;
    let width = canvas.clientWidth || 260;

    const resize = () => {
      width = canvas.clientWidth || 260;
      cols = Math.max(24, Math.floor(width / pixelSize));
      rows = Math.max(12, Math.floor(height / pixelSize));
      const targetW = Math.max(1, Math.round(Math.max(1, width) * dpr));
      const targetH = Math.max(1, Math.round(Math.max(1, height) * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        sizeCanvas(canvas, ctx, width, height, dpr);
        ctx.imageSmoothingEnabled = false;
        // Resizing clears the bitmap; in reduced-motion mode no loop will repaint it.
        if (reduced) redrawStatic?.();
      }
    };
    let redrawStatic: (() => void) | null = null;
    resize();

    let raf = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      const t = reduced ? 0.5 : (now - start) / 1000;
      const pb = usePlayerStore.getState().playback;
      const { colors, glow } = useThemeStore.getState().theme;
      const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

      const [r1, g1, b1] = hexToRgb(glow.enabled ? glow.color : colors.accent);
      const [r2, g2, b2] = hexToRgb(colors.accentSecondary);

      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, width, height);

      const speed = pb.isPlaying ? 1.8 + frame.mid * 1.4 : 0.35;

      for (let y = 0; y < rows; y++) {
        const ny = y / rows;
        for (let x = 0; x < cols; x++) {
          const nx = x / cols;
          const wave =
            0.5 +
            0.28 * Math.sin(nx * 7.5 + t * speed + Math.cos(ny * 4.5 - t * 0.8)) +
            0.22 * Math.cos(ny * 6.0 - t * speed * 0.7 + frame.bass * 2.2);
          const threshold = (BAYER_4X4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

          if (wave > threshold) {
            const blend = nx * 0.65 + (1 - ny) * 0.35;
            const r = Math.round(r1 + (r2 - r1) * blend);
            const g = Math.round(g1 + (g2 - g1) * blend);
            const b = Math.round(b1 + (b2 - b1) * blend);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize - 1, pixelSize - 1);
          }
        }
      }

      if (!reduced) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    redrawStatic = () => renderFrame(performance.now());

    const onVisibility = () => {
      if (!document.hidden && !raf && !reduced) {
        raf = requestAnimationFrame(renderFrame);
      }
    };
    raf = requestAnimationFrame(renderFrame);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resize, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
    };
  }, [height, pixelSize, width, dpr]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="dither-oled-canvas"
      style={{
        height: `${height}px`,
        width: width ? `${width}px` : '100%',
      }}
      className={`max-w-full rounded-lg border border-[var(--color-border)] bg-[#05070c] ${className}`}
    />
  );
}
