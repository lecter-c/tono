import type { RhythmFrame } from '../../lib/rhythmEngine';

export interface RippleImpulse {
  x: number;
  y: number;
  age: number;
}

export interface OrganicRenderCtx {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  t: number;
  isPlaying: boolean;
  intensity: number;
  pointerX: number;
  pointerY: number;
  pressImpulse: number;
  ripples: RippleImpulse[];
  frame: RhythmFrame;
  c1: [number, number, number];
  c2: [number, number, number];
}

export function hexToRgb(hex: string): [number, number, number] {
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

export function drawWater(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, ripples, frame, c1, c2 } = p;
  const speed = (isPlaying ? 2.1 + frame.bass * 1.4 : 0.45) * intensity;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, 0.08)`);
  bg.addColorStop(1, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, 0.09)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let layer = 0; layer < 4; layer++) {
    ctx.beginPath();
    const baseY = h * (0.34 + layer * 0.14);
    for (let x = 0; x <= w; x += 8) {
      const nx = x / w;
      const y =
        baseY +
        Math.sin(nx * 9 + t * speed + layer * 1.4) * (4 + frame.bass * 7) * intensity +
        Math.cos(nx * 15 - t * speed * 0.7) * 2.5 * intensity;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      layer % 2 === 0
        ? `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${0.22 + frame.mid * 0.25})`
        : `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${0.18 + frame.treble * 0.22})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  for (const r of ripples) {
    const rad = r.age * 165 * intensity;
    const alpha = Math.max(0, 1 - r.age / 1.4) * 0.55;
    ctx.beginPath();
    ctx.arc(r.x * w, r.y * h, rad, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawSmoke(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, frame, c1, c2 } = p;
  const cx = w / 2;
  const cy = h / 2;
  const baseR = Math.min(w, h) * 0.36;
  const spd = isPlaying ? 1.2 + frame.energy * 1.2 : 0.25;

  for (let puff = 0; puff < 18; puff++) {
    const a = (puff / 18) * Math.PI * 2 + t * spd * 0.45;
    const wobble = Math.sin(t * 1.8 + puff * 1.3) * 7 * intensity;
    const px = cx + Math.cos(a) * (baseR + wobble);
    const py = cy + Math.sin(a) * (baseR * 0.78 + wobble * 0.5);
    const r = (22 + frame.bass * 16) * intensity;
    const blend = 0.5 + 0.5 * Math.sin(a + t);
    const cr = Math.round(c1[0] + (c2[0] - c1[0]) * blend);
    const cg = Math.round(c1[1] + (c2[1] - c1[1]) * blend);
    const cb = Math.round(c1[2] + (c2[2] - c1[2]) * blend);

    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${isPlaying ? 0.28 : 0.14})`);
    grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCloud(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, pressImpulse, frame, c1, c2 } = p;
  const cx = w / 2;
  const cy = h / 2;
  const squish = 1 - pressImpulse * 0.14;
  const lobes = [
    [-0.24, 0.04, 0.34],
    [-0.11, -0.1, 0.42],
    [0.0, -0.14, 0.48],
    [0.12, -0.09, 0.41],
    [0.24, 0.04, 0.33],
    [0.0, 0.08, 0.44],
  ];

  for (let i = 0; i < lobes.length; i++) {
    const [ox, oy, radRatio] = lobes[i];
    const driftX = Math.sin(t * (isPlaying ? 1.1 : 0.35) + i * 1.1) * 5 * intensity;
    const driftY = Math.cos(t * (isPlaying ? 0.9 : 0.3) + i * 0.9) * 3.5 * intensity;
    const lx = cx + ox * w * 0.65 + driftX;
    const ly = cy + oy * h * squish + driftY;
    const r = Math.min(w, h) * radRatio * (0.95 + frame.bass * 0.14 * intensity);

    const grad = ctx.createRadialGradient(lx, ly - r * 0.2, r * 0.1, lx, ly, r);
    grad.addColorStop(0, `rgba(248, 250, 252, ${0.26 * intensity})`);
    grad.addColorStop(0.55, `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${0.2 * intensity})`);
    grad.addColorStop(1, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
