import { describe, expect, it, vi } from 'vitest';
import { createDragController, createRafThrottle } from './dragController';

function makeTarget() {
  const t = new EventTarget();
  return {
    t,
    addEventListener: (type: string, l: (ev: PointerEvent) => void) =>
      t.addEventListener(type, l as EventListener),
    removeEventListener: (type: string, l: (ev: PointerEvent) => void) =>
      t.removeEventListener(type, l as EventListener),
    fire(type: string, pointerId: number) {
      const ev = new Event(type) as Event & { pointerId: number };
      ev.pointerId = pointerId;
      t.dispatchEvent(ev);
    },
  };
}

describe('createDragController', () => {
  it('forwards only the tracked pointerId and ends on pointerup', () => {
    const target = makeTarget();
    const h = { onMove: vi.fn(), onUp: vi.fn(), onCancel: vi.fn() };
    const c = createDragController(target, 1, h);
    target.fire('pointermove', 2);
    target.fire('pointerup', 2);
    expect(h.onMove).not.toHaveBeenCalled();
    expect(h.onUp).not.toHaveBeenCalled();
    target.fire('pointermove', 1);
    expect(h.onMove).toHaveBeenCalledTimes(1);
    target.fire('pointerup', 1);
    expect(h.onUp).toHaveBeenCalledTimes(1);
    expect(c.active).toBe(false);
    target.fire('pointermove', 1);
    expect(h.onMove).toHaveBeenCalledTimes(1);
  });

  it('pointercancel aborts without onUp and removes listeners', () => {
    const target = makeTarget();
    const h = { onMove: vi.fn(), onUp: vi.fn(), onCancel: vi.fn() };
    createDragController(target, 1, h);
    target.fire('pointercancel', 1);
    expect(h.onCancel).toHaveBeenCalledTimes(1);
    target.fire('pointerup', 1);
    expect(h.onUp).not.toHaveBeenCalled();
  });

  it('cancel() (unmount) aborts once and is idempotent', () => {
    const target = makeTarget();
    const h = { onMove: vi.fn(), onUp: vi.fn(), onCancel: vi.fn() };
    const c = createDragController(target, 1, h);
    c.cancel();
    c.cancel();
    expect(h.onCancel).toHaveBeenCalledTimes(1);
    target.fire('pointerup', 1);
    expect(h.onUp).not.toHaveBeenCalled();
  });
});

describe('createRafThrottle', () => {
  it('sends at most once per frame with the latest value, flush sends the final one', () => {
    const frames: Array<() => void> = [];
    const send = vi.fn();
    const th = createRafThrottle<number>(
      send,
      (cb) => frames.push(cb),
      () => {},
    );
    th.push(1);
    th.push(2);
    th.push(3);
    expect(send).not.toHaveBeenCalled();
    frames.shift()!();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith(3);
    th.push(4);
    th.flush();
    expect(send).toHaveBeenLastCalledWith(4);
    frames.shift()?.();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('cancel drops pending value', () => {
    const frames: Array<() => void> = [];
    const send = vi.fn();
    const th = createRafThrottle<number>(send, (cb) => frames.push(cb), () => {});
    th.push(1);
    th.cancel();
    th.flush();
    expect(send).not.toHaveBeenCalled();
  });
});
