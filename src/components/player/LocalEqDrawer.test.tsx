import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LocalEqDrawer } from './LocalEqDrawer';
import { useEqAndMacroStore } from '../../store/eqAndMacroStore';

describe('LocalEqDrawer a11y', () => {
  beforeEach(() => {
    useEqAndMacroStore.setState({ eqEnabled: true });
  });

  it('exposes aria-pressed on the EQ toggle and preset buttons', () => {
    render(<LocalEqDrawer open onOpenChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'EQ Açık' })).toHaveAttribute('aria-pressed', 'true');
    const presets = screen
      .getAllByRole('button')
      .filter((b) => b.hasAttribute('aria-pressed') && b.textContent !== 'EQ Açık');
    expect(presets.length).toBeGreaterThan(0);
  });

  it('labels the custom EQ name input and saves on Enter', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    const original = useEqAndMacroStore.getState().saveCustomEqPreset;
    useEqAndMacroStore.setState({ saveCustomEqPreset: save });
    render(<LocalEqDrawer open onOpenChange={() => {}} />);
    const input = screen.getByRole('textbox', { name: 'Özel EQ adı' });
    await user.type(input, 'Benim{Enter}');
    expect(save).toHaveBeenCalledWith('Benim');
    expect(input).toHaveValue('');
    useEqAndMacroStore.setState({ saveCustomEqPreset: original });
  });
});
