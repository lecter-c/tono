import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AmbientBackground, BackgroundErrorBoundary } from './AmbientBackground';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { LEGACY_BG_TO_PAPER, PAPER_BG_MODES, resolveBackgroundMode } from '../../lib/backgroundModes';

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
  vi.restoreAllMocks();
  act(() => useUiPreferencesStore.getState().resetUiPreferences());
});

describe('AmbientBackground paper modes', () => {
  it.each(PAPER_BG_MODES.filter((m) => m !== 'solid'))('renders the %s paper background without WebGL', (mode) => {
    setMode(mode);
    render(<AmbientBackground />);
    const bg = screen.getByTestId('paper-bg');
    expect(bg).toHaveAttribute('data-paper-mode', mode);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('renders no layer for the solid mode', () => {
    setMode('solid');
    render(<AmbientBackground />);
    expect(screen.queryByTestId('ambient-bg-layer')).toBeNull();
  });

  it.each(Object.entries(LEGACY_BG_TO_PAPER))('maps the legacy %s mode to %s at render time', (legacy, paper) => {
    setMode(legacy);
    render(<AmbientBackground />);
    expect(screen.getByTestId('paper-bg')).toHaveAttribute('data-paper-mode', paper);
  });

  it('falls back to paper for unknown values', () => {
    expect(resolveBackgroundMode('nope')).toBeNull();
    setMode('nope');
    render(<AmbientBackground />);
    expect(screen.getByTestId('paper-bg')).toHaveAttribute('data-paper-mode', 'paper');
  });

  it('freezes animation under reduced motion', () => {
    setMode('halftoneDrift');
    act(() => useUiPreferencesStore.getState().setMotionPreference('reduced'));
    render(<AmbientBackground />);
    expect(screen.getByTestId('paper-bg')).toHaveAttribute('data-paused', 'true');
  });

  it('freezes animation while the tab is hidden', () => {
    setMode('confetti');
    const hiddenSpy = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    render(<AmbientBackground />);
    expect(screen.getByTestId('paper-bg')).toHaveAttribute('data-paused', 'true');
    act(() => {
      hiddenSpy.mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('paper-bg')).toHaveAttribute('data-paused', 'false');
  });
});

describe('AmbientBackground error boundary', () => {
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
});
