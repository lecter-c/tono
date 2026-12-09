import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { DEFAULT_THEME } from '../data/presets';
import { isDayHour, useThemeStore } from './themeStore';

const get = () => useThemeStore.getState();

describe('isDayHour (sarmalı aralıklar)', () => {
  it('day < night: normal aralık', () => {
    expect(isDayHour(7, 7, 19)).toBe(true);
    expect(isDayHour(18, 7, 19)).toBe(true);
    expect(isDayHour(19, 7, 19)).toBe(false);
    expect(isDayHour(3, 7, 19)).toBe(false);
  });
  it('day > night: gece yarısını sarar', () => {
    expect(isDayHour(22, 20, 6)).toBe(true);
    expect(isDayHour(2, 20, 6)).toBe(true);
    expect(isDayHour(6, 20, 6)).toBe(false);
    expect(isDayHour(12, 20, 6)).toBe(false);
  });
  it('eşitse hep gündüz', () => {
    expect(isDayHour(0, 5, 5)).toBe(true);
    expect(isDayHour(23, 5, 5)).toBe(true);
  });
});

describe('otomatik tema', () => {
  beforeEach(() => {
    localStorage.clear();
    get().resetTheme();
    get().setAutoTheme({ enabled: false });
  });
  afterEach(() => vi.useRealTimers());

  it('saatleri 0..23 tamsayıya kırpar', () => {
    get().setAutoTheme({ dayStartHour: -5, nightStartHour: 99.7 });
    expect(get().autoTheme.dayStartHour).toBe(0);
    expect(get().autoTheme.nightStartHour).toBe(23);
    get().setAutoTheme({ dayStartHour: 6.9, nightStartHour: Number.NaN });
    expect(get().autoTheme.dayStartHour).toBe(6);
    expect(get().autoTheme.nightStartHour).toBe(19);
  });

  it('aynı dilimde kullanıcı düzenlemesini ezmez, dilim değişince uygular', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({
      enabled: true,
      dayPresetId: 'alabaster-clean',
      nightPresetId: 'hyprland-void',
      dayStartHour: 7,
      nightStartHour: 19,
    });
    expect(get().activePresetId).toBe('alabaster-clean');

    get().setColor('bg', '#123456');
    expect(get().activePresetId).toBeNull();
    get().applyAutoThemeForHour(13);
    get().applyAutoThemeForHour(14);
    expect(get().theme.colors.bg).toBe('#123456');
    expect(get().activePresetId).toBeNull();

    get().applyAutoThemeForHour(21);
    expect(get().activePresetId).toBe('hyprland-void');
    expect(get().theme.colors.bg).not.toBe('#123456');
  });

  it('otomatik uygulama geri alma geçmişini doldurmaz; elle preset doldurur', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    const before = get().pastThemes.length;
    get().setAutoTheme({ enabled: true });
    get().applyAutoThemeForHour(22);
    expect(get().pastThemes.length).toBe(before);
    get().applyPreset('opal-nocturne');
    expect(get().pastThemes.length).toBe(before + 1);
  });

  it('lastAutoSlot null iken ilk tik temayı ezmez, yalnızca dilimi kaydeder', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({ enabled: true, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void' });
    get().setColor('bg', '#123456');
    useThemeStore.setState({ lastAutoSlot: null });
    get().applyAutoThemeForHour(13);
    expect(get().theme.colors.bg).toBe('#123456');
    expect(get().activePresetId).toBeNull();
    expect(get().lastAutoSlot).toBe('day');
    get().applyAutoThemeForHour(22);
    expect(get().activePresetId).toBe('hyprland-void');
  });

  it('ayar değişince dilim sıfırlanıp hemen uygulanır', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({ enabled: true });
    get().setColor('bg', '#123456');
    get().setAutoTheme({ dayPresetId: 'opal-nocturne' });
    expect(get().activePresetId).toBe('opal-nocturne');
  });
});

describe('otomatik tema: ilgisiz ayar değişimi', () => {
  beforeEach(() => {
    localStorage.clear();
    get().resetTheme();
    get().setAutoTheme({ enabled: false });
  });
  afterEach(() => vi.useRealTimers());

  it('dilim ve preset aynı kalıyorsa elle ayarı silmez', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({ enabled: true, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void' });
    get().setColor('bg', '#123456');
    get().setAutoTheme({ dayStartHour: 8 });
    expect(get().theme.colors.bg).toBe('#123456');
    expect(get().activePresetId).toBeNull();
    expect(get().lastAutoSlot).toBe('day');
  });

  it('bekleyen dilim geçişi (zamanlayıcı uygulamadan) ayar değişince uygulanır', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({ enabled: true, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void' });
    expect(get().lastAutoSlot).toBe('day');
    vi.setSystemTime(new Date(2026, 0, 1, 21, 0, 0));
    get().setAutoTheme({ dayStartHour: 8 });
    expect(get().lastAutoSlot).toBe('night');
    expect(get().activePresetId).toBe('hyprland-void');
  });

  it('mevcut saatin dilimi değişirse preset uygulanır', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    get().setAutoTheme({ enabled: true, dayPresetId: 'alabaster-clean', nightPresetId: 'hyprland-void' });
    get().setAutoTheme({ dayStartHour: 13, nightStartHour: 20 });
    expect(get().lastAutoSlot).toBe('night');
    expect(get().activePresetId).toBe('hyprland-void');
  });
});

describe('geri alınabilir sıfırla / içe aktar / preset', () => {
  beforeEach(() => {
    localStorage.clear();
    get().resetTheme();
  });

  it('aynı preset tekrar uygulanınca geçmişe yazılmaz', () => {
    get().applyPreset('opal-nocturne');
    const len = get().pastThemes.length;
    get().applyPreset('opal-nocturne');
    expect(get().pastThemes.length).toBe(len);
  });

  it('resetTheme geri alınabilir', () => {
    vi.useFakeTimers();
    get().setColor('bg', '#abcdef');
    vi.advanceTimersByTime(1000);
    get().resetTheme();
    expect(get().theme.colors.bg).toBe(DEFAULT_THEME.colors.bg);
    get().undoTheme();
    expect(get().theme.colors.bg).toBe('#abcdef');
    vi.useRealTimers();
  });

  it('importThemeJson geri alınabilir', () => {
    const before = get().theme.colors.bg;
    const json = JSON.stringify({ ...DEFAULT_THEME, colors: { ...DEFAULT_THEME.colors, bg: '#010203' } });
    expect(get().importThemeJson(json).ok).toBe(true);
    expect(get().theme.colors.bg).toBe('#010203');
    get().undoTheme();
    expect(get().theme.colors.bg).toBe(before);
  });
});

describe('storage olayı', () => {
  it('bozuk ya da nesne olmayan veride mevcut temayı ezmez', () => {
    get().resetTheme();
    get().setColor('bg', '#0d0e0f');
    for (const bad of ['{bozuk', 'null', '[1]', '"x"']) {
      window.dispatchEvent(new StorageEvent('storage', { key: 'deck.theme.v2', newValue: bad }));
      expect(get().theme.colors.bg).toBe('#0d0e0f');
    }
  });

  it('diğer pencerenin temasını yükler, geçmiş yazmaz', () => {
    get().resetTheme();
    const raw = JSON.parse(localStorage.getItem('deck.theme.v2') as string);
    raw.theme.colors.bg = '#0a0b0c';
    const next = JSON.stringify(raw);
    const pastLen = get().pastThemes.length;
    localStorage.setItem('deck.theme.v2', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'deck.theme.v2', newValue: next }));
    expect(get().theme.colors.bg).toBe('#0a0b0c');
    expect(get().pastThemes.length).toBe(pastLen);
  });
});
