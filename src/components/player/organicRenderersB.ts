import type { PlayerEngineStyle } from '../../types/theme';
import { drawCloud, drawSmoke, drawWater, type OrganicRenderCtx } from './organicRenderersA';

export function drawInk(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, pointerX, pointerY, frame, c1, c2 } = p;
  const ribbons = 6;
  for (let i = 0; i < ribbons; i++) {
    ctx.beginPath();
    const yOff = h * (0.25 + (i / (ribbons - 1)) * 0.5);
    for (let x = 0; x <= w; x += 10) {
      const nx = x / w;
      const pull = Math.exp(-Math.pow((nx - pointerX) * 3.5, 2)) * (pointerY - 0.5) * 28;
      const y =
        yOff +
        Math.sin(nx * 6 + t * (isPlaying ? 2.2 : 0.45) + i * 0.9) * (10 + frame.mid * 14) * intensity +
        pull;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, 0.34)`
        : `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, 0.3)`;
    ctx.lineWidth = 10 - i * 0.8;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function drawJelly(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, pressImpulse, frame, c1, c2 } = p;
  const cx = w / 2;
  const cy = h / 2;
  const stretch = Math.sin(t * 3.2) * 3 * intensity + pressImpulse * 10;
  const blobs = [
    { x: cx - 108, y: cy, rx: 32 + stretch * 0.4, ry: 28 - stretch * 0.3, col: c2 },
    { x: cx, y: cy, rx: 48 + frame.bass * 10 * intensity + stretch * 0.6, ry: 40 - stretch * 0.4, col: c1 },
    { x: cx + 108, y: cy, rx: 32 + stretch * 0.4, ry: 28 - stretch * 0.3, col: c2 },
  ];

  ctx.strokeStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, 0.28)`;
  ctx.lineWidth = isPlaying ? 18 + frame.mid * 8 : 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 108, cy);
  ctx.lineTo(cx + 108, cy);
  ctx.stroke();

  for (const b of blobs) {
    const grad = ctx.createRadialGradient(b.x, b.y - 8, 4, b.x, b.y, b.rx * 1.15);
    grad.addColorStop(0, `rgba(${b.col[0]}, ${b.col[1]}, ${b.col[2]}, 0.55)`);
    grad.addColorStop(1, `rgba(${b.col[0]}, ${b.col[1]}, ${b.col[2]}, 0.08)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, Math.max(12, b.rx), Math.max(12, b.ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLiquidGlass(p: OrganicRenderCtx) {
  const { ctx, w, h, t, isPlaying, intensity, pointerX, pointerY, frame, c1, c2 } = p;
  const lx = w * (0.35 + pointerX * 0.3);
  const ly = h * (0.35 + pointerY * 0.3);
  const lensW = Math.min(w * 0.72, 420);
  const lensH = h * 0.76;

  const g1 = ctx.createRadialGradient(lx - 40, ly, 6, lx, ly, lensW * 0.55);
  g1.addColorStop(0, `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${0.32 * intensity})`);
  g1.addColorStop(0.55, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${0.22 * intensity})`);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect((w - lensW) / 2, (h - lensH) / 2, lensW, lensH, lensH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  const rim = ctx.createLinearGradient(0, 0, w, h);
  const pulse = isPlaying ? 0.55 + frame.energy * 0.35 : 0.35;
  rim.addColorStop(0, `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${pulse})`);
  rim.addColorStop(0.5 + 0.2 * Math.sin(t), 'rgba(255, 255, 255, 0.45)');
  rim.addColorStop(1, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${pulse})`);
  ctx.strokeStyle = rim;
  ctx.stroke();
  ctx.restore();
}

export function renderOrganicPlayerSurface(
  style: Exclude<PlayerEngineStyle, 'mechanical'>,
  p: OrganicRenderCtx
) {
  switch (style) {
    case 'water':
      return drawWater(p);
    case 'smoke':
      return drawSmoke(p);
    case 'cloud':
      return drawCloud(p);
    case 'ink':
      return drawInk(p);
    case 'jelly':
      return drawJelly(p);
    case 'liquidGlass':
      return drawLiquidGlass(p);
  }
}
