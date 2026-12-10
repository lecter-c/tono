import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePlayerStore } from './playerStore';

describe('toast süresi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    usePlayerStore.setState({ toasts: [] });
  });
  afterEach(() => vi.useRealTimers());

  const count = () => usePlayerStore.getState().toasts.length;

  it('varsayılan 3600 ms', () => {
    usePlayerStore.getState().pushToast('Merhaba', 'info');
    vi.advanceTimersByTime(3500);
    expect(count()).toBe(1);
    vi.advanceTimersByTime(200);
    expect(count()).toBe(0);
  });

  it('eylemli hata toast\'ı (Yeniden bağlan) en az 8 sn kalır, 9 sn sonra kapanır', () => {
    usePlayerStore.getState().pushToast('Client ID bulunamadı. Lütfen tekrar bağlanın.', 'error');
    vi.advanceTimersByTime(8000);
    expect(count()).toBe(1);
    vi.advanceTimersByTime(1100);
    expect(count()).toBe(0);
  });

  it('opts.duration varsayılanı ezer', () => {
    usePlayerStore.getState().pushToast('x', 'info', { duration: 1000 });
    vi.advanceTimersByTime(1100);
    expect(count()).toBe(0);
  });

  it('hover/odak sırasında geri sayım durur, bırakınca kalan süreyle sürer', () => {
    usePlayerStore.getState().pushToast('Merhaba', 'info');
    const id = usePlayerStore.getState().toasts[0].id;
    vi.advanceTimersByTime(3000);
    usePlayerStore.getState().pauseToast(id);
    vi.advanceTimersByTime(60_000);
    expect(count()).toBe(1);
    usePlayerStore.getState().resumeToast(id);
    vi.advanceTimersByTime(500);
    expect(count()).toBe(1);
    vi.advanceTimersByTime(200);
    expect(count()).toBe(0);
  });
});
