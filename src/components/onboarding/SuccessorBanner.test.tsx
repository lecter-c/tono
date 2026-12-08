import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetShellInfoCache } from '../../lib/nativeShell';
import { SuccessorBanner } from './SuccessorBanner';

function stubFetch(shell: unknown, successor: unknown, calls: string[] = []) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    if (url === '/api/health') return { ok: true, json: async () => shell } as unknown as Response;
    if (url === '/api/app/successor') return { ok: true, json: async () => successor } as unknown as Response;
    if (url === '/api/migrate' || url === '/api/app/install-successor') return { ok: true } as unknown as Response;
    throw new Error('network');
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('SuccessorBanner', () => {
  beforeEach(() => {
    resetShellInfoCache();
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('yalnızca launcher kabuğunda ve available iken görünür', async () => {
    stubFetch({ app: 'tono', version: '1.4.0' }, { available: true });
    const a = render(<SuccessorBanner />);
    expect(await screen.findByTestId('successor-banner')).toBeInTheDocument();
    expect(screen.getByText('Ayarların taşınır.')).toBeInTheDocument();
    a.unmount();

    for (const [shell, succ] of [
      [{ app: 'tono', shell: 'tauri', features: [] }, { available: true }],
      [{ app: 'tono', version: '1.4.0' }, { available: false }],
      [null, { available: true }],
    ] as const) {
      resetShellInfoCache();
      const calls: string[] = [];
      stubFetch(shell, succ, calls);
      const r = render(<SuccessorBanner />);
      await new Promise((res) => setTimeout(res, 30));
      expect(screen.queryByTestId('successor-banner')).toBeNull();
      if (shell?.shell === 'tauri' || shell === null) expect(calls).not.toContain('GET /api/app/successor');
      r.unmount();
    }
  });

  it("'Yeni Tono'yu kur' önce migrate sonra install-successor çağırır", async () => {
    const calls: string[] = [];
    stubFetch({ app: 'tono', version: '1.4.0' }, { available: true, setupUrl: 'https://github.com/x-setup.exe' }, calls);
    const user = userEvent.setup();
    render(<SuccessorBanner />);
    await user.click(await screen.findByRole('button', { name: "Yeni Tono'yu kur" }));
    await waitFor(() => expect(calls).toContain('POST /api/app/install-successor'));
    expect(calls.indexOf('POST /api/migrate')).toBeGreaterThan(-1);
    expect(calls.indexOf('POST /api/migrate')).toBeLessThan(calls.indexOf('POST /api/app/install-successor'));
  });

  it("'Daha sonra' oturum boyunca gizler", async () => {
    stubFetch({ app: 'tono', version: '1.4.0' }, { available: true });
    const user = userEvent.setup();
    const r = render(<SuccessorBanner />);
    await user.click(await screen.findByRole('button', { name: 'Daha sonra' }));
    expect(screen.queryByTestId('successor-banner')).toBeNull();
    r.unmount();
    resetShellInfoCache();
    render(<SuccessorBanner />);
    await new Promise((res) => setTimeout(res, 30));
    expect(screen.queryByTestId('successor-banner')).toBeNull();
  });
});
