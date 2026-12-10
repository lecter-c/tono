import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PaperBackground } from './PaperBackground';
import { PAPER_BG_MODES } from '../../lib/backgroundModes';

describe('PaperBackground', () => {
  it('animasyon sınıfı yalnız durdurulmamış halde vardır', () => {
    const { getByTestId, rerender } = render(<PaperBackground mode="confetti" />);
    expect(getByTestId('paper-bg').className).toContain('pb-animated');
    rerender(<PaperBackground mode="confetti" paused />);
    expect(getByTestId('paper-bg').className).not.toContain('pb-animated');
    expect(getByTestId('paper-bg')).toHaveAttribute('data-paused', 'true');
  });

  it.each(PAPER_BG_MODES.filter((m) => m !== 'solid'))('%s modu durdurulunca animasyon sınıfı taşımaz', (mode) => {
    const { getByTestId } = render(<PaperBackground mode={mode} paused />);
    expect(getByTestId('paper-bg').className).not.toContain('pb-animated');
  });

  it('mürekkep lekesi 5-7 leke çizer', () => {
    const { container } = render(<PaperBackground mode="inkSplatter" />);
    const n = container.querySelectorAll('.pb-splat').length;
    expect(n).toBeGreaterThanOrEqual(5);
    expect(n).toBeLessThanOrEqual(7);
  });

  it('hız çizgileri 2/3/4px kalınlıkta üç grup çizer', () => {
    const { container } = render(<PaperBackground mode="speedLines" />);
    const widths = [...container.querySelectorAll('.pb-speed__svg path')].map((p) => p.getAttribute('stroke-width'));
    expect(widths).toEqual(['2', '3', '4']);
  });
});
