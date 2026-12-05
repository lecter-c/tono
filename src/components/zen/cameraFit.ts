import * as THREE from 'three';

/**
 * Computes a perspective camera Z distance that guarantees a sphere of `radius * maxScale`
 * fits inside both vertical and horizontal frustum planes with `margin` headroom,
 * regardless of arbitrary 3D object rotation or canvas aspect ratio.
 */
export function computeSafeCameraDistance(
  radius: number,
  fovDeg: number,
  aspect: number,
  maxScale = 1.12,
  margin = 1.18
): number {
  const safeAspect = Math.max(0.35, Number.isFinite(aspect) ? aspect : 1);
  const vHalfFov = THREE.MathUtils.degToRad(fovDeg / 2);
  const hHalfFov = Math.atan(Math.tan(vHalfFov) * safeAspect);
  const effectiveHalfFov = Math.min(vHalfFov, hHalfFov);
  const effectiveRadius = radius * maxScale * margin;
  return effectiveRadius / Math.sin(Math.max(0.08, effectiveHalfFov));
}
