import { useEffect, useState, type CSSProperties } from 'react';
import type { PaperBackgroundMode } from '../../types/theme';

/** Sekme görünmezken animasyonları durdurmak için. */
function usePageHidden(): boolean {
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return hidden;
}

/** Deterministik PRNG: aynı mod her açılışta aynı lekeleri/parçaları üretir. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(2);

/**
 * Yırtık kenarlı şerit (viewBox 0 0 100 100): düz kenar ekran kenarına yaslanır, yalnız iç kenar tırtıklıdır.
 * 'right' = sol ekran kenarındaki şerit (iç kenar sağda), 'left' = sağ ekran kenarındaki şerit,
 * 'top' = alt ekran kenarındaki şerit (iç kenar üstte), 'diag' = sağ üst köşe parçası.
 */
function tornPath(seed: number, edge: 'right' | 'left' | 'top' | 'diag'): string {
  const rnd = mulberry32(seed);
  const pts: string[] = [];
  if (edge === 'right') {
    pts.push('0,0');
    for (let y = 0; y <= 100; y += 3) pts.push(`${f(58 + rnd() * 42)},${y}`);
    pts.push('0,100');
  } else if (edge === 'left') {
    pts.push('100,0');
    for (let y = 0; y <= 100; y += 3) pts.push(`${f(rnd() * 42)},${y}`);
    pts.push('100,100');
  } else if (edge === 'top') {
    pts.push('0,100');
    for (let x = 0; x <= 100; x += 2) pts.push(`${x},${f(rnd() * 42)}`);
    pts.push('100,100');
  } else {
    pts.push('100,0');
    for (let t = 0; t <= 10; t++) pts.push(`${f(100 - t * 9 - rnd() * 10)},${f(t * 10 - rnd() * 8 + 6)}`);
    pts.push('100,100');
  }
  return `M${pts.join(' L')} Z`;
}

function TornLayers() {
  return (
    <div className="pb-torn" aria-hidden="true">
      {(
        [
          ['a', 'right', 11],
          ['b', 'top', 23],
          ['c', 'diag', 37],
          ['d', 'left', 53],
        ] as const
      ).map(([id, edge, seed]) => (
        <svg key={id} className={`pb-sheet pb-sheet--${id}`} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={tornPath(seed, edge)} vectorEffect="non-scaling-stroke" />
        </svg>
      ))}
    </div>
  );
}

/** Bir köşe için mürekkep lekesi: ana leke, sıçrayan damlalar ve akan iki damla. */
function splatterShapes(seed: number) {
  const rnd = mulberry32(seed);
  const blobs: Array<{ cx: number; cy: number; r: number }> = [{ cx: 36, cy: 34, r: 54 }];
  for (let i = 0; i < 5; i++) blobs.push({ cx: 20 + rnd() * 90, cy: 20 + rnd() * 90, r: 14 + rnd() * 20 });
  const drops = Array.from({ length: 9 }, () => ({ cx: 60 + rnd() * 190, cy: 40 + rnd() * 190, r: 2 + rnd() * 7 }));
  const drips = [0, 1].map((i) => ({ x: 28 + i * 44 + rnd() * 10, w: 7 + rnd() * 5, h: 70 + rnd() * 80 }));
  return { blobs, drops, drips };
}

function InkSplatter() {
  const corners: Array<{ id: string; seed: number; style: CSSProperties }> = [
    { id: 'tl', seed: 5, style: { top: 0, left: 0, transform: 'scale(0.5)', transformOrigin: 'top left' } },
    { id: 'br', seed: 9, style: { bottom: 0, right: 0, transform: 'rotate(180deg)' } },
    { id: 'tr', seed: 14, style: { top: 0, right: 0, transform: 'scaleX(-1) scale(0.7)', transformOrigin: 'top right' } },
    { id: 'bl', seed: 21, style: { bottom: 0, left: 0, transform: 'scaleY(-1) scale(0.5)', transformOrigin: 'bottom left' } },
    { id: 'mr', seed: 31, style: { top: '22%', right: 0, transform: 'scaleX(-1) scale(0.8)', transformOrigin: 'top right' } },
  ];
  return (
    <div className="pb-ink" aria-hidden="true">
      {corners.map((c) => {
        const { blobs, drops, drips } = splatterShapes(c.seed);
        return (
          <svg key={c.id} className="pb-splat" width="300" height="300" viewBox="0 0 300 300" style={c.style}>
            {blobs.map((b, i) => (
              <circle key={`b${i}`} cx={f(b.cx)} cy={f(b.cy)} r={f(b.r)} />
            ))}
            {drips.map((d, i) => (
              <rect key={`d${i}`} x={f(d.x)} y="30" width={f(d.w)} height={f(d.h)} rx={f(d.w / 2)} />
            ))}
            {drops.map((d, i) => (
              <circle key={`s${i}`} cx={f(d.cx)} cy={f(d.cy)} r={f(d.r)} />
            ))}
          </svg>
        );
      })}
    </div>
  );
}

const SPEED_LINES = (() => {
  const rnd = mulberry32(77);
  const out: string[] = [];
  const cx = 500;
  const cy = 500;
  const far = 1700;
  for (let i = 0; i < 96; i++) {
    const ang = (i / 96) * Math.PI * 2 + (rnd() - 0.5) * 0.05;
    const half = 0.004 + rnd() * 0.012;
    const inner = 120 + rnd() * 380;
    const p = (a: number, r: number) => `${f(cx + Math.cos(a) * r)},${f(cy + Math.sin(a) * r)}`;
    out.push(`M${p(ang - half, inner)} L${p(ang - half * 3.2, far)} L${p(ang + half * 3.2, far)} L${p(ang + half, inner)} Z`);
  }
  return out.join(' ');
})();

function SpeedLines() {
  return (
    <div className="pb-speed" aria-hidden="true">
      <svg className="pb-speed__svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
        <path d={SPEED_LINES} />
      </svg>
    </div>
  );
}

const CONFETTI_COLORS = ['var(--c-red)', 'var(--c-yellow)', 'var(--c-cyan)', 'var(--c-magenta)', 'var(--c-green)', 'var(--paper-white)'];

const CONFETTI = (() => {
  const rnd = mulberry32(2024);
  return Array.from({ length: 34 }, (_, i) => ({
    id: i,
    left: rnd() * 100,
    top: rnd() * 100,
    w: 9 + rnd() * 14,
    h: 6 + rnd() * 10,
    rot: rnd() * 360,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: -rnd() * 40,
    dur: 46 + rnd() * 40,
    round: i % 5 === 0,
  }));
})();

function Confetti() {
  return (
    <div className="pb-confetti" aria-hidden="true">
      {CONFETTI.map((c) => (
        <i
          key={c.id}
          className="pb-bit"
          style={
            {
              left: `${f(c.left)}%`,
              top: `${f(c.top)}%`,
              width: `${f(c.w)}px`,
              height: `${f(c.h)}px`,
              background: c.color,
              borderRadius: c.round ? '50%' : '1px',
              '--r': `${f(c.rot)}deg`,
              animationDelay: `${f(c.delay)}s`,
              animationDuration: `${f(c.dur)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function HalftoneDrift() {
  return (
    <div className="pb-drift" aria-hidden="true">
      <div className="pb-drift__a ht-dots" />
      <div className="pb-drift__b ht-dots" />
    </div>
  );
}

/**
 * Kâğıt / karton arka planları. Yalnız CSS + SVG (WebGL/Canvas yok); animasyonlar `paused`
 * (azaltılmış hareket / performans koruması) ya da sekme görünmezken durur.
 */
export function PaperBackground({ mode, paused = false }: { mode: PaperBackgroundMode; paused?: boolean }) {
  const hidden = usePageHidden();
  const idle = paused || hidden;
  return (
    <div
      data-testid="paper-bg"
      data-paper-mode={mode}
      data-paused={idle ? 'true' : 'false'}
      className="paper-bg h-full w-full"
      aria-hidden="true"
    >
      {mode === 'paper' && (
        <>
          {/* Kâğıt dokusu body'dedir; burada yalnızca çok hafif köşe tramı */}
          <div
            className="ht-dots ht-fade absolute inset-0"
            style={
              {
                '--ht-size': '9px',
                '--ht-x': '100%',
                '--ht-y': '100%',
                '--ht-reach': '42%',
                '--ht-color': 'color-mix(in srgb, var(--color-accent-2) 55%, transparent)',
                opacity: 0.35,
              } as CSSProperties
            }
          />
          <div
            className="ht-dots ht-fade absolute inset-0"
            style={
              {
                '--ht-size': '11px',
                '--ht-x': '0%',
                '--ht-y': '0%',
                '--ht-reach': '30%',
                '--ht-color': 'color-mix(in srgb, var(--line, var(--ink)) 30%, transparent)',
                opacity: 0.25,
              } as CSSProperties
            }
          />
        </>
      )}
      {mode === 'kraft' && <div className="pb-kraft absolute inset-0" />}
      {mode === 'newsprint' && <div className="pb-news absolute inset-0" />}
      {mode === 'halftoneDrift' && <HalftoneDrift />}
      {mode === 'tornLayers' && <TornLayers />}
      {mode === 'inkSplatter' && <InkSplatter />}
      {mode === 'speedLines' && <SpeedLines />}
      {mode === 'confetti' && <Confetti />}
    </div>
  );
}
