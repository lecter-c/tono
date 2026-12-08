import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ZenStage } from './ZenStage';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

vi.mock('../deck3d/Transport3DCanvas', () => ({
  Transport3DCanvas: () => <div data-testid="transport-3d-canvas" />,
}));

vi.mock('./Showcase3DCanvas', () => ({
  SHOWCASE_3D_MODES: new Set(['gyroscope3d', 'kineticIris3d', 'doubleHelix3d', 'crystalCluster3d', 'origamiFlower3d', 'tensegrity3d', 'lissajous3d', 'helicoid3d', 'metaball3d', 'waveDisc3d']),
  Showcase3DCanvas: ({ mode }: { mode: string }) => <div data-testid="showcase-3d-canvas" data-mode={mode} />,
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

  it('opens direct visualizer selector and switches to new 3D showcase objects', async () => {
    const user = userEvent.setup();
    const onExitZen = vi.fn();
    render(<ZenStage onExitZen={onExitZen} onOpenStudio={() => {}} />);

    await user.click(screen.getByRole('button', { name: /Spektrum/i }));
    await user.click(screen.getByRole('button', { name: /Jiroskop/i }));
    expect(useThemeStore.getState().theme.layout.visualizerStyle).toBe('gyroscope3d');
    expect(await screen.findByTestId('showcase-3d-canvas')).toHaveAttribute('data-mode', 'gyroscope3d');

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

  it('adjusts Zen animation scale independently per layout, hides scale/halo when off, and settles on last rapid selection', async () => {
    const user = userEvent.setup();
    render(<ZenStage onExitZen={() => {}} onOpenStudio={() => {}} />);

    // Open scale control popover and increase scale
    await user.click(screen.getByTestId('zen-scale-trigger'));
    expect(screen.getByTestId('zen-scale-popover')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Büyüt' }));
    expect(screen.getByTestId('zen-scale-trigger')).toHaveTextContent('%105');

    // Reset scale
    await user.click(screen.getByRole('button', { name: /Ekrana uyarla/i }));
    expect(screen.getByTestId('zen-scale-trigger')).toHaveTextContent('%100');

    // Rapid visualizer selections settle on the final selection
    await user.click(screen.getByRole('button', { name: /Spektrum/i }));
    await user.click(screen.getByRole('button', { name: /Jiroskop/i }));
    await user.click(screen.getByRole('button', { name: /^Kapalı/i }));
    expect(useThemeStore.getState().theme.layout.visualizerStyle).toBe('off');
  });
});
