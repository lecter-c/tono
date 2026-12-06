import type { ZenScale } from '../../types/theme';

export interface ZenViewportDimensions {
  baseWidth: number;
  baseHeight: number;
  width: number;
  height: number;
  atScreenLimit: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Computes responsive base dimensions and clamped user-scaled dimensions
 * for the Zen visualizer area so it scales up naturally on large displays
 * without overflowing small viewports.
 */
export function computeZenVisualizerDimensions(
  containerWidth: number,
  containerHeight: number,
  zenScale: ZenScale,
  userScale: number
): ZenViewportDimensions {
  const safeW = Math.max(220, Number.isFinite(containerWidth) ? containerWidth : 640);
  const safeH = Math.max(140, Number.isFinite(containerHeight) ? containerHeight : 360);

  let baseWidth: number;
  let baseHeight: number;

  if (zenScale === 'compact') {
    baseHeight = clamp(safeH * 0.48, 120, 230);
    baseWidth = clamp(safeW * 0.92, 220, 460);
  } else if (zenScale === 'panoramic') {
    baseHeight = clamp(safeH * 0.72, 260, 540);
    baseWidth = clamp(safeW * 0.94, 300, 960);
  } else {
    // stage (Vitrin)
    baseHeight = clamp(safeH * 0.68, 230, 460);
    baseWidth = clamp(safeW * 0.94, 280, 760);
  }

  const maxSafeWidth = Math.max(200, safeW - 12);
  const maxSafeHeight = Math.max(110, safeH - 12);

  const desiredWidth = Math.round(baseWidth * userScale);
  const desiredHeight = Math.round(baseHeight * userScale);

  const width = Math.min(desiredWidth, maxSafeWidth);
  const height = Math.min(desiredHeight, maxSafeHeight);

  const atScreenLimit =
    userScale > 1 && (desiredWidth > maxSafeWidth + 2 || desiredHeight > maxSafeHeight + 2);

  return {
    baseWidth: Math.round(baseWidth),
    baseHeight: Math.round(baseHeight),
    width,
    height,
    atScreenLimit,
  };
}
