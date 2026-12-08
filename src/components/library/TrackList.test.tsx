import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TrackList } from './TrackList';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { Track } from '../../types/spotify';

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count, estimateSize }: { count: number; estimateSize: () => number }) => ({
    getTotalSize: () => count * estimateSize(),
    scrollToIndex: vi.fn(),
    getVirtualItems: () =>
      Array.from({ length: Math.min(count, 5) }, (_, index) => ({
        index,
        start: index * estimateSize(),
        size: estimateSize(),
        key: index,
      })),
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
