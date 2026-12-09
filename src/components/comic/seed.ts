/** Deterministik sözde-rastgele yardımcılar (çizgi roman kiti). */

/** FNV-1a tabanlı string hash → uint32. */
export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: seed'den [0,1) üreten deterministik üreteç. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(arr: readonly T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length) % arr.length];
}

/** Kısayol: string seed'den üreteç. */
export function rngFrom(seed: string): () => number {
  return mulberry32(hashString(seed));
}

const f = (n: number) => Math.round(n * 10) / 10;

/** Düzensiz dikenli patlama path'i (merkez cx,cy). */
export function burstPath(
  seed: string,
  cx: number,
  cy: number,
  rOuter: number,
  opts: { min?: number; max?: number } = {},
): string {
  const rnd = rngFrom(`burst:${seed}`);
  const min = opts.min ?? 12;
  const max = opts.max ?? 16;
  const n = min + Math.floor(rnd() * (max - min + 1));
  const pts: string[] = [];
  const base = rnd() * Math.PI * 2;
  for (let i = 0; i < n * 2; i++) {
    const outer = i % 2 === 0;
    const ang = base + (i / (n * 2)) * Math.PI * 2 + (rnd() - 0.5) * 0.18;
    const r = outer ? rOuter * (0.82 + rnd() * 0.18) : rOuter * (0.5 + rnd() * 0.14);
    pts.push(`${f(cx + Math.cos(ang) * r)} ${f(cy + Math.sin(ang) * r)}`);
  }
  return `M${pts.join('L')}Z`;
}
