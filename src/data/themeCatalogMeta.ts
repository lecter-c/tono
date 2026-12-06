import type {
  ButtonMaterial,
  PlayerEngineStyle,
  ThemeConfig,
  ThemePreset,
} from '../types/theme';

const ENGINE_LABELS: Record<PlayerEngineStyle, string> = {
  mechanical: 'Mekanik',
  water: 'Su',
  smoke: 'Duman',
  cloud: 'Bulut',
  ink: 'Mürekkep',
  jelly: 'Jel',
  liquidGlass: 'Sıvı Cam',
};

const MATERIAL_LABELS: Record<ButtonMaterial, string> = {
  matte: 'Mat',
  ceramic: 'Seramik',
  brushed: 'Fırçalı',
  gold: 'Altın',
  metal: 'Metal',
  glass: 'Cam',
  neon: 'Neon',
  chrome: 'Krom',
  carbon: 'Karbon',
  holographic: 'Holo',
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
  const eng = ENGINE_LABELS[theme.controls3D.playerStyle] ?? 'Mekanik';
  if (theme.controls3D.playerStyle !== 'mechanical') {
    const profile = theme.controls3D.organicProfiles[theme.controls3D.playerStyle];
    const variant =
      profile?.surfaceVariant === 'frosted'
        ? 'Buzlu'
        : profile?.surfaceVariant === 'tinted'
          ? 'Renkli'
          : 'Saf';
    return `${eng} · ${variant}`;
  }
  const mat = MATERIAL_LABELS[theme.controls3D.material] ?? 'Mat';
  return `${eng} · ${mat}`;
}

export function matchesThemeQuery(preset: ThemePreset, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const t = preset.theme;
  const haystack = [
    preset.name,
    preset.id,
    ENGINE_LABELS[t.controls3D.playerStyle],
    MATERIAL_LABELS[t.controls3D.material],
    t.controls3D.shape,
    t.layout.shellDesign,
    t.surface.backgroundMode,
    t.typography.fontFamily,
    isLightTheme(t) ? 'açık light' : 'koyu dark',
    t.colors.accent,
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}
