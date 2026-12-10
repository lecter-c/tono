import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { DEFAULT_STAGE_SPLIT, useUiPreferencesStore } from '../../store/uiPreferencesStore';
import '../../styles/comic-splitter.css';

const STEP = 0.05;
const MIN = 0.2;
const MAX = 0.8;

interface StageSplitterProps {
  workspaceRef: RefObject<HTMLElement | null>;
  /** 'top': liste üstte (Sahne). 'bottom': liste altta, raf üstte (varsayılan raf düzeni). */
  listPlacement: 'top' | 'bottom';
}

/** Parça listesi ile çalma listesi sahnesi/rafı arasındaki sürüklenebilir yatay ayırıcı. */
export function StageSplitter({ workspaceRef, listPlacement }: StageSplitterProps) {
  const ratio = useUiPreferencesStore((s) => s.stageSplitRatio);
  const setRatio = useUiPreferencesStore((s) => s.setStageSplitRatio);
  const cleanupRef = useRef<(() => void) | null>(null);
  const elRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const ratioFromPointer = useCallback(
    (clientY: number): number | null => {
      const root = workspaceRef.current;
      if (!root) return null;
      const lib = root.querySelector('.tono-workspace-library')?.getBoundingClientRect();
      const car = root.querySelector('.tono-workspace-carousel')?.getBoundingClientRect();
      if (!lib || !car) return null;
      const total = lib.height + car.height;
      if (total <= 0) return null;
      if (listPlacement === 'top') return (clientY - lib.top) / total;
      return 1 - (clientY - car.top) / total;
    },
    [workspaceRef, listPlacement]
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    cleanupRef.current?.();
    const el = elRef.current;
    const pointerId = e.pointerId;
    try {
      el?.setPointerCapture?.(pointerId);
    } catch {
      // yakalama desteklenmiyorsa pencere dinleyicileri yeterli
    }
    el?.setAttribute('data-dragging', 'true');
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    let latest = useUiPreferencesStore.getState().stageSplitRatio;

    const onMove = (ev: PointerEvent) => {
      const r = ratioFromPointer(ev.clientY);
      if (r === null) return;
      latest = r;
      setRatio(r, false);
    };
    const finish = (save: boolean) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      el?.removeAttribute('data-dragging');
      try {
        el?.releasePointerCapture?.(pointerId);
      } catch {
        // yok say
      }
      cleanupRef.current = null;
      setRatio(latest, save);
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    cleanupRef.current = () => finish(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Sahne: ↑ listeyi küçültür. Raf: liste altta olduğundan ↑ listeyi büyütür.
    const up = listPlacement === 'top' ? -STEP : STEP;
    let next: number | null = null;
    if (e.key === 'ArrowUp') next = ratio + up;
    else if (e.key === 'ArrowDown') next = ratio - up;
    else if (e.key === 'Home') next = MIN;
    else if (e.key === 'End') next = MAX;
    else if (e.key === 'Enter') next = DEFAULT_STAGE_SPLIT;
    if (next === null) return;
    e.preventDefault();
    setRatio(next);
  };

  return (
    <div
      ref={elRef}
      role="separator"
      aria-orientation="horizontal"
      aria-label="Liste ve sahne yüksekliğini ayarla"
      aria-valuemin={20}
      aria-valuemax={80}
      aria-valuenow={Math.round(ratio * 100)}
      tabIndex={0}
      data-testid="stage-resizer"
      className="comic-splitter"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => setRatio(DEFAULT_STAGE_SPLIT)}
    >
      <span className="comic-splitter__grip" aria-hidden="true">
        <i /><i /><i />
      </span>
    </div>
  );
}
