import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InkBurst } from './InkBurst';

const body = (c: HTMLElement) => c.querySelector('path[data-role="body"]')!.getAttribute('d');

describe('InkBurst', () => {
  it('seed ile deterministik path', () => {
    const a = render(<InkBurst seed="pow">POW</InkBurst>);
    const b = render(<InkBurst seed="pow">POW</InkBurst>);
    const c = render(<InkBurst seed="bam">POW</InkBurst>);
    expect(body(a.container)).toBe(body(b.container));
    expect(body(a.container)).not.toBe(body(c.container));
    expect(a.container.textContent).toBe('POW');
  });
  it('12-16 diken', () => {
    const { container } = render(<InkBurst seed="q" />);
    const pts = body(container)!.split('L').length;
    expect(pts).toBeGreaterThanOrEqual(24);
    expect(pts).toBeLessThanOrEqual(32);
  });
});
