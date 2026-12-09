import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePlayerStore } from '../../store/playerStore';
import { resetShellInfoCache } from '../../lib/nativeShell';
import { DisplayComfortControls } from './DisplayComfortControls';

describe('DisplayComfortControls autostart', () => {
  beforeEach(() => {
    resetShellInfoCache();
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('istek sürerken anahtar devre dışıdır ve çakışan çağrı olmaz', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    let posts = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/health') return { ok: true, json: async () => ({ app: 'tono', shell: 'tauri', features: ['autostart'] }) } as unknown as Response;
      if (url === '/api/app/autostart' && init?.method === 'POST') {
        posts++;
        await gate;
        return { ok: true } as Response;
      }
      if (url === '/api/app/autostart') return { ok: true, json: async () => ({ enabled: false }) } as unknown as Response;
      throw new Error('network');
    }));
    const user = userEvent.setup();
    render(<DisplayComfortControls />);
    const sw = await screen.findByRole('switch', { name: 'Windows ile başlat' });
    await user.click(sw);
    await waitFor(() => expect(sw).toHaveAttribute('aria-busy', 'true'));
    expect(sw).not.toBeDisabled();
    sw.focus();
    await user.click(sw);
    expect(posts).toBe(1);
    expect(document.activeElement).toBe(sw);
    release();
    await waitFor(() => expect(sw).not.toHaveAttribute('aria-busy'));
    expect(sw.getAttribute('aria-checked')).toBe('true');
  });

  it('Notification yoksa bildirim anahtarı hata toast gösterir', async () => {
    vi.stubGlobal('Notification', { permission: 'default', requestPermission: vi.fn() });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    const pushToast = vi.fn();
    usePlayerStore.setState({ pushToast } as never);
    const user = userEvent.setup();
    render(<DisplayComfortControls />);
    const sw = screen.getByRole('switch', { name: 'Şimdi çalıyor bildirimi' });
    vi.stubGlobal('Notification', undefined);
    await user.click(sw);
    expect(pushToast).toHaveBeenCalledWith('Bu ortamda bildirimler desteklenmiyor.', 'error');
  });
});
