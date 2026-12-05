import { useEffect, useRef } from 'react';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

export type InteractiveBgMode = 'threads' | 'magnetGrid' | 'constellation' | 'fluidTrail';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 56,
      parseInt(clean[1] + clean[1], 16) || 189,
      parseInt(clean[2] + clean[2], 16) || 248,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 56,
      parseInt(clean.slice(2, 4), 16) || 189,
      parseInt(clean.slice(4, 6), 16) || 248,
    ];
  }
  return [56, 189, 248];
}

export function InteractiveCanvasBackground({ mode }: { mode: InteractiveBgMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const pointer = { x: width * 0.5, y: height * 0.5, tx: width * 0.5, ty: height * 0.5, active: false };
    const ripples: Array<{ x: number; y: number; r: number; alpha: number }> = [];
    const trail: Array<{ x: number; y: number; vx: number; vy: number; life: number; size: number }> = [];

    // Constellation nodes
    const nodeCount = 72;
    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      x: ((Math.sin(i * 19.19) * 43758.5453) % 1 + 1) % 1 * width,
      y: ((Math.sin(i * 73.13) * 24634.6345) % 1 + 1) % 1 * height,
      vx: (Math.sin(i * 3.7) * 0.45),
      vy: (Math.cos(i * 5.3) * 0.45),
      size: 1.5 + (i % 3) * 0.75,
    }));

    const onMove = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.active = true;
      if (mode === 'fluidTrail') {
        for (let i = 0; i < 2; i++) {
          trail.push({
            x: e.clientX + (Math.random() - 0.5) * 10,
            y: e.clientY + (Math.random() - 0.5) * 10,
            vx: (e.movementX || 0) * 0.08 + (Math.random() - 0.5) * 0.8,
            vy: (e.movementY || 0) * 0.08 + (Math.random() - 0.5) * 0.8,
            life: 1,
            size: 18 + Math.random() * 26,
          });
        }
        if (trail.length > 90) trail.splice(0, trail.length - 90);
      }
    };

    const onDown = (e: PointerEvent) => {
      ripples.push({ x: e.clientX, y: e.clientY, r: 8, alpha: 0.85 });
      if (ripples.length > 6) ripples.shift();
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });

    let rafId = 0;
    let time = 0;

    const render = () => {
      const pb = usePlayerStore.getState().playback;
      const isPlaying = pb.isPlaying;
      const { glow, colors } = useThemeStore.getState().theme;
      const accentHex = glow.enabled ? glow.color : colors.accent;
      const [r, g, b] = hexToRgb(accentHex);

      time += isPlaying ? 0.022 : 0.01;
      const rhythm = sampleRhythmFrame(time * 2.2, isPlaying, pb.currentTrack?.id ?? null);
      const beatBoost = 1 + rhythm.bass * 0.55;
      pointer.x += (pointer.tx - pointer.x) * 0.14;
      pointer.y += (pointer.ty - pointer.y) * 0.14;

      ctx.clearRect(0, 0, width, height);

      // Update & draw subtle click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 7.5;
        rp.alpha *= 0.94;
        if (rp.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(rp.alpha * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (mode === 'threads') {
        const lineCount = 16;
        const segments = 56;
        for (let l = 0; l < lineCount; l++) {
          const baseY = (height / (lineCount + 1)) * (l + 1);
          const distToMouseY = Math.abs(baseY - pointer.y);
          const closeness = Math.max(0, 1 - distToMouseY / 260);
          const alpha = 0.14 + closeness * 0.45;

          ctx.beginPath();
          for (let s = 0; s <= segments; s++) {
            const x = (width / segments) * s;
            const dx = x - pointer.x;
            const dy = baseY - pointer.y;
            const d = Math.hypot(dx, dy);
            const pull = Math.max(0, 1 - d / 260);
            const bend = pull * pull * (dy >= 0 ? 48 : -48);
            const wave =
              Math.sin(x * 0.005 + time * 1.4 + l * 0.45) * (14 + closeness * 16) * beatBoost +
              Math.cos(x * 0.011 - time + l * 0.25) * 6 * beatBoost;
            const y = baseY + wave + bend;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1 + closeness * 1.4;
          ctx.stroke();
        }
      } else if (mode === 'magnetGrid') {
        const spacing = 44;
        const cols = Math.ceil(width / spacing);
        const rows = Math.ceil(height / spacing);
        const halfLen = 11;

        for (let row = 0; row <= rows; row++) {
          for (let col = 0; col <= cols; col++) {
            const cx = col * spacing + spacing * 0.5;
            const cy = row * spacing + spacing * 0.5;
            const dx = pointer.x - cx;
            const dy = pointer.y - cy;
            const dist = Math.hypot(dx, dy);
            const proximity = Math.max(0, 1 - dist / 290);
            const angle = Math.atan2(dy, dx) + Math.sin(time + col * 0.2 + row * 0.2) * (1 - proximity) * 0.35;
            const len = halfLen * (0.65 + proximity * 0.75) * (0.9 + rhythm.bass * 0.35);

            ctx.beginPath();
            ctx.moveTo(cx - Math.cos(angle) * len, cy - Math.sin(angle) * len);
            ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.14 + proximity * 0.72).toFixed(3)})`;
            ctx.lineWidth = 1.2 + proximity * 1.4;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }
      } else if (mode === 'constellation') {
        // Spotlight glow under mouse
        const grad = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 280);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.16)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        const speed = isPlaying ? 1.35 : 0.7;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          n.x += n.vx * speed;
          n.y += n.vy * speed;
          if (n.x < 0) n.x = width;
          if (n.x > width) n.x = 0;
          if (n.y < 0) n.y = height;
          if (n.y > height) n.y = 0;

          const mdx = pointer.x - n.x;
          const mdy = pointer.y - n.y;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < 220 && mDist > 1) {
            // Orbit/repel gently so nodes NEVER clump up or empty the rest of the screen
            if (mDist < 85) {
              n.x -= (mdx / mDist) * 0.45;
              n.y -= (mdy / mDist) * 0.45;
            } else {
              n.x += (-mdy / mDist) * 0.25;
              n.y += (mdx / mDist) * 0.25;
            }
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${((1 - mDist / 220) * 0.55).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }

          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dist = Math.hypot(n.x - m.x, n.y - m.y);
            if (dist < 145) {
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
              ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${((1 - dist / 145) * 0.28).toFixed(3)})`;
              ctx.lineWidth = 0.85;
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${mDist < 220 ? 0.9 : 0.45})`;
          ctx.fill();
        }
      } else if (mode === 'fluidTrail') {
        // Continuous ambient drifting plasma orbs so the screen never goes empty when mouse is idle
        for (let k = 0; k < 4; k++) {
          const ax = width * (0.2 + k * 0.2) + Math.sin(time * (0.55 + k * 0.17) + k * 2.1) * width * 0.16;
          const ay = height * (0.35 + (k % 2) * 0.3) + Math.cos(time * (0.48 + k * 0.13) + k * 1.7) * height * 0.22;
          const rad = (170 + k * 28) * (0.9 + rhythm.bass * 0.3);
          const amb = ctx.createRadialGradient(ax, ay, 0, ax, ay, rad);
          amb.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.18)`);
          amb.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = amb;
          ctx.beginPath();
          ctx.arc(ax, ay, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ambient cursor aura
        const aura = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 260);
        aura.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.28)`);
        aura.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.08)`);
        aura.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, width, height);

        for (let i = trail.length - 1; i >= 0; i--) {
          const p = trail[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.life -= 0.018;
          p.size *= 1.015;
          if (p.life <= 0) {
            trail.splice(i, 1);
            continue;
          }
          const gBlob = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          gBlob.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(p.life * 0.34).toFixed(3)})`);
          gBlob.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = gBlob;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [mode]);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}
