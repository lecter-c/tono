import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { PlayerEngineHost } from './PlayerEngineHost';

const moduleLoaded = vi.hoisted(() => vi.fn());

vi.mock('../deck3d/Transport3DCanvas', () => {
  moduleLoaded();
  return { Transport3DCanvas: () => <div data-testid="transport-3d-canvas" /> };
});

describe('PlayerEngineHost', () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
  });

  it('düz malzemede FlatTransport render edilir ve 3B modül yüklenmez', () => {
    act(() => useThemeStore.getState().setDesign({ material: 'flat' }));
    render(<PlayerEngineHost />);
    expect(screen.getByTestId('flat-transport')).toBeInTheDocument();
    expect(screen.queryByTestId('transport-3d-canvas')).not.toBeInTheDocument();
    expect(moduleLoaded).not.toHaveBeenCalled();
  });

  it('cam malzemede de 3B yüklenmez', () => {
    act(() => useThemeStore.getState().setDesign({ material: 'glass' }));
    render(<PlayerEngineHost />);
    expect(screen.getByTestId('flat-transport')).toBeInTheDocument();
    expect(moduleLoaded).not.toHaveBeenCalled();
  });

  it('fiziksel malzemede 3B tembel yüklenir', async () => {
    act(() => useThemeStore.getState().setDesign({ material: 'physical' }));
    render(<PlayerEngineHost />);
    expect(await screen.findByTestId('transport-3d-canvas')).toBeInTheDocument();
    expect(moduleLoaded).toHaveBeenCalled();
    expect(screen.queryByTestId('flat-transport')).not.toBeInTheDocument();
  });
});
