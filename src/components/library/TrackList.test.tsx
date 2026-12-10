import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TrackList } from './TrackList';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { Track } from '../../types/spotify';

const virtualWindow = vi.hoisted(() => ({ range: null as [number, number] | null }));

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => ({
    getTotalSize: () => count * estimateSize(),
    scrollToIndex: vi.fn(),
    getVirtualItems: () => {
      const [from, to] = virtualWindow.range ?? [0, Math.min(count, 5) - 1];
      return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => {
        const index = from + i;
        return { index, start: index * estimateSize(), size: estimateSize(), key: index };
      });
    },
  }),
}));

const tracks: Track[] = Array.from({ length: 5 }, (_, i) => ({
  id: `t${i}`,
  uri: `spotify:track:t${i}`,
  name: `Parça ${i}`,
  artist: 'Sanatçı',
  durationMs: 1000,
}));

describe('TrackList range selection', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  function setup() {
    const onToggleSelect = vi.fn();
    const onSelectRange = vi.fn();
    render(
      <TrackList
        tracks={tracks}
        contextUri={null}
        emptyText="boş"
        selectedIds={new Set()}
        onToggleSelect={onToggleSelect}
        onSelectRange={onSelectRange}
      />
    );
    return { onToggleSelect, onSelectRange };
  }

  const row = (name: string) => screen.getByText(name).closest('[role="row"]') as HTMLElement;

  it('selects a forward range after a ctrl+click anchor', () => {
    const { onToggleSelect, onSelectRange } = setup();
    fireEvent.click(row('Parça 1'), { ctrlKey: true });
    expect(onToggleSelect).toHaveBeenCalledWith('t1');
    fireEvent.click(row('Parça 3'), { shiftKey: true });
    expect(onSelectRange).toHaveBeenCalledWith(['t1', 't2', 't3']);
  });

  it('selects a backward range', () => {
    const { onSelectRange } = setup();
    fireEvent.click(row('Parça 3'), { ctrlKey: true });
    fireEvent.click(row('Parça 1'), { shiftKey: true });
    expect(onSelectRange).toHaveBeenCalledWith(['t1', 't2', 't3']);
  });

  it('toggles and anchors when shift+click has no anchor', () => {
    const { onToggleSelect, onSelectRange } = setup();
    fireEvent.click(row('Parça 2'), { shiftKey: true });
    expect(onToggleSelect).toHaveBeenCalledWith('t2');
    expect(onSelectRange).not.toHaveBeenCalled();
    fireEvent.click(row('Parça 4'), { shiftKey: true });
    expect(onSelectRange).toHaveBeenCalledWith(['t2', 't3', 't4']);
  });
});

describe('TrackList keyboard access', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('plays on Enter, ignores Space (global shortcut), toggles selection with x and Ctrl+Space', () => {
    const playTrack = vi.fn();
    usePlayerStore.setState({ playTrack: playTrack as never });
    const onToggleSelect = vi.fn();
    render(<TrackList tracks={tracks} contextUri={null} emptyText="boş" selectedIds={new Set()} onToggleSelect={onToggleSelect} />);
    const row = screen.getByText('Parça 2').closest('[role="row"]') as HTMLElement;
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(playTrack).toHaveBeenCalledTimes(1);
    expect(playTrack).toHaveBeenCalledWith(tracks[2], tracks, null);
    const spaceNotCancelled = fireEvent.keyDown(row, { key: ' ' });
    expect(spaceNotCancelled).toBe(true);
    expect(playTrack).toHaveBeenCalledTimes(1);
    expect(onToggleSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(row, { key: 'x' });
    expect(onToggleSelect).toHaveBeenCalledWith('t2');
    fireEvent.keyDown(row, { key: ' ', ctrlKey: true });
    expect(onToggleSelect).toHaveBeenCalledTimes(2);
  });

  it('uses roving tabindex and owns ArrowDown/ArrowUp', () => {
    render(<TrackList tracks={tracks} contextUri={null} emptyText="boş" />);
    const rowAt = (i: number) => screen.getByText(`Parça ${i}`).closest('[role="row"]') as HTMLElement;
    expect(rowAt(0).tabIndex).toBe(0);
    expect(rowAt(1).tabIndex).toBe(-1);
    rowAt(0).focus();
    const notCancelled = fireEvent.keyDown(rowAt(0), { key: 'ArrowDown' });
    expect(notCancelled).toBe(false);
    expect(rowAt(1).tabIndex).toBe(0);
    expect(rowAt(0).tabIndex).toBe(-1);
    fireEvent.keyDown(rowAt(1), { key: 'End' });
    expect(rowAt(4).tabIndex).toBe(0);
  });

  it('eylem düğmeleri tab durağı değil; ArrowRight eylemlere, ←/→/Home/End eylemler arasında gezer', () => {
    render(<TrackList tracks={tracks} contextUri={null} emptyText="boş" />);
    const rowAt = (i: number) => screen.getByText(`Parça ${i}`).closest('[role="row"]') as HTMLElement;
    const acts = (i: number) => Array.from(rowAt(i).querySelectorAll<HTMLElement>('.cl-actions button'));
    expect(acts(0).length).toBeGreaterThanOrEqual(3);
    expect(acts(0).every((b) => b.tabIndex === -1)).toBe(true);
    rowAt(0).focus();
    fireEvent.keyDown(rowAt(0), { key: 'ArrowDown' });
    fireEvent.keyDown(rowAt(1), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(acts(1)[0]);
    fireEvent.keyDown(acts(1)[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(acts(1)[1]);
    fireEvent.keyDown(acts(1)[1], { key: 'End' });
    expect(document.activeElement).toBe(acts(1)[acts(1).length - 1]);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home' });
    expect(document.activeElement).toBe(acts(1)[0]);
    fireEvent.keyDown(acts(1)[0], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(rowAt(1));
  });

  it('opens the context menu with the ContextMenu key and closes it on Escape, restoring focus', async () => {
    render(<TrackList tracks={tracks} contextUri={null} emptyText="boş" />);
    const row = screen.getByText('Parça 1').closest('[role="row"]') as HTMLElement;
    row.focus();
    fireEvent.keyDown(row, { key: 'ContextMenu' });
    const menu = await screen.findByRole('menu');
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(menu, { key: 'a' });
    expect(screen.queryByRole('menu')).not.toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    expect(document.activeElement).toBe(row);
  });

  it('returns focus to the row after a menu item action', async () => {
    render(<TrackList tracks={tracks} contextUri={null} emptyText="boş" />);
    const row = screen.getByText('Parça 1').closest('[role="row"]') as HTMLElement;
    row.focus();
    fireEvent.keyDown(row, { key: 'ContextMenu' });
    await screen.findByRole('menu');
    fireEvent.click(screen.getAllByRole('menuitem')[1]);
    expect(screen.queryByRole('menu')).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    expect(document.activeElement).toBe(row);
  });

  it('closes the context menu when focus leaves it', async () => {
    render(
      <>
        <TrackList tracks={tracks} contextUri={null} emptyText="boş" />
        <button type="button">dış</button>
      </>,
    );
    const row = screen.getByText('Parça 1').closest('[role="row"]') as HTMLElement;
    row.focus();
    fireEvent.keyDown(row, { key: 'ContextMenu' });
    await screen.findByRole('menu');
    const items = screen.getAllByRole('menuitem');
    fireEvent.focusOut(items[0], { relatedTarget: items[1] });
    expect(screen.queryByRole('menu')).not.toBeNull();
    fireEvent.focusOut(items[1], { relatedTarget: screen.getByText('dış') });
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('TrackList virtual window', () => {
  const many: Track[] = Array.from({ length: 50 }, (_, i) => ({
    id: `m${i}`,
    uri: `spotify:track:m${i}`,
    name: `Uzun ${i}`,
    artist: 'Sanatçı',
    durationMs: 1000,
  }));
  const rowAt = (i: number) => screen.queryByText(`Uzun ${i}`)?.closest('[role="row"]') as HTMLElement | null;

  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
    virtualWindow.range = null;
  });

  it('keeps a rendered row tabbable when the active index is outside the window', () => {
    virtualWindow.range = [20, 24];
    render(<TrackList tracks={many} contextUri={null} emptyText="boş" />);
    expect(rowAt(20)!.tabIndex).toBe(0);
    expect(rowAt(21)!.tabIndex).toBe(-1);
  });

  it('focuses the last row after End once it gets rendered', async () => {
    virtualWindow.range = [0, 4];
    const { rerender } = render(<TrackList tracks={many} contextUri={null} emptyText="boş" />);
    rowAt(0)!.focus();
    fireEvent.keyDown(rowAt(0)!, { key: 'End' });
    expect(screen.queryByText('Uzun 49')).toBeNull();
    virtualWindow.range = [45, 49];
    rerender(<TrackList tracks={many} contextUri={null} emptyText="boş" />);
    await waitFor(() => expect(document.activeElement).toBe(rowAt(49)));
  });
});
