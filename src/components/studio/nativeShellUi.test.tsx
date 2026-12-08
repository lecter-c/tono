import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetShellInfoCache } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { GettingStartedCard } from '../onboarding/GettingStartedCard';
import { AdvancedTab } from './AdvancedTab';
import { DisplayComfortControls } from './DisplayComfortControls';

function stubHealth(body: unknown, extra?: (url: string, init?: RequestInit) => Response | undefined) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const custom = extra?.(url, init);
    if (custom) return custom;
    if (url === '/api/health') return { ok: body !== null, json: async () => body } as unknown as Response;
    if (url === '/api/app/autostart') return { ok: true, json: async () => ({ enabled: true }) } as unknown as Response;
    if (url === '/api/window/mode') return { ok: true, json: async () => ({ mode: 'chrome', webviewAvailable: true }) } as unknown as Response;
    throw new Error('network');
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

const TAURI = { app: 'tono', shell: 'tauri', features: ['nativeFiles', 'autostart'] };

describe('Tauri kabuğu arayüzü', () => {
  beforeEach(() => {
    resetShellInfoCache();
    localStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('Windows ile başlat anahtarı yalnızca tauri kabuğunda görünür', async () => {
    stubHealth(TAURI);
    const { unmount } = render(<DisplayComfortControls />);
    expect(await screen.findByText('Windows ile başlat')).toBeInTheDocument();
    expect(screen.getByText('Tono oturum açınca tepside sessizce başlar.')).toBeInTheDocument();
    unmount();

    for (const body of [{ app: 'tono' }, null]) {
      resetShellInfoCache();
      stubHealth(body);
      const r = render(<DisplayComfortControls />);
      await new Promise((res) => setTimeout(res, 20));
      expect(screen.queryByText('Windows ile başlat')).toBeNull();
      r.unmount();
    }
  });

  it('anahtar durumu sunucudan okunur ve değiştirince POST eder', async () => {
    const fn = stubHealth(TAURI, (url, init) => (url === '/api/app/autostart' && init?.method === 'POST' ? ({ ok: true } as Response) : undefined));
    const user = userEvent.setup();
    render(<DisplayComfortControls />);
    const sw = await screen.findByRole('switch', { name: 'Windows ile başlat' });
    await waitFor(() => expect(sw.getAttribute('aria-checked')).toBe('true'));
    await user.click(sw);
    await waitFor(() =>
      expect(fn.mock.calls.some(([u, i]) => String(u) === '/api/app/autostart' && (i as RequestInit | undefined)?.body === '{"enabled":false}')).toBe(true)
    );
  });

  it('Pencere kartı tauri kabuğunda gizli, diğerlerinde görünür', async () => {
    stubHealth(TAURI);
    const a = render(<AdvancedTab searchQuery="" />);
    await waitFor(() => expect(screen.queryByText('Pencere')).toBeNull());
    a.unmount();

    resetShellInfoCache();
    stubHealth({ app: 'tono' });
    const b = render(<AdvancedTab searchQuery="" />);
    expect(await screen.findByText('Pencere')).toBeInTheDocument();
    b.unmount();
  });

  it('GettingStartedCard tauri kabuğunda showDirectoryPicker yerine yerel uç noktayı kullanır', async () => {
    const { getShellInfo } = await import('../../lib/nativeShell');
    const fn = stubHealth(TAURI, (url) => (url === '/api/library/pick' ? ({ ok: false, status: 204 } as Response) : undefined));
    await getShellInfo();
    const picker = vi.fn();
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = picker;
    useUiPreferencesStore.getState().resetUiPreferences();
    usePlayerStore.setState({ sessionMode: 'demo', mode: 'demo', localTracks: [], localFolders: [] });
    const user = userEvent.setup();
    render(<GettingStartedCard onOpenConnect={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Müzik klasörü ekle' }));
    await waitFor(() => expect(fn.mock.calls.some(([u]) => String(u) === '/api/library/pick')).toBe(true));
    expect(picker).not.toHaveBeenCalled();
    delete (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker;
  });
});
