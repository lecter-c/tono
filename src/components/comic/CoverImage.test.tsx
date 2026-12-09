import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoverImage } from './CoverImage';

describe('CoverImage', () => {
  it('src yoksa ComicCover', () => {
    render(<CoverImage title="Rock" seed="s" />);
    expect(screen.getByRole('img', { name: 'Rock kapağı' })).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
  it('onError -> ComicCover, src değişince tekrar img', () => {
    const { rerender, container } = render(<CoverImage src="a.jpg" title="Rock" seed="s" />);
    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('loading', 'lazy');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Rock kapağı' })).toBeInTheDocument();
    rerender(<CoverImage src="b.jpg" title="Rock" seed="s" />);
    expect(container.querySelector('img')).toHaveAttribute('src', 'b.jpg');
  });
});
