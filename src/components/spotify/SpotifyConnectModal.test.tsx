import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePlayerStore } from '../../store/playerStore';
import { isValidClientId, SpotifyConnectModal } from './SpotifyConnectModal';

describe('isValidClientId', () => {
  it('accepts a 32-char hex id (with surrounding spaces)', () => {
    expect(isValidClientId('0123456789abcdef0123456789ABCDEF')).toBe(true);
    expect(isValidClientId('  0123456789abcdef0123456789abcdef ')).toBe(true);
  });
  it('rejects wrong length or characters', () => {
    expect(isValidClientId('')).toBe(false);
    expect(isValidClientId('abc')).toBe(false);
    expect(isValidClientId('0123456789abcdef0123456789abcdeg')).toBe(false);
  });
});

describe('SpotifyConnectModal', () => {
  afterEach(() => vi.restoreAllMocks());

  it('Bağlantıyı Kes onay ister; reddedilirse kesmez', async () => {
    const disconnect = vi.fn();
    usePlayerStore.setState({ sessionMode: 'spotify', mode: 'spotify', disconnectSpotify: disconnect } as never);
    const onOpenChange = vi.fn();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const user = userEvent.setup();
    render(<SpotifyConnectModal open onOpenChange={onOpenChange} />);
    const btn = screen.getByRole('button', { name: /Bağlantıyı Kes/ });
    await user.click(btn);
    expect(confirm).toHaveBeenCalledWith('Spotify bağlantısı kesilsin mi?');
    expect(disconnect).not.toHaveBeenCalled();
    await user.click(btn);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('kopyalama zamanlayıcısı unmount’ta temizlenir', async () => {
    usePlayerStore.setState({ sessionMode: 'demo', mode: 'demo' } as never);
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    const clear = vi.spyOn(globalThis, 'clearTimeout');
    const { unmount } = render(<SpotifyConnectModal open onOpenChange={() => {}} />);
    await user.click(screen.getByTitle('Kopyala'));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    await user.click(screen.getByTitle('Kopyala'));
    const before = clear.mock.calls.length;
    unmount();
    expect(clear.mock.calls.length).toBeGreaterThan(before);
  });
});
