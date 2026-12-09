import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ZenScaleControl } from './ZenScaleControl';

describe('ZenScaleControl', () => {
  it('resets open/dragging state on unmount even while the popover is open', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const onDraggingChange = vi.fn();
    const { unmount } = render(
      <ZenScaleControl zenScale="stage" onOpenChange={onOpenChange} onDraggingChange={onDraggingChange} />,
    );
    await user.click(screen.getByTestId('zen-scale-trigger'));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    unmount();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onDraggingChange).toHaveBeenLastCalledWith(false);
  });
});
