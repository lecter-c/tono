import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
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

    // Ton filtreleri: Kağıt / Gece
    await user.click(screen.getByRole('button', { name: 'Kağıt' }));
    expect(screen.queryByRole('button', { name: /Hyprland Void Zine.*(Kağıt|Gece) ·/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Alabaster Gazete.*(Kağıt|Gece) ·/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gece' }));
    expect(screen.getByRole('button', { name: /Hyprland Void Zine.*(Kağıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Alabaster Gazete.*(Kağıt|Gece) ·/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tümü' }));

    // Search for one of the new signature themes
    await user.type(screen.getByLabelText('Tema ara'), 'Petrol Copper');
    expect(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kağıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Porcelain Signal/i })).not.toBeInTheDocument();

    // Star favorite and clear search
    await user.click(screen.getByRole('button', { name: /Petrol Copper Baskı favorilere ekle/i }));
    await user.click(screen.getByRole('button', { name: 'Tema aramasını temizle' }));

    // Filter by Favorites
    await user.click(screen.getByRole('button', { name: /^Favoriler/i }));
    expect(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kağıt|Gece) ·/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hyprland Void/i })).not.toBeInTheDocument();

    // Pick theme
    await user.click(screen.getByRole('button', { name: /Petrol Copper Baskı.*(Kağıt|Gece) ·/i }));
    expect(useThemeStore.getState().activePresetId).toBe('petrol-copper');
    expect(onSelect).toHaveBeenCalledWith('petrol-copper');
  });
});
