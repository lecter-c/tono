import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { CustomizationStudio } from './CustomizationStudio';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';

describe('CustomizationStudio', () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
    useUiPreferencesStore.getState().setStudioMode('advanced');
  });

  it('switches between customization tabs', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    for (const name of ['Tasarım', 'Düzen', 'Görsel', 'Gelişmiş']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('tab', { name: 'Oynatıcı' })).toBeNull();
  });

  it('writes the tactile sound preference from the Gelişmiş tab', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Gelişmiş' }));
    const sw = screen.getByRole('switch', { name: 'Tuş sesi' });
    const before = useUiPreferencesStore.getState().tactileSound;
    await user.click(sw);
    expect(useUiPreferencesStore.getState().tactileSound).toBe(!before);
    act(() => useUiPreferencesStore.getState().resetUiPreferences());
  });

  it('offers playlist stages and render quality in the layout tab', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Düzen' }));
    await user.click(screen.getByRole('button', { name: 'Sahne' }));
    await user.click(screen.getByRole('button', { name: 'Net' }));
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('ring');
    expect(useUiPreferencesStore.getState().renderQuality).toBe('sharp');
    act(() => useUiPreferencesStore.getState().resetUiPreferences());
  });

  it('renders schematic mini deck previews on theme cards without any images', async () => {
    const user = userEvent.setup();
    const { container } = render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Tasarım' }));
    expect(screen.getAllByTestId('theme-deck-preview').length).toBeGreaterThanOrEqual(18);
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('hides the tabs in simple mode until all settings are requested', async () => {
    const user = userEvent.setup();
    useUiPreferencesStore.getState().setStudioMode('simple');
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.queryByRole('tab')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tüm ayarlar' }));
    expect(screen.getByRole('tab', { name: 'Düzen' })).toBeInTheDocument();
    expect(useUiPreferencesStore.getState().studioMode).toBe('advanced');
  });

  it('opens on the Tasarım tab by default', () => {
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Tasarım' })).toHaveAttribute('data-state', 'active');
    expect(screen.getByText('Tasarım dili')).toBeInTheDocument();
  });

  it('keeps every studio card reachable by search after the regrouping', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    const search = screen.getByPlaceholderText(/Ayar ara/);
    for (const [tab, titles] of Object.entries(CARD_TITLES_BY_TAB)) {
      await user.click(screen.getByRole('tab', { name: tab }));
      for (const title of titles) {
        fireEvent.change(search, { target: { value: title } });
        expect(screen.getAllByText(title).length, `${tab} / ${title}`).toBeGreaterThan(0);
      }
    }
  });

  it('resets the scroll container to the top on every tab change', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    const body = document.querySelector('.tm-body') as HTMLElement;
    expect(body).not.toBeNull();
    body.scrollTop = 240;
    await user.click(screen.getByRole('tab', { name: 'Düzen' }));
    expect(body.scrollTop).toBe(0);
    body.scrollTop = 180;
    screen.getByRole('tab', { name: 'Düzen' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Görsel' })).toHaveAttribute('data-state', 'active');
    expect(body.scrollTop).toBe(0);
  });

  it('moves workspace density into the Düzen tab', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Düzen' }));
    await user.click(screen.getByRole('radio', { name: 'Geniş' }));
    expect(useUiPreferencesStore.getState().workspaceDensity).toBe('wide');
    act(() => useUiPreferencesStore.getState().resetUiPreferences());
  });
});

/** Yeniden gruplamadan önceki tüm StudioCard başlıkları, yeni sekmelerine göre. */
const CARD_TITLES_BY_TAB: Record<string, string[]> = {
  Tasarım: ['Tasarım dili', 'Tema Galerisi', 'Kendi Temanı Kaydet & Otomasyon', 'Arayüz & 3D Renk Paleti', 'Yazı Tipi & Tipografi'],
  Düzen: ['Düzen şablonları', 'Yerleşim & Çark Animasyonu', 'Liste Sahnesi & Ekran Netliği', 'Pencere Geometrisi (Hyprland)', 'Görünürlük Anahtarları'],
  Görsel: ['Özgün Arayüz Tasarımı', 'Arka Plan Efektleri', 'Vitrin 3D Objeleri & Görselleştirici', 'Opaklık & Film Dokusu', 'Uiverse Arayüz Stilleri'],
  Gelişmiş: ['Canlı Özel CSS & JSON', 'Yedekle & Geri Yükle'],
};
