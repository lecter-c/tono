import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { DesignControls } from './DesignControls';

describe('DesignControls', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('segment tıklanınca setDesign çağrılır ve aria-checked güncellenir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    const group = screen.getByRole('radiogroup', { name: 'Köşeler' });
    const sharp = screen.getByRole('radio', { name: 'Keskin' });
    expect(group).toContainElement(sharp);
    expect(sharp).toHaveAttribute('aria-checked', 'false');

    await user.click(sharp);
    expect(useThemeStore.getState().theme.design.corners).toBe('sharp');
    expect(useThemeStore.getState().theme.layout.radius).toBe(2);
    expect(screen.getByRole('radio', { name: 'Keskin' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Yumuşak' })).toHaveAttribute('aria-checked', 'false');
  });

  it('ok tuşlarıyla gezinir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    await user.click(screen.getByRole('radio', { name: 'Koyu' }));
    await user.keyboard('{ArrowRight}');
    expect(useThemeStore.getState().theme.design.tone).toBe('oled');
    expect(screen.getByRole('radio', { name: 'OLED' })).toHaveAttribute('aria-checked', 'true');
  });

  it('vurgu rengi butonu aksanı değiştirir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    await user.click(screen.getByRole('button', { name: 'Vurgu rengi: Pembe' }));
    expect(useThemeStore.getState().theme.design.accent).toBe('#ec4899');
  });
});
