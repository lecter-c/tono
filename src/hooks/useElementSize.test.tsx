import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useElementSize } from './useElementSize';

function Example({ visible }: { visible: boolean }) {
  const size = useElementSize<HTMLDivElement>();
  return <>{visible && <div ref={size.ref} data-testid="box" />}<output>{size.width}×{size.height}</output></>;
}
describe('container measurement', () => {
  it('observes a newly mounted element after an overlay replaces the workspace', () => {
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      observe(el: Element) { observed.push(el); }
      disconnect = disconnect;
    });
    const { rerender } = render(<Example visible />);
    const oldBox = screen.getByTestId('box');
    expect(observed).toContain(oldBox);
    rerender(<Example visible={false} />);
    rerender(<Example visible />);
    expect(observed).toContain(screen.getByTestId('box'));
    expect(screen.getByTestId('box')).not.toBe(oldBox);
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it('uses available container size rather than assuming the window width', () => {
    const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 720, height: 560 } as DOMRect);
    render(<Example visible />);
    act(() => window.dispatchEvent(new Event('resize')));
    expect(screen.getByText('720×560')).toBeInTheDocument();
    measure.mockRestore();
  });
});
