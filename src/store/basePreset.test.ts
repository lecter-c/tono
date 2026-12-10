import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_PRESETS } from '../data/presets';

const KEY = 'deck.theme.v2';

async function freshStore() {
  vi.resetModules();
  return import('./themeStore');
}

describe('basePresetId: hazır tema elle değişince kaynağı hatırlanır', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('applyPreset -> setDesign: basePresetId kaynak preset, activePresetId null', async () => {
    const { useThemeStore } = await freshStore();
    const s = useThemeStore.getState();
    s.applyPreset('catppuccin-mocha');
    expect(useThemeStore.getState().basePresetId).toBeNull();
    useThemeStore.getState().setDesign({ tone: 'light' });
    const after = useThemeStore.getState();
    expect(after.activePresetId).toBeNull();
    expect(after.basePresetId).toBe('catppuccin-mocha');
    // İkinci elle değişiklik kaynağı korur
    useThemeStore.getState().setColor('accent', '#123456');
    expect(useThemeStore.getState().basePresetId).toBe('catppuccin-mocha');
  });

  it('Presete dön: tema hazır temanın birebir kendisi olur, etiket kaynağı sıfırlanır', async () => {
    const { useThemeStore } = await freshStore();
    useThemeStore.getState().applyPreset('catppuccin-mocha');
    useThemeStore.getState().setDesign({ tone: 'light' });
    useThemeStore.getState().setLayout({ shellDesign: 'spatial' });
    useThemeStore.getState().revertToBasePreset();
    const st = useThemeStore.getState();
    const preset = BUILT_IN_PRESETS.find((p) => p.id === 'catppuccin-mocha')!;
    expect(st.theme).toEqual(preset.theme);
    expect(st.activePresetId).toBe('catppuccin-mocha');
    expect(st.basePresetId).toBeNull();
  });

  it('kalıcılaştırılır ve yeniden yüklenince korunur', async () => {
    const first = await freshStore();
    first.useThemeStore.getState().applyPreset('zine-gece');
    first.useThemeStore.getState().setColor('accent', '#123456');
    const saved = JSON.parse(localStorage.getItem(KEY)!) as { basePresetId: string | null };
    expect(saved.basePresetId).toBe('zine-gece');
    const second = await freshStore();
    expect(second.useThemeStore.getState().basePresetId).toBe('zine-gece');
  });

  it('eski kayıtta (basePresetId yok) null; bilinmeyen kimlik null', async () => {
    const preset = BUILT_IN_PRESETS.find((p) => p.id === 'zine-gece')!;
    const base = {
      theme: preset.theme,
      activePresetId: null,
      customPresets: [],
      autoTheme: { enabled: false, dayPresetId: 'zine-gazete', nightPresetId: 'zine-gece', dayStartHour: 7, nightStartHour: 19 },
      favoritePresetIds: [],
      recentPresetIds: [],
      preserveLayoutOnPreset: true,
      lastAutoSlot: null,
      designEra: 'comic-2',
    };
    localStorage.setItem(KEY, JSON.stringify(base));
    expect((await freshStore()).useThemeStore.getState().basePresetId).toBeNull();
    localStorage.setItem(KEY, JSON.stringify({ ...base, basePresetId: 'olu-kimlik' }));
    expect((await freshStore()).useThemeStore.getState().basePresetId).toBeNull();
    localStorage.setItem(KEY, JSON.stringify({ ...base, basePresetId: 'zine-gece' }));
    expect((await freshStore()).useThemeStore.getState().basePresetId).toBe('zine-gece');
  });

  it('özel tema kaydedilince ya da JSON içe aktarılınca kaynak sıfırlanır', async () => {
    const { useThemeStore } = await freshStore();
    useThemeStore.getState().applyPreset('zine-gece');
    useThemeStore.getState().setColor('accent', '#123456');
    useThemeStore.getState().saveCustomPreset('Deneme');
    expect(useThemeStore.getState().basePresetId).toBeNull();
    useThemeStore.getState().applyPreset('zine-gece');
    useThemeStore.getState().setColor('accent', '#123456');
    useThemeStore.getState().importThemeJson(useThemeStore.getState().exportThemeJson());
    expect(useThemeStore.getState().basePresetId).toBeNull();
  });
});

describe('Gazete preseti ve Mocha zemini', () => {
  it('zine-gazete Gazete kabuğunu kullanır; Mocha zemini kahve', () => {
    const gazete = BUILT_IN_PRESETS.find((p) => p.id === 'zine-gazete')!;
    expect(gazete.theme.layout.shellDesign).toBe('editorial');
    const mocha = BUILT_IN_PRESETS.find((p) => p.id === 'catppuccin-mocha')!;
    expect(mocha.theme.colors.bg).toBe('#2A1F1A');
  });

  it('adında kabuk geçen Baskı Atölyesi temaları kendi kabuğunu kullanır', () => {
    const shellOf = (word: string) => (word === 'Gazete' ? 'editorial' : word === 'Manga' ? 'tactical' : 'spatial');
    for (const p of BUILT_IN_PRESETS) {
      for (const word of ['Gazete', 'Manga', 'Kolaj']) {
        if (p.name.includes(word)) expect(p.theme.layout.shellDesign, p.name).toBe(shellOf(word));
      }
    }
  });
});
