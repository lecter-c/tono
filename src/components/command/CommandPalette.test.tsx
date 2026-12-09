import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommandPalette } from './CommandPalette';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';
import type { SpotifyApiClient } from '../../lib/spotify-api';
import type { Track } from '../../types/spotify';

const mkTrack = (id: string, name: string, extra: Partial<Track> = {}): Track => ({
  id,
  uri: `spotify:track:${id}`,
  name,
  artist: 'Test Sanatçı',
  durationMs: 1000,
  ...extra,
});

const renderPalette = () =>
  render(
    <CommandPalette open onOpenChange={() => {}} onToggleZen={() => {}} onToggleStudio={() => {}} />
  );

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

    const input = screen.getByPlaceholderText(/Parça, liste, tema/i);
    await user.type(input, '30 Dakika');
    await user.click(screen.getByRole('option', { name: /30 Dakika/i }));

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

  it('finds a local track by query', async () => {
    usePlayerStore.setState({
      localTracks: [mkTrack('loc1', 'Zzyzx Yerel Şarkı', { isLocal: true, localUrl: 'blob:x' })],
    });
    const user = userEvent.setup();
    renderPalette();
    await user.type(screen.getByPlaceholderText(/Parça, liste, tema/i), 'zzyzx');
    expect(screen.getByText('Yerel Parçalar')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Zzyzx Yerel Şarkı/ })).toBeInTheDocument();
  });

  it('Enter plays and Shift+Enter queues the active track', async () => {
    const playTrack = vi.fn();
    const addToQueue = vi.fn();
    usePlayerStore.setState({
      playTrack,
      addToQueue,
      localTracks: [mkTrack('loc1', 'Zzyzx Yerel Şarkı', { isLocal: true, localUrl: 'blob:x' })],
    });
    const user = userEvent.setup();
    renderPalette();
    const input = screen.getByPlaceholderText(/Parça, liste, tema/i);
    await user.type(input, 'zzyzx');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(playTrack).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(addToQueue).toHaveBeenCalledTimes(1);
  });

  it('iş akışı bir adımı başarısız olsa da kalan adımları çalıştırır ve kısmi uyarı verir', async () => {
    const setVolume = vi.fn().mockRejectedValue(new Error('boom'));
    const pushToast = vi.fn();
    const setSleepTimer = vi.fn();
    usePlayerStore.setState({ setVolume, pushToast, setSleepTimer } as never);
    useEqAndMacroStore.setState({
      macros: [{ id: 'm-test', name: 'Deneme', volume: 0.5, sleepMinutes: 20 }],
    } as never);
    const user = userEvent.setup();
    renderPalette();
    await user.type(screen.getByPlaceholderText(/Parça, liste, tema/i), 'Deneme');
    await user.click(screen.getByRole('option', { name: /İş Akışı: Deneme/ }));
    await waitFor(() => expect(pushToast).toHaveBeenCalled());
    expect(setVolume).toHaveBeenCalledWith(0.5);
    expect(setSleepTimer).toHaveBeenCalledWith(20);
    expect(pushToast).toHaveBeenCalledWith('İş akışı kısmen uygulandı.', 'info');
  });

  it('shows Spotify search results after the debounce', async () => {
    const searchTracks = vi.fn().mockResolvedValue([mkTrack('rem1', 'Uzak Qwerty Parça')]);
    usePlayerStore.setState({ apiClient: { searchTracks } as unknown as SpotifyApiClient });
    const user = userEvent.setup();
    renderPalette();
    await user.type(screen.getByPlaceholderText(/Parça, liste, tema/i), 'qwerty');
    await waitFor(() => expect(screen.getByText('Spotify Arama')).toBeInTheDocument(), {
      timeout: 2000,
    });
    expect(screen.getByRole('option', { name: /Uzak Qwerty Parça/ })).toBeInTheDocument();
    // Debounced: one request for the final query, not one per keystroke.
    expect(searchTracks).toHaveBeenCalledTimes(1);
    expect(searchTracks.mock.calls[0][0]).toBe('qwerty');
    await act(async () => {});
    usePlayerStore.setState({ apiClient: null });
  });
});
