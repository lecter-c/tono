import { render, screen, act } from '@testing-library/react';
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

  it('switches between customization tabs and updates 3D button shape', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.getByRole('tab', { name: /Temalar/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Görünüm/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Renk & Font/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Düzen/i })).toBeInTheDocument();
    const tab3d = screen.getByRole('tab', { name: /3D Tuşlar/i });
    await user.click(tab3d);
    const rockerBtn = screen.getByRole('button', { name: /Stüdyo Rocker/i });
    await user.click(rockerBtn);
    expect(useThemeStore.getState().theme.controls3D.shape).toBe('rocker');

    await user.click(screen.getByRole('button', { name: /Su Yüzeyi/i }));
    expect(useThemeStore.getState().theme.controls3D.playerStyle).toBe('water');
    await user.click(screen.getByRole('button', { name: /Derin Damla/i }));
    await user.click(screen.getByRole('button', { name: /Renkli Sıvı/i }));
    expect(useThemeStore.getState().theme.controls3D.organicProfiles.water.shapeVariant).toBe('alt1');
    expect(useThemeStore.getState().theme.controls3D.organicProfiles.water.surfaceVariant).toBe('tinted');

    // Switch to Liquid Glass and back to Water — Water's custom profile must be preserved
    await user.click(screen.getByRole('button', { name: /Sıvı Cam/i }));
    await user.click(screen.getByRole('button', { name: /Su Yüzeyi/i }));
    expect(useThemeStore.getState().theme.controls3D.organicProfiles.water.shapeVariant).toBe('alt1');
  });

  it('offers playlist stages and render quality in the layout tab', async () => {
    const user = userEvent.setup();
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: /Düzen/i }));
    await user.click(screen.getByRole('button', { name: 'Halka Sahne' }));
    await user.click(screen.getByRole('button', { name: 'Net' }));
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('ring');
    expect(useUiPreferencesStore.getState().renderQuality).toBe('sharp');
    act(() => useUiPreferencesStore.getState().resetUiPreferences());
  });

  it('renders schematic mini deck previews on theme cards without any images', async () => {
    const user = userEvent.setup();
    const { container } = render(<CustomizationStudio open onOpenChange={() => {}} />);
    await user.click(screen.getByRole('tab', { name: /Temalar/i }));
    expect(screen.getAllByTestId('theme-deck-preview').length).toBeGreaterThanOrEqual(18);
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('hides the tabs in simple mode until all settings are requested', async () => {
    const user = userEvent.setup();
    useUiPreferencesStore.getState().setStudioMode('simple');
    render(<CustomizationStudio open onOpenChange={() => {}} />);
    expect(screen.queryByRole('tab')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tüm ayarlar' }));
    expect(screen.getByRole('tab', { name: /Düzen/i })).toBeInTheDocument();
    expect(useUiPreferencesStore.getState().studioMode).toBe('advanced');
  });
});
