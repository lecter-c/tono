import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from './CommandPalette';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

function Harness() {
  useKeyboardShortcuts({ onToggleStudio: () => {} });
  return (
    <CommandPalette open onOpenChange={() => {}} onToggleZen={() => {}} onToggleStudio={() => {}} />
  );
}

describe('CommandPalette a11y', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    // @ts-expect-error cleanup of jsdom polyfill
    delete Element.prototype.scrollIntoView;
  });

  it('does not leak global shortcuts while the modal palette is open', () => {
    const setVolume = vi.fn();
    const toggleMute = vi.fn();
    usePlayerStore.setState({ setVolume, toggleMute });
    render(<Harness />);
    expect(document.querySelector('[role="dialog"][aria-modal="true"]')).not.toBeNull();
    const option = screen.getAllByRole('option')[0];
    option.focus();
    fireEvent.keyDown(option, { key: 'ArrowDown' });
    fireEvent.keyDown(option, { key: 'm' });
    expect(setVolume).not.toHaveBeenCalled();
    expect(toggleMute).not.toHaveBeenCalled();
  });

  it('scrolls the active option into view on ArrowDown', () => {
    render(<Harness />);
    const input = screen.getByRole('combobox');
    scrollIntoView.mockClear();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('options are not tabbable (tabindex -1)', () => {
    render(<Harness />);
    for (const o of screen.getAllByRole('option')) expect(o).toHaveAttribute('tabindex', '-1');
  });

  it('mouseenter does not scroll, ArrowDown does', () => {
    render(<Harness />);
    const input = screen.getByRole('combobox');
    const options = screen.getAllByRole('option');
    scrollIntoView.mockClear();
    fireEvent.mouseEnter(options[2]);
    expect(options[2]).toHaveAttribute('aria-selected', 'true');
    expect(scrollIntoView).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('groups options with role=group labelled by their header', () => {
    render(<Harness />);
    const groups = screen.getAllByRole('group');
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) {
      const id = g.getAttribute('aria-labelledby');
      expect(id).toBeTruthy();
      expect(document.getElementById(id as string)).not.toBeNull();
      expect(g.parentElement).toBe(screen.getByRole('listbox'));
    }
  });

  it('aria-activedescendant points at the active option', () => {
    render(<Harness />);
    const input = screen.getByRole('combobox');
    const list = screen.getByRole('listbox');
    expect(input).toHaveAttribute('aria-controls', list.id);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const options = screen.getAllByRole('option');
    expect(input.getAttribute('aria-activedescendant')).toBe(options[1].id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    expect(options[0]).toHaveAttribute('aria-selected', 'false');
  });

  it('clamps the active index when results shrink so Enter runs the last item', async () => {
    const user = userEvent.setup();
    const setSleepTimer = vi.fn();
    usePlayerStore.setState({ setSleepTimer });
    render(<Harness />);
    const input = screen.getByRole('combobox');
    for (let i = 0; i < 5; i++) fireEvent.keyDown(input, { key: 'ArrowUp' });
    await user.type(input, 'Uyku Zamanlayıcısını İptal');
    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThanOrEqual(1);
    const last = options[options.length - 1];
    expect(input.getAttribute('aria-activedescendant')).toBe(last.id);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(setSleepTimer).toHaveBeenCalledWith(null);
  });
});
