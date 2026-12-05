import type { ButtonMaterial, ButtonShape, SecondaryControlMode, ThemeConfig } from '../types/theme';

const VALID_SHAPES = new Set<ButtonShape>(['keycap', 'disc', 'capsule', 'block']);
const VALID_MATERIALS = new Set<ButtonMaterial>(['matte', 'metal', 'glass', 'neon']);
const VALID_SECONDARY = new Set<SecondaryControlMode>(['3d', '2d']);

export function applyThemeToDocument(
  theme: ThemeConfig,
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null
): void {
  if (!root) return;
  const s = root.style;
  s.setProperty('--color-bg', theme.colors.bg);
  s.setProperty('--color-surface', theme.colors.surface);
  s.setProperty('--color-surface-elevated', theme.colors.surfaceElevated);
  s.setProperty('--color-border', theme.colors.border);
  s.setProperty('--color-text', theme.colors.text);
  s.setProperty('--color-muted', theme.colors.muted);
  s.setProperty('--color-accent', theme.colors.accent);

  s.setProperty('--glow-enabled', theme.glow.enabled ? '1' : '0');
  s.setProperty('--glow-color', theme.glow.color);
  s.setProperty('--glow-intensity', String(theme.glow.intensity));
  s.setProperty('--glow-spread', `${theme.glow.spread}px`);

  const family = theme.typography.fontFamily.trim() || 'Space Grotesk';
  s.setProperty('--font-family', `"${family}", system-ui, -apple-system, sans-serif`);
  s.setProperty('--font-scale', String(theme.typography.fontScale));
  s.setProperty('--font-weight-heading', String(theme.typography.headingWeight));
  s.setProperty('--letter-spacing', `${theme.typography.letterSpacing}em`);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function isValidThemeConfig(candidate: unknown): candidate is ThemeConfig {
  if (!isObject(candidate)) return false;
  const { colors, glow, typography, controls3D } = candidate;
  if (!isObject(colors) || !isObject(glow) || !isObject(typography) || !isObject(controls3D)) {
    return false;
  }

  const colorKeys = [
    'bg',
    'surface',
    'surfaceElevated',
    'border',
    'text',
    'muted',
    'accent',
    'buttonBase',
    'buttonHousing',
    'buttonGlyph',
  ] as const;
  for (const key of colorKeys) {
    if (!isNonEmptyString(colors[key])) return false;
  }

  if (
    typeof glow.enabled !== 'boolean' ||
    !isNonEmptyString(glow.color) ||
    !isFiniteNumber(glow.intensity) ||
    !isFiniteNumber(glow.spread) ||
    !isFiniteNumber(glow.emissive3D)
  ) {
    return false;
  }

  if (
    !isNonEmptyString(typography.fontFamily) ||
    !isFiniteNumber(typography.fontScale) ||
    !isFiniteNumber(typography.headingWeight) ||
    !isFiniteNumber(typography.letterSpacing) ||
    typeof typography.tabularNumbers !== 'boolean'
  ) {
    return false;
  }

  if (
    !VALID_SHAPES.has(controls3D.shape as ButtonShape) ||
    !VALID_MATERIALS.has(controls3D.material as ButtonMaterial) ||
    !isFiniteNumber(controls3D.pressDepth) ||
    !isFiniteNumber(controls3D.cameraAngle) ||
    !isFiniteNumber(controls3D.lightIntensity) ||
    !VALID_SECONDARY.has(controls3D.secondaryControlMode as SecondaryControlMode)
  ) {
    return false;
  }

  return true;
}

export function parseThemeJson(raw: string): ThemeConfig | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidThemeConfig(parsed)) {
      return structuredClone(parsed);
    }
    return null;
  } catch {
    return null;
  }
}
