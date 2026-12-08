import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LayoutPresetsCard } from './LayoutPresetsCard';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';

describe('LayoutPresetsCard', () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
    useUiPreferencesStore.getState().resetUiPreferences();
  });

  it('applies the preset on click and marks it pressed', async () => {
    const user = userEvent.setup();
    render(<LayoutPresetsCard />);
    await user.click(screen.getByRole('button', { name: /Sahne/ }));
    expect(useUiPreferencesStore.getState().playlistBarMode).toBe('ring');
    expect(useThemeStore.getState().theme.layout.sidebarPosition).toBe('hidden');
    expect(screen.getByRole('button', { name: /Sahne/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Klasik/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('is undoable for the theme part', async () => {
    const user = userEvent.setup();
    render(<LayoutPresetsCard />);
    await user.click(screen.getByRole('button', { name: /Kütüphane/ }));
    expect(useThemeStore.getState().theme.layout.listDockPosition).toBe('left');
    useThemeStore.getState().undoTheme();
    expect(useThemeStore.getState().theme.layout.listDockPosition).not.toBe('left');
  });
});
