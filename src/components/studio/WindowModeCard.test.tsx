import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const getWindowMode = vi.hoisted(() => vi.fn());
const switchWindowMode = vi.hoisted(() => vi.fn());
vi.mock('../../lib/windowMode', () => ({
  getWindowMode,
  switchWindowMode,
  isWebViewHost: () => false,
}));

import { WindowModeCard } from './WindowModeCard';

afterEach(() => {
  vi.restoreAllMocks();
  getWindowMode.mockReset();
  switchWindowMode.mockReset();
});

describe('WindowModeCard', () => {
  it('launcher yokken bilgi metni, buton yok', async () => {
    getWindowMode.mockResolvedValue(null);
    render(<WindowModeCard searchQuery="" />);
    fireEvent.click(screen.getByText('Pencere'));
    expect(await screen.findByText('Bu özellik Tono.exe ile açıldığında kullanılabilir.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tono penceresine geç' })).toBeNull();
  });

  it('webviewAvailable false iken buton disabled', async () => {
    getWindowMode.mockResolvedValue({ mode: 'chrome', webviewAvailable: false });
    render(<WindowModeCard searchQuery="" />);
    fireEvent.click(screen.getByText('Pencere'));
    const btn = (await screen.findByRole('button', { name: 'Tono penceresine geç' })) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByText('WebView2 bulunamadı')).toBeTruthy();
  });

  it('tıklama → confirm → switch çağrılır', async () => {
    getWindowMode.mockResolvedValue({ mode: 'chrome', webviewAvailable: true });
    switchWindowMode.mockResolvedValue({ ok: true });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<WindowModeCard searchQuery="" />);
    fireEvent.click(screen.getByText('Pencere'));
    fireEvent.click(await screen.findByRole('button', { name: 'Tono penceresine geç' }));
    await waitFor(() => expect(switchWindowMode).toHaveBeenCalledWith('webview'));
    expect(confirm).toHaveBeenCalledWith('Tono yeni pencerede açılacak. Devam edilsin mi?');
  });
});
