import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueueDrawer } from './QueueDrawer';
import { usePlayerStore } from '../../store/playerStore';
import type { Track } from '../../types/spotify';

const mk = (id: string): Track => ({ id, uri: `spotify:track:${id}`, name: `Parça ${id}`, artist: 'S', durationMs: 1000 });

describe('QueueDrawer', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    usePlayerStore.setState({ queueTracks: [mk('a'), mk('b'), mk('c')] });
  });

  it('moves focus to the moved track\'s new down button after reorder', async () => {
    const user = userEvent.setup();
    render(<QueueDrawer open onOpenChange={() => {}} />);
    const downs = screen.getAllByRole('button', { name: 'Aşağı taşı' });
    await user.click(downs[0]);
    expect(usePlayerStore.getState().queueTracks.map((t) => t.id)).toEqual(['b', 'a', 'c']);
    const after = screen.getAllByRole('button', { name: 'Aşağı taşı' });
    // 'a' is now at index 1; its down button is the second one (index 0 has down too).
    expect(document.activeElement).toBe(after[1]);
  });

  const mkLocal = (id: string): Track => ({ ...mk(id), uri: `local:${id}`, localUrl: `blob:${id}`, isLocal: true });
  const succeed = (t: Track) => {
    usePlayerStore.setState((s) => ({
      sessionTracksPlayed: s.sessionTracksPlayed + 1,
      playback: { ...s.playback, currentTrack: t, isPlaying: true },
    }));
    return true;
  };

  it('removes a local queue entry after a successful play', async () => {
    const user = userEvent.setup();
    usePlayerStore.setState({
      queueTracks: [mkLocal('a'), mkLocal('b'), mkLocal('c')],
      playTrack: vi.fn(async (t: Track) => succeed(t)),
    });
    render(<QueueDrawer open onOpenChange={() => {}} />);
    await user.click(screen.getByText('Parça b'));
    await waitFor(() => expect(usePlayerStore.getState().queueTracks.map((t) => t.id)).toEqual(['a', 'c']));
  });

  it('keeps a local queue entry when playTrack fails', async () => {
    const user = userEvent.setup();
    const playSpy = vi.fn(async () => false);
    usePlayerStore.setState({
      queueTracks: [mkLocal('a'), mkLocal('b'), mkLocal('c')],
      playTrack: playSpy,
    });
    render(<QueueDrawer open onOpenChange={() => {}} />);
    await user.click(screen.getByText('Parça b'));
    await waitFor(() => expect(playSpy).toHaveBeenCalled());
    expect(usePlayerStore.getState().queueTracks.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('does not remove spotify queue entries on click', async () => {
    const user = userEvent.setup();
    const playSpy = vi.fn(async (t: Track) => succeed(t));
    usePlayerStore.setState({ sessionMode: 'spotify', playTrack: playSpy });
    render(<QueueDrawer open onOpenChange={() => {}} />);
    await user.click(screen.getByText('Parça b'));
    await waitFor(() => expect(playSpy).toHaveBeenCalled());
    expect(usePlayerStore.getState().queueTracks.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('ArrowRight on a tab selects the next tab', async () => {
    const user = userEvent.setup();
    render(<QueueDrawer open onOpenChange={() => {}} />);
    const queueTab = screen.getByRole('tab', { name: 'Sıra' });
    queueTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Geçmiş' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });
});
