import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ZenStage } from './ZenStage';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

describe('ZenStage', () => {
  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    useThemeStore.getState().resetTheme();
  });

  it('renders current track typography, visualizer, and zero images', () => {
    const { container } = render(<ZenStage onExitZen={() => {}} onOpenStudio={() => {}} />);
    expect(screen.getByTestId('zen-stage')).toBeInTheDocument();
    expect(screen.getByTestId('audio-visualizer')).toBeInTheDocument();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('cycles visualizer styles and triggers exit callback', async () => {
    const user = userEvent.setup();
    const onExitZen = vi.fn();
    render(<ZenStage onExitZen={onExitZen} onOpenStudio={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Spektrum/i }));
    expect(useThemeStore.getState().theme.layout.visualizerStyle).toBe('halo');

    await user.click(screen.getByRole('button', { name: /Zen modundan çık/i }));
    expect(onExitZen).toHaveBeenCalledTimes(1);
  });

  it('switches between genuinely distinct Zen layouts (Odak / Vitrin / Sinema)', async () => {
    const user = userEvent.setup();
    render(<ZenStage onExitZen={() => {}} onOpenStudio={() => {}} />);
    expect(screen.getByTestId('zen-layout-showcase')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sinema/i }));
    expect(useThemeStore.getState().theme.layout.zenScale).toBe('panoramic');
    expect(screen.getByTestId('zen-layout-cinema')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Odak/i }));
    expect(useThemeStore.getState().theme.layout.zenScale).toBe('compact');
    expect(screen.getByTestId('zen-layout-focus')).toBeInTheDocument();
  });
});
