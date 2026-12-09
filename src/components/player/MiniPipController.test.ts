import { afterEach, describe, expect, it, vi } from 'vitest';
import { openMiniPipDeck } from './MiniPipController';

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
