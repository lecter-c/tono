import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { PAPER_BG_LABELS, PAPER_BG_MODES } from '../../lib/backgroundModes';
import { DesignTab } from './DesignTab';
import { LayoutTab } from './LayoutTab';
import { VisualTab } from './VisualTab';

beforeEach(() => {
  localStorage.clear();
  act(() => useThemeStore.getState().resetTheme());
});

describe('Görsel sekmesi', () => {
  it('başlık tona göre: Gece/OLED "Zemin Dokuları", açık "Kâğıt Arka Planları"', () => {
    act(() => useThemeStore.getState().setDesign({ tone: 'dark' }));
    const { unmount } = render(<VisualTab searchQuery="" />);
    expect(screen.getByText('Zemin Dokuları')).toBeTruthy();
    expect(screen.queryByText('Kâğıt Arka Planları')).toBeNull();
    unmount();
    act(() => useThemeStore.getState().setDesign({ tone: 'oled' }));
    const second = render(<VisualTab searchQuery="" />);
    expect(screen.getByText('Zemin Dokuları')).toBeTruthy();
    second.unmount();
    act(() => useThemeStore.getState().setDesign({ tone: 'light' }));
    render(<VisualTab searchQuery="" />);
    expect(screen.getByText('Kâğıt Arka Planları')).toBeTruthy();
  });

  it('Arka Plan yalnızca kâğıt modlarını listeler ve her biri durumu yazar', async () => {
    const user = userEvent.setup();
    render(<VisualTab searchQuery="" />);
    for (const mode of PAPER_BG_MODES) {
      await user.click(screen.getByRole('button', { name: PAPER_BG_LABELS[mode] }));
      expect(useThemeStore.getState().theme.surface.backgroundMode).toBe(mode);
    }
    for (const old of ['Sıvı İpek', 'Plazma', '3D Cam Küreler', 'Aurora Işık', 'CRT Tarama', 'İplik Dalgaları']) {
      expect(screen.queryByRole('button', { name: new RegExp(old) })).toBeNull();
    }
  });

  it('dört çizgi roman kabuğu listelenir ve shellDesign yazar', async () => {
    const user = userEvent.setup();
    render(<VisualTab searchQuery="" />);
    for (const [label, shell] of [['Klasik Panel', 'hardware'], ['Gazete Sayfası', 'editorial'], ['Manga', 'tactical'], ['Kolaj', 'spatial']] as const) {
      await user.click(screen.getByRole('button', { name: label }));
      expect(useThemeStore.getState().theme.layout.shellDesign).toBe(shell);
    }
    expect(screen.queryByRole('button', { name: /Analog Deck|Taktik HUD|Spatial Cam/ })).toBeNull();
  });

  it('ölü kontroller gizli: Panel Opaklığı ve Uiverse stilleri', () => {
    render(<VisualTab searchQuery="" />);
    expect(screen.queryByText('Panel Opaklığı')).toBeNull();
    expect(screen.queryByText(/Uiverse/)).toBeNull();
  });

  it('görünen kaydırıcılar (efekt şiddeti, gren, vinyet) durumu yazar', async () => {
    const user = userEvent.setup();
    render(<VisualTab searchQuery="" />);
    await user.click(screen.getByText('Kâğıt Dokusu & Kenar Yanığı'));
    for (const [label, key] of [['Arka Plan Efekt Şiddeti', 'backgroundIntensity'], ['Kâğıt Greni', 'filmGrain'], ['Kenar Yanığı (Vinyet)', 'vignette']] as const) {
      const thumb = screen.getByRole('slider', { name: label });
      const before = useThemeStore.getState().theme.surface[key];
      thumb.focus();
      await user.keyboard(before > 0.05 ? '{ArrowLeft}{ArrowLeft}' : '{ArrowRight}{ArrowRight}');
      expect(useThemeStore.getState().theme.surface[key], label).not.toBe(before);
    }
  });
});

describe('Tasarım ve Düzen sekmeleri: gizlenen ölü kontroller', () => {
  it('3D tuş renkleri, emisyon ve Başlık Kalınlığı yok; kart başlıkları güncel', () => {
    render(<DesignTab searchQuery="" />);
    expect(screen.queryByText('Tuş Gövdesi')).toBeNull();
    expect(screen.queryByText('Tuş Yuvası')).toBeNull();
    expect(screen.queryByText('Sembol Rengi')).toBeNull();
    expect(screen.queryByText(/Emisyon/)).toBeNull();
    expect(screen.queryByText('Başlık Kalınlığı')).toBeNull();
    expect(screen.queryByText(/3D/)).toBeNull();
    expect(screen.getByText('Renk Paleti')).toBeTruthy();
  });

  it('Kenarlık Kalınlığı durumu yazar; ölü Köşe Yuvarlaklığı yok', async () => {
    const user = userEvent.setup();
    render(<LayoutTab searchQuery="" />);
    await user.click(screen.getByText('Pencere Geometrisi (Hyprland)'));
    expect(screen.queryByText('Köşe Yuvarlaklığı')).toBeNull();
    const thumb = screen.getByRole('slider', { name: 'Kenarlık Kalınlığı' });
    const before = useThemeStore.getState().theme.layout.borderWidth;
    thumb.focus();
    await user.keyboard(before >= 3 ? '{ArrowLeft}' : '{ArrowRight}');
    expect(useThemeStore.getState().theme.layout.borderWidth).toBe(before >= 3 ? before - 1 : before + 1);
  });
});
