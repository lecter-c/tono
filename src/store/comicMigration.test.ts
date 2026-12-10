import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_PRESETS, COMIC_CONVERTED_PRESETS, DEFAULT_PRESET_ID, DEFAULT_THEME, ZINE_PRESET_IDS } from '../data/presets';
import { normalizeThemeConfig } from '../lib/theme-css';
import type { ThemeConfig, ThemePreset } from '../types/theme';

const KEY = 'deck.theme.v2';

async function freshStore() {
  vi.resetModules();
  return import('./themeStore');
}

function legacyTheme(): ThemeConfig {
  // Eski (neon/cam) Hyprland Void görünümü: dönüşümden önceki renkler ve parıltı.
  const hv = BUILT_IN_PRESETS.find((p) => p.id === 'hyprland-void')!;
  const t = structuredClone(hv.theme);
  t.colors.bg = '#06080e';
  t.colors.accent = '#38bdf8';
  t.glow.enabled = true;
  return t;
}

describe('çizgi roman tasarım çağı geçişi', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('varsayılan preset zine-gazete; 5 zine preseti listenin başında ve sanitize sonrası değişmez', () => {
    expect(DEFAULT_PRESET_ID).toBe('zine-gazete');
    expect(BUILT_IN_PRESETS.slice(0, 5).map((p) => p.id)).toEqual([...ZINE_PRESET_IDS]);
    expect(DEFAULT_THEME.design.fontPair).toBe('comic');
    for (const id of ZINE_PRESET_IDS) {
      const p = BUILT_IN_PRESETS.find((x) => x.id === id)!;
      expect(p.theme.glow.enabled).toBe(false);
      expect(p.theme.surface.backgroundMode).toBe('paper');
      expect(p.theme.surface.panelBlur).toBe(0);
      expect(p.theme.layout.radius).toBe(4);
      // 2D çizgi roman tuşları (FlatTransport); 3B yalnızca Stüdyo'dan 'Fiziksel' seçilirse.
      expect(p.theme.design.material).toBe('flat');
      expect(normalizeThemeConfig(structuredClone(p.theme))).toEqual(p.theme);
    }
    const gece = BUILT_IN_PRESETS.find((p) => p.id === 'zine-gece')!;
    expect(gece.theme.colors.border).toBe('#F3E9D2');
    expect(gece.theme.design.tone).toBe('dark');
  });

  it('taze kurulum: zine-gazete, designEra yazılı, otomatik tema zine', async () => {
    const { useThemeStore, CURRENT_DESIGN_ERA } = await freshStore();
    const s = useThemeStore.getState();
    expect(s.activePresetId).toBe('zine-gazete');
    expect(s.designEra).toBe(CURRENT_DESIGN_ERA);
    expect(s.autoTheme.dayPresetId).toBe('zine-gazete');
    expect(s.autoTheme.nightPresetId).toBe('zine-gece');
    expect(s.pastThemes).toHaveLength(0);
  });

  it('designEra olmayan kayıtlı kullanıcı zine-gazete temasına geçer; özel temalar ve favoriler korunur', async () => {
    const custom: ThemePreset = {
      id: 'custom-1',
      name: 'Benim Temam',
      builtIn: false,
      theme: legacyTheme(),
    };
    const old = legacyTheme();
    old.layout.showArtist = false;
    localStorage.setItem(
      KEY,
      JSON.stringify({
        theme: old,
        activePresetId: 'hyprland-void',
        customPresets: [custom],
        autoTheme: { enabled: false, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void', dayStartHour: 7, nightStartHour: 19 },
        favoritePresetIds: ['petrol-copper'],
        recentPresetIds: [],
        preserveLayoutOnPreset: true,
        lastAutoSlot: null,
      })
    );

    const { useThemeStore, CURRENT_DESIGN_ERA } = await freshStore();
    const s = useThemeStore.getState();
    expect(s.activePresetId).toBe('zine-gazete');
    expect(s.designEra).toBe(CURRENT_DESIGN_ERA);
    expect(s.theme.colors.bg).toBe('#F3E9D2');
    expect(s.theme.design.fontPair).toBe('comic');
    expect(s.theme.surface.backgroundMode).toBe('paper');
    // Kullanıcının yerleşim tercihi korunur
    expect(s.theme.layout.showArtist).toBe(false);
    // Özel temalar / favoriler / otomatik tema ayarı silinmez
    expect(s.customPresets.map((p) => p.id)).toEqual(['custom-1']);
    expect(s.favoritePresetIds).toEqual(['petrol-copper']);
    expect(s.autoTheme.dayPresetId).toBe('alabaster-clean');
    // Eski tema geri alma geçmişinde
    expect(s.pastThemes).toHaveLength(1);
    expect(s.pastThemes[0].colors.bg).toBe(old.colors.bg);
    // Kalıcılaştırıldı
    const saved = JSON.parse(localStorage.getItem(KEY)!) as { designEra: string; activePresetId: string };
    expect(saved.designEra).toBe(CURRENT_DESIGN_ERA);
    expect(saved.activePresetId).toBe('zine-gazete');

    // Geri al: eski tema döner
    useThemeStore.getState().undoTheme();
    expect(useThemeStore.getState().theme.colors.bg).toBe(old.colors.bg);
  });

  it('geçiş tek seferliktir: güncel designEra varsa kullanıcının teması bozulmaz', async () => {
    const old = legacyTheme();
    localStorage.setItem(
      KEY,
      JSON.stringify({
        theme: old,
        activePresetId: 'hyprland-void',
        customPresets: [],
        autoTheme: { enabled: false, dayPresetId: 'zine-gazete', nightPresetId: 'zine-gece', dayStartHour: 7, nightStartHour: 19 },
        favoritePresetIds: [],
        recentPresetIds: [],
        preserveLayoutOnPreset: true,
        lastAutoSlot: null,
        designEra: 'comic-2',
      })
    );
    const { useThemeStore } = await freshStore();
    const s = useThemeStore.getState();
    expect(s.activePresetId).toBe('hyprland-void');
    expect(s.theme.colors.bg).toBe(old.colors.bg);
    expect(s.pastThemes).toHaveLength(0);
  });

  describe('comic-1 -> comic-2', () => {
    function comic1State(over: Record<string, unknown>) {
      const old = legacyTheme();
      old.layout.showArtist = false;
      return {
        old,
        raw: JSON.stringify({
          theme: old,
          activePresetId: 'hyprland-void',
          customPresets: [],
          autoTheme: { enabled: false, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void', dayStartHour: 7, nightStartHour: 19 },
          favoritePresetIds: [],
          recentPresetIds: [],
          preserveLayoutOnPreset: true,
          lastAutoSlot: null,
          designEra: 'comic-1',
          ...over,
        }),
      };
    }

    it('eski kimlikli aktif tema bir kez çevrilmiş karşılığıyla yeniden uygulanır; yerleşim ve geri alma korunur', async () => {
      const { old, raw } = comic1State({});
      localStorage.setItem(KEY, raw);
      const { useThemeStore, CURRENT_DESIGN_ERA } = await freshStore();
      expect(CURRENT_DESIGN_ERA).toBe('comic-2');
      const s = useThemeStore.getState();
      const converted = COMIC_CONVERTED_PRESETS.find((p) => p.id === 'hyprland-void')!;
      expect(s.activePresetId).toBe('hyprland-void');
      expect(s.designEra).toBe('comic-2');
      expect(s.theme.colors.bg).toBe(converted.theme.colors.bg);
      expect(s.theme.colors.bg).not.toBe(old.colors.bg);
      expect(s.theme.glow.enabled).toBe(false);
      expect(s.theme.design.fontPair).toBe('comic');
      expect(s.theme.layout.showArtist).toBe(false);
      expect(s.pastThemes).toHaveLength(1);
      expect(s.pastThemes[0].colors.bg).toBe(old.colors.bg);
      const saved = JSON.parse(localStorage.getItem(KEY)!) as { designEra: string; theme: ThemeConfig };
      expect(saved.designEra).toBe('comic-2');
      expect(saved.theme.colors.bg).toBe(converted.theme.colors.bg);
    });

    it('ikinci yükleme temayı yeniden ezmez (tek seferlik)', async () => {
      const { raw } = comic1State({});
      localStorage.setItem(KEY, raw);
      const first = await freshStore();
      first.useThemeStore.getState().setColor('accent', '#123456');
      const second = await freshStore();
      expect(second.useThemeStore.getState().theme.colors.accent).toBe('#123456');
      expect(second.useThemeStore.getState().pastThemes).toHaveLength(0);
    });

    it('elle özelleştirilmiş tema (aktif hazır tema yok) ve zine teması korunur, yalnız çağ yükselir', async () => {
      const { old, raw } = comic1State({ activePresetId: null });
      localStorage.setItem(KEY, raw);
      const s = (await freshStore()).useThemeStore.getState();
      expect(s.designEra).toBe('comic-2');
      expect(s.activePresetId).toBeNull();
      expect(s.theme.colors.bg).toBe(old.colors.bg);
      expect(s.pastThemes).toHaveLength(0);

      localStorage.clear();
      localStorage.setItem(KEY, comic1State({ activePresetId: 'zine-gece' }).raw);
      const z = (await freshStore()).useThemeStore.getState();
      expect(z.activePresetId).toBe('zine-gece');
      expect(z.designEra).toBe('comic-2');
      expect(z.theme.colors.bg).toBe(old.colors.bg);
    });

    it('özel tema kullanan kullanıcıya dokunulmaz', async () => {
      const { old } = comic1State({});
      const custom: ThemePreset = { id: 'custom-9', name: 'Benim', builtIn: false, theme: legacyTheme() };
      localStorage.setItem(KEY, comic1State({ activePresetId: 'custom-9', customPresets: [custom] }).raw);
      const s = (await freshStore()).useThemeStore.getState();
      expect(s.activePresetId).toBe('custom-9');
      expect(s.theme.colors.bg).toBe(old.colors.bg);
      expect(s.designEra).toBe('comic-2');
    });
  });

  describe('ölü kimlik temizliği', () => {
    it('favoriler, son kullanılanlar ve otomatik tema bilinmeyen kimliklerden arınır; geçerliler kalır', async () => {
      const old = legacyTheme();
      const custom: ThemePreset = { id: 'custom-1', name: 'Benim', builtIn: false, theme: legacyTheme() };
      localStorage.setItem(
        KEY,
        JSON.stringify({
          theme: old,
          activePresetId: 'custom-1',
          customPresets: [custom],
          autoTheme: { enabled: true, dayPresetId: 'olu-gun', nightPresetId: 'zine-gece', dayStartHour: 7, nightStartHour: 19 },
          favoritePresetIds: ['olu-1', 'petrol-copper', 'custom-1', 'olu-2'],
          recentPresetIds: ['olu-3', 'zine-sari', 'hyprland-void'],
          preserveLayoutOnPreset: true,
          lastAutoSlot: null,
          designEra: 'comic-2',
        })
      );
      const s = (await freshStore()).useThemeStore.getState();
      expect(s.favoritePresetIds).toEqual(['petrol-copper', 'custom-1']);
      expect(s.recentPresetIds).toEqual(['zine-sari', 'hyprland-void']);
      expect(s.autoTheme.dayPresetId).toBe('zine-gazete');
      expect(s.autoTheme.nightPresetId).toBe('zine-gece');
      const saved = JSON.parse(localStorage.getItem(KEY)!) as { favoritePresetIds: string[] };
      expect(saved.favoritePresetIds).toEqual(['petrol-copper', 'custom-1']);
    });

    it('bilinmeyen activePresetId geçerli varsayılana düşer (tema da varsayılan olur)', async () => {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          theme: legacyTheme(),
          activePresetId: 'silinmis-tema',
          customPresets: [],
          autoTheme: { enabled: false, dayPresetId: 'zine-gazete', nightPresetId: 'zine-gece', dayStartHour: 7, nightStartHour: 19 },
          favoritePresetIds: [],
          recentPresetIds: [],
          preserveLayoutOnPreset: true,
          lastAutoSlot: null,
          designEra: 'comic-2',
        })
      );
      const s = (await freshStore()).useThemeStore.getState();
      expect(s.activePresetId).toBe(DEFAULT_PRESET_ID);
      expect(s.theme.colors.bg).toBe(DEFAULT_THEME.colors.bg);
    });
  });

  it('bozuk kayıt: varsayılan zine temasına düşer', async () => {
    localStorage.setItem(KEY, '{bozuk');
    const { useThemeStore } = await freshStore();
    expect(useThemeStore.getState().activePresetId).toBe('zine-gazete');
  });
});
