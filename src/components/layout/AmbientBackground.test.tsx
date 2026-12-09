import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AmbientBackground, BackgroundErrorBoundary, BACKGROUND_RETRY_MS } from './AmbientBackground';
import { useThemeStore } from '../../store/themeStore';

vi.mock('./ShaderBackground', () => {
  throw new Error('chunk load failed');
});

// The interactive chunk rejects while `interactiveFails` is set (React may retry the import once itself).
let interactiveFails = true;
vi.mock('./InteractiveCanvasBackground', () => {
  if (interactiveFails) throw new Error('flaky chunk');
  return { InteractiveCanvasBackground: () => <div data-testid="interactive-ok" /> };
});

const WARN_MESSAGE = '[AmbientBackground] background failed to load';

function setMode(backgroundMode: string) {
  useThemeStore.setState((s) => ({
    theme: {
      ...s.theme,
      surface: { ...s.theme.surface, backgroundMode: backgroundMode as never, backgroundIntensity: 1 },
    },
  }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AmbientBackground lazy error boundary', () => {
  it('renders nothing for the failed lazy background instead of crashing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setMode('silkShader');
    render(<AmbientBackground />);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(warn).toHaveBeenCalledWith(WARN_MESSAGE, expect.any(Error), expect.any(String));
    const layer = screen.getByTestId('ambient-bg-layer');
    expect(layer.childElementCount).toBe(0);
  });

  it('BackgroundErrorBoundary renders null and warns when a child throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Thrower = (): never => {
      throw new Error('boom');
    };
    const { container } = render(
      <BackgroundErrorBoundary>
        <Thrower />
      </BackgroundErrorBoundary>
    );
    expect(container.innerHTML).toBe('');
    expect(warn).toHaveBeenCalledWith(WARN_MESSAGE, expect.objectContaining({ message: 'boom' }), expect.any(String));
  });

  it('retries a rejected lazy import after the boundary reset timer', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setMode('threads');
    interactiveFails = true;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<AmbientBackground />);
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    expect(screen.queryByTestId('interactive-ok')).toBeNull();

    interactiveFails = false;
    await vi.advanceTimersByTimeAsync(BACKGROUND_RETRY_MS + 100);
    await vi.waitFor(() => expect(screen.getByTestId('interactive-ok')).toBeTruthy());
  });
});
