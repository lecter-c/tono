import { useEffect, useMemo, useState, type ReactNode, type Ref } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { useThemeStore } from '../../store/themeStore';

/** Baskı paleti (comic token'larıyla aynı). */
export const PRINT_PALETTE = ['#E2402C', '#FFCC1A', '#1B98D5', '#DE4479', '#2E9E5B'] as const;
export const PRINT_INK = '#15120F';

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

/** Verilen rengi en yakın baskı rengine oturtur. Geçersiz renkte ilk baskı rengi. */
export function snapToPrintHex(input: string): string {
  let src: [number, number, number];
  try {
    src = hexToRgb(input);
  } catch {
    return PRINT_PALETTE[0];
  }
  let best: string = PRINT_PALETTE[0];
  let bestD = Infinity;
  for (const p of PRINT_PALETTE) {
    const [r, g, b] = hexToRgb(p);
    const d = (r - src[0]) ** 2 + (g - src[1]) ** 2 + (b - src[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function snapToPrintColor(input: string): THREE.Color {
  return new THREE.Color(snapToPrintHex(input));
}

function readInkHex(): string {
  if (typeof document === 'undefined') return PRINT_INK;
  const cs = getComputedStyle(document.documentElement);
  const ok = (v: string) => /^#[0-9a-f]{3,8}$/i.test(v);
  const line = cs.getPropertyValue('--line').trim();
  if (ok(line)) return line;
  const ink = cs.getPropertyValue('--ink').trim();
  return ok(ink) ? ink : PRINT_INK;
}

/** Tema değişince (arka plan rengi) mürekkep rengini yeniden okur. */
export function useInkColor(): THREE.Color {
  const bg = useThemeStore((s) => s.theme.colors.bg);
  const border = useThemeStore((s) => s.theme.colors.border);
  const [hex, setHex] = useState(readInkHex);
  useEffect(() => {
    // Tema CSS değişkenleri üst bileşenin efektinde yazılır; bir kare sonra oku.
    const id = requestAnimationFrame(() => setHex(readInkHex()));
    return () => cancelAnimationFrame(id);
  }, [bg, border]);
  return useMemo(() => new THREE.Color(hex), [hex]);
}

/**
 * Düz baskı görünümü: toon dolgu + ters yüzlü mürekkep kabuğu (inverted hull).
 * `geometry` JSX çocuğu iki kez çizilir; kabuk ana mesh'in çocuğu olduğundan
 * dönüş/ölçek animasyonlarını otomatik izler.
 */
export function PrintMesh({
  color,
  geometry,
  children,
  outline = 1.09,
  side = THREE.FrontSide,
  ref,
  ...rest
}: {
  color: THREE.Color | string;
  geometry?: THREE.BufferGeometry;
  children?: ReactNode;
  outline?: number;
  side?: THREE.Side;
  ref?: Ref<THREE.Mesh>;
} & Omit<ThreeElements['mesh'], 'ref' | 'color' | 'children' | 'geometry'>) {
  const ink = useInkColor();
  return (
    <mesh ref={ref} geometry={geometry} {...rest}>
      {children}
      <meshToonMaterial color={color} side={side} />
      <mesh geometry={geometry} scale={outline}>
        {children}
        <meshBasicMaterial color={ink} side={THREE.BackSide} />
      </mesh>
    </mesh>
  );
}
