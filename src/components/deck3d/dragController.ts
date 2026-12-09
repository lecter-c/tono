export interface DragEventTarget {
  addEventListener(type: string, listener: (ev: PointerEvent) => void): void;
  removeEventListener(type: string, listener: (ev: PointerEvent) => void): void;
}

export interface DragHandlers {
  onMove: (ev: PointerEvent) => void;
  onUp: (ev: PointerEvent) => void;
  onCancel: () => void;
}

export interface DragController {
  /** Aborts the drag (calls onCancel once) and removes listeners. Safe to call repeatedly. */
  cancel: () => void;
  readonly active: boolean;
}

/**
 * Tracks a single pointer: only events matching `pointerId` are forwarded.
 * pointerup ends the drag, pointercancel (or cancel()) aborts it; listeners are always removed.
 */
export function createDragController(
  target: DragEventTarget,
  pointerId: number,
  handlers: DragHandlers,
): DragController {
  let active = true;

  const detach = () => {
    target.removeEventListener('pointermove', move);
    target.removeEventListener('pointerup', up);
    target.removeEventListener('pointercancel', cancelEv);
  };
  const move = (ev: PointerEvent) => {
    if (!active || ev.pointerId !== pointerId) return;
    handlers.onMove(ev);
  };
  const up = (ev: PointerEvent) => {
    if (!active || ev.pointerId !== pointerId) return;
    active = false;
    detach();
    handlers.onUp(ev);
  };
  const cancelEv = (ev: PointerEvent) => {
    if (!active || ev.pointerId !== pointerId) return;
    cancel();
  };
  const cancel = () => {
    if (!active) return;
    active = false;
    detach();
    handlers.onCancel();
  };

  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', up);
  target.addEventListener('pointercancel', cancelEv);

  return {
    cancel,
    get active() {
      return active;
    },
  };
}

export interface RafThrottle<T> {
  push: (value: T) => void;
  /** Sends the pending value immediately (if any) and clears the scheduled frame. */
  flush: () => void;
  /** Drops the pending value and the scheduled frame. */
  cancel: () => void;
}

/** Calls `send` at most once per animation frame with the latest pushed value. */
export function createRafThrottle<T>(
  send: (value: T) => void,
  raf: (cb: () => void) => number = (cb) => requestAnimationFrame(cb),
  caf: (id: number) => void = (id) => cancelAnimationFrame(id),
): RafThrottle<T> {
  let pending: { value: T } | null = null;
  let frame: number | null = null;

  const run = () => {
    frame = null;
    if (!pending) return;
    const { value } = pending;
    pending = null;
    send(value);
  };

  return {
    push(value) {
      pending = { value };
      if (frame === null) frame = raf(run);
    },
    flush() {
      if (frame !== null) {
        caf(frame);
        frame = null;
      }
      run();
    },
    cancel() {
      if (frame !== null) caf(frame);
      frame = null;
      pending = null;
    },
  };
}
