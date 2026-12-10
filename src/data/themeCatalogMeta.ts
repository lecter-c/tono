import type { ShellDesign, ThemeConfig, ThemePreset } from '../types/theme';

const SHELL_LABELS: Record<ShellDesign, string> = {
  hardware: 'Klasik Panel',
  editorial: 'Gazete Sayfası',
  tactical: 'Manga',
  spatial: 'Kolaj',
};

export function isLightTheme(theme: ThemeConfig): boolean {
  const clean = theme.colors.bg.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.45;
}

export function getThemeSubtitle(theme: ThemeConfig): string {
  const tone = isLightTheme(theme) ? 'Kâğıt' : 'Gece';
  return `${tone} · ${SHELL_LABELS[theme.layout.shellDesign] ?? SHELL_LABELS.hardware}`;
}

export function matchesThemeQuery(preset: ThemePreset, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const t = preset.theme;
  const haystack = [
    preset.name,
    preset.id,
    SHELL_LABELS[t.layout.shellDesign],
    t.layout.shellDesign,
    t.surface.backgroundMode,
    t.typography.fontFamily,
    isLightTheme(t) ? 'açık light kağıt kâğıt' : 'koyu dark gece',
    t.colors.accent,
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}
