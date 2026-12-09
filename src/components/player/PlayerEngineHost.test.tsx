import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useThemeStore } from '../../store/themeStore';
import { PlayerEngineHost } from './PlayerEngineHost';

describe('PlayerEngineHost', () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
  });

  it('düz malzemede FlatTransport render edilir', () => {
    act(() => useThemeStore.getState().setDesign({ material: 'flat' }));
    render(<PlayerEngineHost />);
    expect(screen.getByTestId('flat-transport')).toBeInTheDocument();
  });

  it('cam malzemede de FlatTransport render edilir', () => {
    act(() => useThemeStore.getState().setDesign({ material: 'glass' }));
    render(<PlayerEngineHost />);
    expect(screen.getByTestId('flat-transport')).toBeInTheDocument();
  });
});
