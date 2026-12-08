import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, IconButton, Panel, Segmented } from './index';

describe('IconButton', () => {
  it('aria-label ve title yazar; pressed verilince aria-pressed', () => {
    render(
      <IconButton label="Karıştır" pressed>
        <span>x</span>
      </IconButton>
    );
    const btn = screen.getByRole('button', { name: 'Karıştır' });
    expect(btn).toHaveAttribute('title', 'Karıştır');
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(btn).toHaveClass('tk-icon');
  });

  it('pressed verilmezse aria-pressed yazmaz, title ezilebilir', () => {
    render(
      <IconButton label="Önceki" title="Önceki (P)">
        <span>x</span>
      </IconButton>
    );
    const btn = screen.getByRole('button', { name: 'Önceki' });
    expect(btn).not.toHaveAttribute('aria-pressed');
    expect(btn).toHaveAttribute('title', 'Önceki (P)');
  });
});

describe('Button / Panel', () => {
  it('varyant, boyut ve className uygulanır', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" size="lg" className="ekstra" onClick={onClick}>
        Kaydet
      </Button>
    );
    const btn = screen.getByRole('button', { name: 'Kaydet' });
    expect(btn).toHaveAttribute('data-variant', 'primary');
    expect(btn).toHaveAttribute('data-size', 'lg');
    expect(btn).toHaveClass('tk-btn', 'ekstra');
    await userEvent.setup().click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Panel as ile etiket değiştirir', () => {
    render(<Panel as="section" aria-label="Kutu">içerik</Panel>);
    const el = screen.getByLabelText('Kutu');
    expect(el.tagName).toBe('SECTION');
    expect(el).toHaveClass('tk-panel');
  });
});

describe('Segmented', () => {
  function Harness({ onChange }: { onChange: (v: string) => void }) {
    const [v, setV] = useState('a');
    return (
      <Segmented
        ariaLabel="Seçim"
        value={v}
        onChange={(n) => {
          setV(n);
          onChange(n);
        }}
        options={[
          { value: 'a', label: 'Bir' },
          { value: 'b', label: 'İki' },
          { value: 'c', label: 'Üç' },
        ]}
      />
    );
  }

  it('roving tabindex ve aria-checked', () => {
    render(<Harness onChange={() => {}} />);
    expect(screen.getByRole('radiogroup', { name: 'Seçim' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Bir' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Bir' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'İki' })).toHaveAttribute('tabindex', '-1');
  });

  it('ok, Home ve End ile gezinir ve onChange çağırır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'Bir' }));
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('b');
    expect(screen.getByRole('radio', { name: 'İki' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(onChange).toHaveBeenLastCalledWith('c');
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('a');
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('c');
    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenLastCalledWith('a');
    expect(screen.getByRole('radio', { name: 'Bir' })).toHaveAttribute('aria-checked', 'true');
  });
});
