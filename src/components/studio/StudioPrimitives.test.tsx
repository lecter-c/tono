import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SliderRow, ToggleRow } from './StudioPrimitives';

describe('StudioPrimitives', () => {
  it('etikete tıklamak anahtarı çevirir', async () => {
    const onChange = vi.fn();
    render(<ToggleRow label="Deneme" checked={false} onChange={onChange} />);
    expect(screen.getByRole('switch', { name: 'Deneme' })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByText('Deneme'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('disabled anahtar çağrı yapmaz', async () => {
    const onChange = vi.fn();
    render(<ToggleRow label="Kapalı" checked={false} onChange={onChange} disabled />);
    await userEvent.setup().click(screen.getByText('Kapalı'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('kaydırıcı başparmağı etiketlidir', () => {
    render(<SliderRow label="Ses" valueText="5" value={5} min={0} max={10} step={1} onChange={() => {}} />);
    expect(screen.getByRole('slider', { name: 'Ses' })).toBeInTheDocument();
  });
});
