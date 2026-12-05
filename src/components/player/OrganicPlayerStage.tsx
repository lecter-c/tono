import { useEffect, useRef } from 'react';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { PlayerEngineStyle } from '../../types/theme';
import { OrganicControlsBar } from './OrganicControlsBar';
import { hexToRgb, type RippleImpulse } from './organicRenderersA';
import { renderOrganicPlayerSurface } from './organicRenderersB';

export function OrganicPlayerStage({ styleMode }: { styleMode: Exclude<PlayerEngineStyle, 'mechanical'> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const pressRef = useRef(0);
  const ripplesRef = useRef<RippleImpulse[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = canvas.clientWidth || 540;
    let h = canvas.clientHeight || 116;

    const resize = () => {
      w = canvas.clientWidth || 540;
      h = canvas.clientHeight || 116;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let raf = 0;
    let lastNow = performance.now();
    const start = lastNow;

    const tick = (now: number) => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const t = reduced ? 0.5 : (now - start) / 1000;
      pressRef.current = Math.max(0, pressRef.current - dt * 2.8);
      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, age: r.age + dt }))
        .filter((r) => r.age < 1.4);

      const pb = usePlayerStore.getState().playback;
      const { colors, controls3D, glow } = useThemeStore.getState().theme;
      const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

      ctx.clearRect(0, 0, w, h);
      renderOrganicPlayerSurface(styleMode, {
        ctx,
        w,
        h,
        t,
        isPlaying: pb.isPlaying,
        intensity: controls3D.organicIntensity,
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        pressImpulse: pressRef.current,
        ripples: ripplesRef.current,
        frame,
        c1: hexToRgb(glow.enabled ? glow.color : colors.accent),
        c2: hexToRgb(colors.accentSecondary),
      });
      if (!reduced) raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden && !raf && !reduced) {
        lastNow = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
    };
  }, [styleMode]);

  const spawnImpulse = (cx?: number, cy?: number) => {
    pressRef.current = 1;
    const rect = canvasRef.current?.getBoundingClientRect();
    const rx = rect && cx !== undefined && rect.width > 0 ? (cx - rect.left) / rect.width : 0.5;
    const ry = rect && cy !== undefined && rect.height > 0 ? (cy - rect.top) / rect.height : 0.5;
    ripplesRef.current.push({ x: rx, y: ry, age: 0 });
    if (ripplesRef.current.length > 6) ripplesRef.current.shift();
  };

  return (
    <div
      data-testid="organic-player-stage"
      data-player-style={styleMode}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerRef.current.x = (e.clientX - rect.left) / rect.width;
          pointerRef.current.y = (e.clientY - rect.top) / rect.height;
        }
      }}
      onPointerDown={(e) => spawnImpulse(e.clientX, e.clientY)}
      className="relative flex h-[116px] w-full max-w-[680px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--color-border)]/70 bg-[var(--color-bg)]/40 select-none"
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
      <OrganicControlsBar onPulse={() => spawnImpulse()} />
    </div>
  );
}
