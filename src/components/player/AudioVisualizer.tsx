import { useEffect, useRef } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { sizeCanvas } from '../../lib/renderQuality';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { VisualizerStyle } from '../../types/theme';

function readInk(): string {
  if (typeof window === 'undefined') return '#15120f';
  const cs = getComputedStyle(document.documentElement);
  return cs.getPropertyValue('--line').trim() || cs.getPropertyValue('--ink').trim() || '#15120f';
}

interface AudioVisualizerProps {
  styleMode?: VisualizerStyle;
  width?: number;
  height?: number;
}

export function AudioVisualizer({ styleMode, width, height = 150 }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dpr = useRenderDpr('canvas');
  const storeMode = useThemeStore((s) => s.theme.layout.visualizerStyle);
  const activeMode = styleMode ?? storeMode;

  useEffect(() => {
    if (activeMode === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = canvas.getBoundingClientRect().width || 560;
    let h = height;

    const resize = () => {
      w = canvas.getBoundingClientRect().width || 560;
      h = height;
      sizeCanvas(canvas, ctx, w, h, dpr);
    };
    resize();

    const smoothed = new Float32Array(32);
    let ink = readInk();
    let frameNo = 0;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const t = (now - start) / 1000;
      const pb = usePlayerStore.getState().playback;
      const { colors } = useThemeStore.getState().theme;
      const c1 = colors.accent;
      const c2 = colors.accentSecondary;
      if (frameNo++ % 90 === 0) ink = readInk();

      // Düz baskı renkleri: önce mürekkep dış çizgi, üstüne renk (parlama yok)
      const strokeInked = (color: string, width: number) => {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'butt';
        ctx.strokeStyle = ink;
        ctx.lineWidth = width + 4;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };

      const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);
      for (let i = 0; i < 32; i++) {
        smoothed[i] += (frame.bands[i] - smoothed[i]) * 0.22;
      }

      ctx.clearRect(0, 0, w, h);

      if (activeMode === 'bars') {
        const count = 32;
        const gap = 5;
        const barW = Math.max(4, (w - gap * (count - 1)) / count);
        const totalW = count * barW + (count - 1) * gap;
        const startX = (w - totalW) / 2;

        for (let i = 0; i < count; i++) {
          // Mirror symmetrically from center for a balanced studio look
          const mirrorIdx = Math.abs(i - 15.5) * 2;
          const v = smoothed[Math.min(31, Math.floor(mirrorIdx))];
          const bh = Math.max(4, v * (h - 16));
          const x = startX + i * (barW + gap);
          const y = (h - bh) / 2;

          ctx.fillStyle = i % 2 === 0 ? c1 : c2;
          ctx.fillRect(x, y, barW, bh);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, barW - 2, Math.max(1, bh - 2));
        }
      } else if (activeMode === 'halo') {
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.28 + frame.bass * 12;

        ctx.beginPath();
        const pts = 64;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const band = smoothed[i % 32];
          const rad = baseR + band * 26;
          const x = cx + Math.cos(a) * rad;
          const y = cy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        strokeInked(c1, 4);

        // İç halka: kesik mürekkep çizgi
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (activeMode === 'wave') {
        const midY = h / 2;
        for (let layer = 0; layer < 2; layer++) {
          ctx.beginPath();
          const steps = 80;
          for (let i = 0; i <= steps; i++) {
            const x = (w / steps) * i;
            const norm = i / steps;
            const env = Math.sin(norm * Math.PI);
            const band = smoothed[Math.min(31, Math.floor(norm * 31))];
            const y =
              midY +
              Math.sin(norm * 14 + t * (layer === 0 ? 4.2 : -3.1)) *
                env *
                (8 + band * (h * 0.36)) *
                (layer === 0 ? 1 : 0.6);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          strokeInked(layer === 0 ? c1 : c2, layer === 0 ? 4 : 3);
        }
      } else if (activeMode === 'orbitRings') {
        const cx = w / 2;
        const cy = h / 2;
        const maxR = Math.min(w, h) * 0.44;
        for (let ring = 0; ring < 5; ring++) {
          const band = smoothed[(ring * 5) % 32];
          const rad = maxR * (0.28 + ring * 0.16) + band * 12;
          const startA = t * (ring % 2 === 0 ? 0.7 : -0.55) + ring * 0.9;
          const span = Math.PI * (1.2 + band * 0.6);
          ctx.beginPath();
          ctx.arc(cx, cy, rad, startA, startA + span);
          strokeInked(ring % 2 === 0 ? c1 : c2, 4);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resize, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
    };
  }, [activeMode, height, width, dpr]);

  if (activeMode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="audio-visualizer"
      data-viz-style={activeMode}
      style={{
        height: `${height}px`,
        width: width ? `${width}px` : '100%',
      }}
      className={width ? 'max-w-full' : 'w-full max-w-2xl'}
    />
  );
}
