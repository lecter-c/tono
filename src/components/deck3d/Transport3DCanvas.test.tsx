import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from '../../store/playerStore';

vi.mock('@react-three/fiber', () => ({
  Canvas: () => <div data-testid="mock-canvas" />,
  useFrame: () => undefined,
  useThree: () => ({ camera: {}, size: { width: 1, height: 1 } }),
}));
vi.mock('@react-three/drei', () => ({
  Environment: () => null,
  Lightformer: () => null,
}));
vi.mock('../../hooks/useRenderDpr', () => ({ useRenderDpr: () => 1 }));

import { Transport3DCanvas } from './Transport3DCanvas';

describe('Transport3DCanvas erişilebilir kontroller', () => {
  const actions = { togglePlay: vi.fn(), prevTrack: vi.fn(), nextTrack: vi.fn() };

  beforeEach(() => {
    usePlayerStore.getState().resetToDemo();
    Object.values(actions).forEach((f) => f.mockClear());
    usePlayerStore.setState(actions);
  });

  it('grup rolü ve gizli butonlar vardır, tıklama aksiyonu çağırır', async () => {
    const user = userEvent.setup();
    render(<Transport3DCanvas />);
    expect(screen.getByRole('group', { name: '3D Oynatma Kontrolleri' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Önceki' }));
    await user.click(screen.getByRole('button', { name: 'Oynat' }));
    await user.click(screen.getByRole('button', { name: 'Sonraki' }));
    expect(actions.prevTrack).toHaveBeenCalledTimes(1);
    expect(actions.togglePlay).toHaveBeenCalledTimes(1);
    expect(actions.nextTrack).toHaveBeenCalledTimes(1);
  });
});
