import { useEffect, useRef } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { sizeCanvas } from '../../lib/renderQuality';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { VisualizerStyle } from '../../types/theme';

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
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const t = (now - start) / 1000;
      const pb = usePlayerStore.getState().playback;
      const { glow, colors } = useThemeStore.getState().theme;
      const [r, g, b] = hexToRgb(glow.enabled ? glow.color : colors.accent);
      const [r2, g2, b2] = hexToRgb(colors.accentSecondary);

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

          const grad = ctx.createLinearGradient(x, y, x, y + bh);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
          grad.addColorStop(0.5, `rgba(${r2}, ${g2}, ${b2}, 0.62)`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.95)`);

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, barW / 2);
          ctx.fill();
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
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.88)`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Inner soft halo ring
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.28)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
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
          ctx.strokeStyle =
            layer === 0 ? `rgba(${r}, ${g}, ${b}, 0.9)` : `rgba(${r2}, ${g2}, ${b2}, 0.52)`;
          ctx.lineWidth = layer === 0 ? 2.2 : 1.4;
          ctx.stroke();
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
          ctx.strokeStyle =
            ring % 2 === 0
              ? `rgba(${r}, ${g}, ${b}, ${0.85 - ring * 0.1})`
              : `rgba(${r2}, ${g2}, ${b2}, ${0.82 - ring * 0.1})`;
          ctx.lineWidth = 2.4 - ring * 0.25;
          ctx.lineCap = 'round';
          ctx.stroke();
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
