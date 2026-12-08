import { describe, it, expect, beforeEach } from 'vitest';
import {
  ZEN_PREFS_STORAGE_KEY,
  MAX_ZEN_SCALE,
  MIN_ZEN_SCALE,
  clampZenScale,
  useZenPreferencesStore,
} from './zenPreferencesStore';
import { useThemeStore } from './themeStore';

describe('zenPreferencesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useZenPreferencesStore.getState().resetPreferences();
  });

  it('clamps scale within 0.65..1.75 and keeps per-layout preferences independent', () => {
    expect(clampZenScale(0.2)).toBe(MIN_ZEN_SCALE);
    expect(clampZenScale(3.5)).toBe(MAX_ZEN_SCALE);
    expect(clampZenScale(Number.NaN)).toBe(1);

    useZenPreferencesStore.getState().setScaleForMode('stage', 1.35);
    useZenPreferencesStore.getState().setScaleForMode('panoramic', 0.85);
    expect(useZenPreferencesStore.getState().scaleByMode.stage).toBe(1.35);
    expect(useZenPreferencesStore.getState().scaleByMode.panoramic).toBe(0.85);
    expect(useZenPreferencesStore.getState().scaleByMode.compact).toBe(1);

    // Resetting one layout only resets that layout
    useZenPreferencesStore.getState().resetScaleForMode('stage');
    expect(useZenPreferencesStore.getState().scaleByMode.stage).toBe(1);
    expect(useZenPreferencesStore.getState().scaleByMode.panoramic).toBe(0.85);
  });

  it('persists preferences across reloads and recovers cleanly from corrupted storage', () => {
    useZenPreferencesStore.getState().setScaleForMode('stage', 1.5);
    useZenPreferencesStore.getState().setBalanceBackground(false);
    useZenPreferencesStore.getState().reloadFromStorage();

    expect(useZenPreferencesStore.getState().scaleByMode.stage).toBe(1.5);
    expect(useZenPreferencesStore.getState().balanceBackground).toBe(false);

    localStorage.setItem(ZEN_PREFS_STORAGE_KEY, '{corrupted json');
    useZenPreferencesStore.getState().reloadFromStorage();
    expect(useZenPreferencesStore.getState().scaleByMode.stage).toBe(1);
    expect(useZenPreferencesStore.getState().balanceBackground).toBe(true);
  });

  it('preserves Zen scale when switching theme presets', () => {
    useZenPreferencesStore.getState().setScaleForMode('stage', 1.45);
    useThemeStore.getState().applyPreset('catppuccin-mocha');
    expect(useZenPreferencesStore.getState().scaleByMode.stage).toBe(1.45);
  });

  it('keeps lyrics off by default, persists the choice and rejects invalid values', () => {
    expect(useZenPreferencesStore.getState().lyricsEnabled).toBe(false);

    useZenPreferencesStore.getState().setLyricsEnabled(true);
    useZenPreferencesStore.getState().reloadFromStorage();
    expect(useZenPreferencesStore.getState().lyricsEnabled).toBe(true);

    // Other setters must not clobber it
    useZenPreferencesStore.getState().setBalanceBackground(false);
    useZenPreferencesStore.getState().setScaleForMode('stage', 1.2);
    useZenPreferencesStore.getState().reloadFromStorage();
    expect(useZenPreferencesStore.getState().lyricsEnabled).toBe(true);

    localStorage.setItem(
      ZEN_PREFS_STORAGE_KEY,
      JSON.stringify({ lyricsEnabled: 'yes', balanceBackground: true }),
    );
    useZenPreferencesStore.getState().reloadFromStorage();
    expect(useZenPreferencesStore.getState().lyricsEnabled).toBe(false);
  });
});
