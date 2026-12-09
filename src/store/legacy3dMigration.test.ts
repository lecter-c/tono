import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THEME } from '../data/presets';

const THEME_KEY = 'deck.theme.v2';
const PREFS_KEY = 'tono.ui.prefs.v1';

function oldPersistedTheme(): string {
  const theme = structuredClone(DEFAULT_THEME) as unknown as Record<string, any>;
  theme.design = { ...theme.design, material: 'physical' };
  theme.controls3D = {
    playerStyle: 'water',
    shape: 'rocker',
    material: 'chrome',
    secondaryControlMode: '2d',
    tactileSound: false,
    tactileVolume: 0.6,
    bogusKey: true,
  };
  return JSON.stringify({
    theme,
    activePresetId: null,
    customPresets: [{ id: 'my-1', name: 'Benim', builtIn: false, theme }],
    autoTheme: { enabled: false, dayPresetId: 'a', nightPresetId: 'b', dayStartHour: 7, nightStartHour: 19 },
    favoritePresetIds: [],
    recentPresetIds: [],
    preserveLayoutOnPreset: true,
    lastAutoSlot: null,
    designEra: 'comic-1',
  });
}

describe('3B tuş kaldırma geçişi', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });
  afterEach(() => {
    localStorage.clear();
  });

  it('eski kayıtlı durum (controls3D + physical) çökmeden yüklenir ve geçerli değerlere döner', async () => {
    localStorage.setItem(THEME_KEY, oldPersistedTheme());
    const { useThemeStore } = await import('./themeStore');
    const s = useThemeStore.getState();
    expect(s.theme.design.material).not.toBe('physical');
    expect('controls3D' in (s.theme as unknown as object)).toBe(false);
    expect(s.customPresets).toHaveLength(1);
    expect('controls3D' in (s.customPresets[0].theme as unknown as object)).toBe(false);
    expect(s.customPresets[0].theme.design.material).toBe('flat');
  });

  it('tactileSound/tactileVolume eski tema kaydından tercihlere bir kez kopyalanır', async () => {
    localStorage.setItem(THEME_KEY, oldPersistedTheme());
    localStorage.setItem(PREFS_KEY, JSON.stringify({ studioMode: 'advanced' }));
    const { useUiPreferencesStore } = await import('./uiPreferencesStore');
    expect(useUiPreferencesStore.getState().tactileSound).toBe(false);
    expect(useUiPreferencesStore.getState().tactileVolume).toBe(0.6);
  });

  it('tercih kaydı hiç yokken de eski tema değerleri kullanılır', async () => {
    localStorage.setItem(THEME_KEY, oldPersistedTheme());
    const { useUiPreferencesStore } = await import('./uiPreferencesStore');
    expect(useUiPreferencesStore.getState().tactileSound).toBe(false);
    expect(useUiPreferencesStore.getState().tactileVolume).toBe(0.6);
  });

  it('kayıtlı tercih varsa eski tema değerleri onu ezmez; yoksa varsayılanlar gelir', async () => {
    localStorage.setItem(THEME_KEY, oldPersistedTheme());
    localStorage.setItem(PREFS_KEY, JSON.stringify({ tactileSound: true, tactileVolume: 0.2 }));
    const a = await import('./uiPreferencesStore');
    expect(a.useUiPreferencesStore.getState().tactileSound).toBe(true);
    expect(a.useUiPreferencesStore.getState().tactileVolume).toBe(0.2);

    localStorage.clear();
    vi.resetModules();
    const b = await import('./uiPreferencesStore');
    expect(b.useUiPreferencesStore.getState().tactileSound).toBe(true);
    expect(b.useUiPreferencesStore.getState().tactileVolume).toBe(0.35);
  });

  it('eski yedek JSON ı (controls3D içeren tema) içe aktarılır', async () => {
    const { useThemeStore } = await import('./themeStore');
    const old = JSON.parse(oldPersistedTheme()).theme;
    const res = useThemeStore.getState().importThemeJson(JSON.stringify(old));
    expect(res.ok).toBe(true);
    expect(useThemeStore.getState().theme.design.material).toBe('flat');
  });
});
