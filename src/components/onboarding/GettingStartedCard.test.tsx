import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GettingStartedCard } from './GettingStartedCard';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import type { Track } from '../../types/spotify';

describe('GettingStartedCard', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
    usePlayerStore.setState({ sessionMode: 'demo', mode: 'demo', localTracks: [], localFolders: [] });
  });

  it('shows for a fresh demo session and hides with the close button', async () => {
    const user = userEvent.setup();
    render(<GettingStartedCard onOpenConnect={() => {}} />);
    expect(screen.getByText("Tono'ya hoş geldin")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Kartı kapat' }));
    expect(screen.queryByText("Tono'ya hoş geldin")).toBeNull();
    expect(useUiPreferencesStore.getState().onboardingDismissed).toBe(true);
  });

  it('stays hidden when local tracks exist', () => {
    usePlayerStore.setState({ localTracks: [{ id: 'l1' } as unknown as Track] });
    render(<GettingStartedCard onOpenConnect={() => {}} />);
    expect(screen.queryByText("Tono'ya hoş geldin")).toBeNull();
  });

  it('opens the Spotify connect flow', async () => {
    const user = userEvent.setup();
    const onOpenConnect = vi.fn();
    render(<GettingStartedCard onOpenConnect={onOpenConnect} />);
    await user.click(screen.getByRole('button', { name: "Spotify'ı bağla" }));
    expect(onOpenConnect).toHaveBeenCalledTimes(1);
  });
});
