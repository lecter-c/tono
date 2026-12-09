import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ComicCover } from './ComicCover';

describe('ComicCover', () => {
  it('aynı title+seed aynı markup', () => {
    const a = render(<ComicCover title="Gece Yolu" seed="pl1" />);
    const b = render(<ComicCover title="Gece Yolu" seed="pl1" />);
    expect(a.container.innerHTML).toBe(b.container.innerHTML);
  });
  it('farklı seed farklı markup', () => {
    const a = render(<ComicCover title="Gece Yolu" seed="pl1" />);
    const b = render(<ComicCover title="Gece Yolu" seed="zzz9" />);
    expect(a.container.innerHTML).not.toBe(b.container.innerHTML);
  });
  it('Türkçe büyük harf', () => {
    const { container } = render(<ComicCover title="istanbul gecesi" seed="x" />);
    expect(container.textContent).toContain('İSTANBUL');
    expect(container.textContent).not.toContain('GECESİ');
  });
  it('uzun tek kelime kısaltılır', () => {
    const { container } = render(<ComicCover title="Süpermuhteşemlikleryarışması" seed="x" />);
    const t = container.querySelector('text')!.textContent!;
    expect(t.endsWith('…')).toBe(true);
    expect(t.length).toBeLessThanOrEqual(14);
  });
  it('kısa ilk kelime ikinciyle birleşir, 2 satır', () => {
    const { container } = render(<ComicCover title="Bir Gün Gelir" seed="x" />);
    expect(container.querySelectorAll('tspan')).toHaveLength(2);
  });
  it('aria-label', () => {
    render(<ComicCover title="Rock" seed="x" />);
    expect(screen.getByRole('img', { name: 'Rock kapağı' })).toBeInTheDocument();
  });
});
