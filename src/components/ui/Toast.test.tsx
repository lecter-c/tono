import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineBand, ToastStack } from './Toast';
import { usePlayerStore } from '../../store/playerStore';

describe('OfflineBand', () => {
  it('appears on offline and disappears on online', () => {
    render(<OfflineBand />);
    expect(screen.queryByTestId('offline-band')).toBeNull();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('offline-band').textContent).toContain('ÇEVRİMDIŞI');
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByTestId('offline-band')).toBeNull();
  });
});

describe('ToastStack', () => {
  beforeEach(() => usePlayerStore.setState({ toasts: [] }));

  it('error toasts use role=alert; auth errors offer "Yeniden bağlan"', () => {
    const onReconnect = vi.fn();
    usePlayerStore.setState({
      toasts: [
        { id: 'a', message: 'Spotify oturumu sona erdi. Lütfen tekrar bağlanın.', tone: 'error' },
        { id: 'b', message: 'Dosya eklendi.', tone: 'success' },
      ],
    });
    render(<ToastStack onReconnect={onReconnect} />);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Yeniden bağlan' }));
    expect(onReconnect).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().toasts.map((t) => t.id)).toEqual(['b']);
  });
});
