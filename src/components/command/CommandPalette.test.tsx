import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommandPalette } from './CommandPalette';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

describe('CommandPalette (Ctrl+K)', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('filters commands and activates a 30-minute sleep timer', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <CommandPalette
        open
        onOpenChange={onOpenChange}
        onToggleZen={() => {}}
        onToggleStudio={() => {}}
      />
    );

    const input = screen.getByPlaceholderText(/Komut, çalma listesi/i);
    await user.type(input, '30 Dakika');
    await user.click(screen.getByRole('button', { name: /30 Dakika/i }));

    expect(usePlayerStore.getState().sleepTimerEndsAt).not.toBeNull();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders grouped headers and closes via explicit close button', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <CommandPalette
        open
        onOpenChange={onOpenChange}
        onToggleZen={() => {}}
        onToggleStudio={() => {}}
      />
    );
    expect(screen.getByText('Hızlı Eylemler')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Komut paletini kapat/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
