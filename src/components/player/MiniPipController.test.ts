import { afterEach, describe, expect, it, vi } from 'vitest';
import { MINI_PIP_CSS, buildMiniPipMarkup, openMiniPipDeck } from './MiniPipController';

describe('openMiniPipDeck', () => {
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).documentPictureInPicture;
  });

  it('shares a pending call between concurrent invocations', async () => {
    const requestWindow = vi.fn(() => new Promise<Window>(() => {}));
    (window as unknown as Record<string, unknown>).documentPictureInPicture = { requestWindow };
    const a = openMiniPipDeck();
    const b = openMiniPipDeck();
    expect(a).toBe(b);
    expect(requestWindow).toHaveBeenCalledTimes(1);
  });
});

describe('MINI_PIP_CSS', () => {
  it('uses the comic language', () => {
    expect(MINI_PIP_CSS).not.toContain('system-ui');
    expect(MINI_PIP_CSS).toContain('var(--font-comic');
    expect(MINI_PIP_CSS).toContain('var(--sh-');
    const radii = [...MINI_PIP_CSS.matchAll(/border-radius:\s*([^;}]+)/g)].map((m) => m[1].trim());
    for (const r of radii) expect(r).toBe('0');
  });
});

describe('buildMiniPipMarkup', () => {
  it('keeps ids and aria-labels', () => {
    const html = buildMiniPipMarkup();
    for (const id of ['pip-title', 'pip-artist', 'pip-progress', 'pip-prev', 'pip-play', 'pip-next', 'pip-like']) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const label of ['Önceki', 'Oynat / Duraklat', 'Sonraki', 'Beğen']) {
      expect(html).toContain(`aria-label="${label}"`);
    }
  });
});
