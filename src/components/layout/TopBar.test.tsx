import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { TopBar } from './TopBar';

describe('TopBar visual theme gallery popover', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('opens the theme gallery popover, selects a theme, closes, and supports Esc', async () => {
    const user = userEvent.setup();
    render(
      <TopBar
        onOpenStudio={() => {}}
        onOpenConnect={() => {}}
      />
    );

    const trigger = screen.getByTestId('topbar-theme-trigger');
    await user.click(trigger);
    expect(screen.getByTestId('topbar-theme-popover')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Matcha Mist.*(Kâğıt|Gece) ·/i }));
    expect(useThemeStore.getState().activePresetId).toBe('matcha-mist');
    expect(screen.queryByTestId('topbar-theme-popover')).not.toBeInTheDocument();

    // Re-open and close with Escape, returning focus to trigger
    await user.click(trigger);
    expect(screen.getByTestId('topbar-theme-popover')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('topbar-theme-popover')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('TopBar Araçlar menüsü', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('Zen modu öğesini içerir ve tıklanınca Zen eylemini çağırır', async () => {
    const user = userEvent.setup();
    const onToggleZen = vi.fn();
    render(<TopBar onOpenStudio={() => {}} onOpenConnect={() => {}} onToggleZen={onToggleZen} />);

    await user.click(screen.getByRole('button', { name: 'Araçlar' }));
    // Üst gezinmedeki Zen düğmesi mobilde gizlenir; menü öğesi her ekranda vardır.
    const zenItem = screen
      .getAllByRole('button', { name: /Zen/ })
      .find((el) => el.classList.contains('tono-comic-menu__item'));
    expect(zenItem).toBeDefined();
    expect(zenItem).toHaveTextContent(/Zen/);
    await user.click(zenItem!);
    expect(onToggleZen).toHaveBeenCalledTimes(1);
  });
});

describe('TopBar tema etiketi', () => {
  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
  });

  it('hazır tema elle değişince "<Ad> +" gösterir; Presete dön temayı geri getirir', async () => {
    const user = userEvent.setup();
    useThemeStore.getState().applyPreset('catppuccin-mocha');
    const original = structuredClone(useThemeStore.getState().theme);
    useThemeStore.getState().setDesign({ tone: 'light' });
    render(<TopBar onOpenStudio={() => {}} onOpenConnect={() => {}} />);

    const trigger = screen.getByTestId('topbar-theme-trigger');
    expect(trigger).toHaveTextContent('Mocha Fanzin');
    expect(trigger).toHaveTextContent('+');

    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Presete dön' }));
    expect(useThemeStore.getState().theme).toEqual(original);
    expect(useThemeStore.getState().activePresetId).toBe('catppuccin-mocha');
    expect(screen.getByTestId('topbar-theme-trigger')).not.toHaveTextContent('+');
  });

  it('Araçlar menüsünde madde adı "Yerel Kütüphane"', async () => {
    const user = userEvent.setup();
    render(<TopBar onOpenStudio={() => {}} onOpenConnect={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Araçlar' }));
    const item = screen
      .getAllByRole('button', { name: /Yerel Kütüphane/ })
      .find((el) => el.classList.contains('tono-comic-menu__item'));
    expect(item).toBeDefined();
  });
});
