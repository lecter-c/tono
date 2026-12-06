import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkForUpdate, compareSemver } from './updater';

describe('updater', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('compares semver strings accurately including v-prefixes and multi-digit segments', () => {
    expect(compareSemver('1.0.0', 'v1.0.0')).toBe(0);
    expect(compareSemver('v1.0.1', '1.0.0')).toBe(1);
    expect(compareSemver('1.2.0', '1.10.0')).toBe(-1);
    expect(compareSemver('v2.0.0', 'v1.9.9')).toBe(1);
  });

  it('returns null silently when launcher endpoint is unavailable or non-JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'text/html' }),
      })
    );
    expect(await checkForUpdate()).toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await checkForUpdate()).toBeNull();
  });

  it('parses update metadata when Tono launcher reports a newer release', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          currentVersion: '1.0.0',
          latestVersion: '1.2.0',
          updateAvailable: true,
          releaseUrl: 'https://github.com/owner/tono/releases/tag/v1.2.0',
        }),
      })
    );
    const status = await checkForUpdate();
    expect(status?.updateAvailable).toBe(true);
    expect(status?.latestVersion).toBe('1.2.0');
  });
});
