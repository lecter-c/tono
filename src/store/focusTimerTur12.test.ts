import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { usePlayerStore } from './playerStore';
import { runtime } from './player/runtime';

describe('odak zamanlayıcısı (store düzeyi)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    usePlayerStore.getState().resetFocusTimer();
    usePlayerStore.setState({ toasts: [] });
  });
  afterEach(() => {
    usePlayerStore.getState().resetFocusTimer();
    vi.useRealTimers();
  });

  it('widget olmadan süre dolunca sıfırlar ve bildirim verir', () => {
    usePlayerStore.getState().toggleFocusTimer();
    expect(usePlayerStore.getState().focusTimer.running).toBe(true);
    vi.advanceTimersByTime(25 * 60_000 + 50);
    const st = usePlayerStore.getState();
    expect(st.focusTimer.running).toBe(false);
    expect(st.focusTimer.endsAt).toBeNull();
    expect(st.toasts.some((t) => t.message.includes('Odak seansı tamamlandı'))).toBe(true);
  });

  it('duraklatma ve sıfırlama zamanlayıcıyı temizler', () => {
    usePlayerStore.getState().toggleFocusTimer();
    usePlayerStore.getState().toggleFocusTimer();
    vi.advanceTimersByTime(26 * 60_000);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('Odak seansı'))).toBe(false);
    expect(usePlayerStore.getState().focusTimer.pausedRemainingSec).not.toBeNull();
  });

  it('odak tutamacı runtime nesnesinde tutulur ve sıfırlamada temizlenir', () => {
    usePlayerStore.getState().toggleFocusTimer();
    expect(runtime.focusTimerHandle).not.toBeNull();
    usePlayerStore.getState().resetFocusTimer();
    expect(runtime.focusTimerHandle).toBeNull();
  });

  it('uyku zamanlayıcısı 1440 dakikayla sınırlanır', () => {
    usePlayerStore.getState().setSleepTimer(10_000_000);
    const ends = usePlayerStore.getState().sleepTimerEndsAt!;
    expect(ends - Date.now()).toBe(1440 * 60_000);
    usePlayerStore.getState().setSleepTimer(0);
  });
});
