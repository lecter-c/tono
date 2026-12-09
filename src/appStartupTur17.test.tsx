import { StrictMode } from 'react';
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';

const detect = vi.hoisted(() => vi.fn());
const consume = vi.hoisted(() => vi.fn(async () => false));

vi.mock('./lib/launcherBridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/launcherBridge')>();
  return { ...actual, detectLauncher: detect, startLauncherBridge: () => () => {} };
});
vi.mock('./lib/windowMode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/windowMode')>();
  return { ...actual, consumeMigration: consume, isWebViewHost: () => false };
});
vi.mock('./components/deck3d/Transport3DCanvas', () => ({ Transport3DCanvas: () => null }));
vi.mock('./components/layout/Ambient3DCanvas', () => ({ Ambient3DCanvas: () => null }));
vi.mock('./components/layout/ShaderBackground', () => ({ ShaderBackground: () => null }));

import App from './App';

describe('App window startup retry', () => {
  afterEach(() => vi.useRealTimers());

  it('retries detectLauncher at 1s and 3s and migrates once under StrictMode', async () => {
    vi.useFakeTimers();
    detect.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true);
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(detect).toHaveBeenCalledTimes(1);
    expect(consume).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(detect).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(detect).toHaveBeenCalledTimes(3);
    expect(consume).toHaveBeenCalledTimes(1);
  });
});
