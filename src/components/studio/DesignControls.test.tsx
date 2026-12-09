import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { DesignControls } from './DesignControls';
import { applyThemeToDocument } from '../../lib/theme-css';
import { COMIC_SHADOW_STORAGE_KEY, sanitizeComicShadow, useComicShadowStore } from '../../lib/comicShadow';

describe('DesignControls', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('segment tıklanınca setDesign çağrılır ve aria-checked güncellenir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    const group = screen.getByRole('radiogroup', { name: 'Köşeler' });
    // Varsayılan (Gazete Kâğıdı) köşeleri keskin (yarıçap 4).
    const sharp = screen.getByRole('radio', { name: 'Keskin' });
    const soft = screen.getByRole('radio', { name: 'Yumuşak' });
    expect(group).toContainElement(soft);
    expect(sharp).toHaveAttribute('aria-checked', 'true');
    expect(soft).toHaveAttribute('aria-checked', 'false');

    await user.click(soft);
    expect(useThemeStore.getState().theme.design.corners).toBe('soft');
    expect(useThemeStore.getState().theme.layout.radius).toBe(10);
    expect(screen.getByRole('radio', { name: 'Yumuşak' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Keskin' })).toHaveAttribute('aria-checked', 'false');
  });

  it('ok tuşlarıyla gezinir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    await user.click(screen.getByRole('radio', { name: 'Gece (koyu)' }));
    expect(useThemeStore.getState().theme.design.tone).toBe('dark');
    await user.keyboard('{ArrowLeft}');
    expect(useThemeStore.getState().theme.design.tone).toBe('light');
    expect(screen.getByRole('radio', { name: 'Kağıt (açık)' })).toHaveAttribute('aria-checked', 'true');
  });

  it('neon/cam dilinden kalan seçenekler görünmez; Baskı, 3D Tuş, Gölge ve önerilen Çizgi Roman var', () => {
    render(<DesignControls />);
    expect(screen.queryByRole('radiogroup', { name: 'Işıma' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Cam' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Neon' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'OLED' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Baskı' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '3D Tuş' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Gölge' })).toBeInTheDocument();
    const fonts = screen.getByRole('radiogroup', { name: 'Yazı' });
    expect(fonts.querySelector('button')?.textContent).toContain('Çizgi Roman');
    expect(fonts.textContent).toContain('Önerilen');
  });

  it("kayıtlı 'glass' malzeme Baskı görünür; değer ancak kullanıcı değiştirince yazılır", async () => {
    const user = userEvent.setup();
    act(() => useThemeStore.getState().setDesign({ material: 'glass' }));
    render(<DesignControls />);
    expect(screen.getByRole('radio', { name: 'Baskı' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '3D Tuş' })).toHaveAttribute('aria-checked', 'false');
    expect(useThemeStore.getState().theme.design.material).toBe('glass');
    await user.click(screen.getByRole('radio', { name: 'Baskı' }));
    expect(useThemeStore.getState().theme.design.material).toBe('flat');
  });

  it("kayıtlı 'oled' ton Gece görünür", () => {
    act(() => useThemeStore.getState().setDesign({ tone: 'oled' }));
    render(<DesignControls />);
    expect(screen.getByRole('radio', { name: 'Gece (koyu)' })).toHaveAttribute('aria-checked', 'true');
    expect(useThemeStore.getState().theme.design.tone).toBe('oled');
  });

  it('Gece Baskısı: arayüzde Gece seçili ve data-tone dark (tutarlı)', () => {
    act(() => useThemeStore.getState().applyPreset('zine-gece'));
    render(<DesignControls />);
    expect(screen.getByRole('radio', { name: 'Gece (koyu)' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Kağıt (açık)' })).toHaveAttribute('aria-checked', 'false');
    const el = document.createElement('div');
    applyThemeToDocument(useThemeStore.getState().theme, el);
    expect(el.dataset.tone).toBe('dark');
  });

  it('gölge tercihi sanitize edilir, saklanır ve --shadow-scale yazar', async () => {
    expect(sanitizeComicShadow('bold')).toBe('bold');
    expect(sanitizeComicShadow('none')).toBe('none');
    expect(sanitizeComicShadow('<x>')).toBe('hard');
    expect(sanitizeComicShadow(5)).toBe('hard');
    expect(sanitizeComicShadow(null)).toBe('hard');
    const user = userEvent.setup();
    render(<DesignControls />);
    await user.click(screen.getByRole('radio', { name: 'Kalın' }));
    expect(localStorage.getItem(COMIC_SHADOW_STORAGE_KEY)).toBe('bold');
    expect(document.documentElement.style.getPropertyValue('--shadow-scale')).toBe('1.6');
    await user.click(screen.getByRole('radio', { name: 'Yok' }));
    expect(document.documentElement.style.getPropertyValue('--shadow-scale')).toBe('0');
    act(() => useComicShadowStore.getState().setShadow('hard'));
    expect(document.documentElement.style.getPropertyValue('--shadow-scale')).toBe('1');
  });

  it('vurgu rengi butonu aksanı değiştirir', async () => {
    const user = userEvent.setup();
    render(<DesignControls />);
    await user.click(screen.getByRole('button', { name: 'Vurgu rengi: Pembe' }));
    expect(useThemeStore.getState().theme.design.accent).toBe('#ec4899');
  });
});
