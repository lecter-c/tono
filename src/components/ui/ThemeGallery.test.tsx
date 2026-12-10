import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { ThemeGallery } from './ThemeGallery';

describe('ThemeGallery', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('filters by search, light/dark, favorites, and applies selected preset without images', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { container } = render(<ThemeGallery onSelect={onSelect} />);

    expect(container.querySelectorAll('img')).toHaveLength(0);

    // Gruplar: Arşiv yok; Çizgi Roman (5) ve Baskı Atölyesi (35)
    expect(screen.queryByText(/Arşiv/)).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Çizgi Roman temaları' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Baskı Atölyesi temaları' })).toBeInTheDocument();
    expect(screen.getByText('Baskı Atölyesi · 35')).toBeInTheDocument();

    // Ton filtreleri: Kâğıt / Gece
    await user.click(screen.getByRole('button', { name: 'Kâğıt' }));
    expect(screen.queryByRole('button', { name: /Kara Sayfa Zini.*(Kâğıt|Gece) ·/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Alabaster Gazete.*(Kâğıt|Gece) ·/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gece' }));
    expect(screen.getByRole('button', { name: /Kara Sayfa Zini.*(Kâğıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Alabaster Gazete.*(Kâğıt|Gece) ·/i })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole('group', { name: 'Tema filtreleri' })).getByRole('button', { name: 'Tümü' }));

    // Search for one of the new signature themes
    await user.type(screen.getByLabelText('Tema ara'), 'Petrol Copper');
    expect(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kâğıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Porcelain Signal/i })).not.toBeInTheDocument();

    // Star favorite and clear search
    await user.click(screen.getByRole('button', { name: /Petrol Copper Baskı favorilere ekle/i }));
    await user.click(screen.getByRole('button', { name: 'Tema aramasını temizle' }));

    // Filter by Favorites
    await user.click(screen.getByRole('button', { name: /^Favoriler/i }));
    expect(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kâğıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kara Sayfa/i })).not.toBeInTheDocument();

    // Pick theme
    await user.click(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kâğıt|Gece) ·/i }));
    expect(useThemeStore.getState().activePresetId).toBe('petrol-copper');
    expect(onSelect).toHaveBeenCalledWith('petrol-copper');
  });

  it('kabuk çipi Manga yalnız tactical temaları listeler', async () => {
    const user = userEvent.setup();
    const { container } = render(<ThemeGallery />);
    await user.click(container.querySelector('[data-shell-filter="tactical"]') as HTMLElement);
    const cards = Array.from(container.querySelectorAll('.tg-card'));
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(c.getAttribute('data-shell')).toBe('tactical');
  });

  it('yasak estetik sözcükleri hiçbir tema adında yoktur ve kimlikler korunur', () => {
    const banned = /glass|neon|void|crt|prism|cyber|liquid|hyprland|phosphor|tokyo/i;
    for (const p of BUILT_IN_PRESETS) expect(p.name, p.id).not.toMatch(banned);
    const ids = BUILT_IN_PRESETS.map((p) => p.id);
    for (const id of ['hyprland-glass', 'cyber-neon', 'phosphor-mono', 'glacial-prism', 'hyprland-void']) {
      expect(ids).toContain(id);
    }
  });
});
