import { useEffect, useRef } from 'react';
import type { CarouselAnimation } from '../../types/theme';
import type { PlaylistBarMode } from '../../store/uiPreferencesStore';
import { getCircularOffset, getFlowPose, getRingPose, poseStyle } from './carouselGeometry';

interface MotionOptions {
  key: string; count: number; focus: number; slots: number;
  mode: PlaylistBarMode; animation: CarouselAnimation; width: number; height: number;
}

/** Only DOM transforms are updated during motion; React owns selection, not frames. */
export function useCarouselMotion(options: MotionOptions) {
  const layerRef = useRef<HTMLDivElement>(null);
  const motion = useRef({ key: options.key, count: options.count, lastFocus: options.focus, position: options.focus, target: options.focus });
  useEffect(() => {
    const state = motion.current;
    if (state.key !== options.key || state.count !== options.count) {
      Object.assign(state, { key: options.key, count: options.count, lastFocus: options.focus, position: options.focus, target: options.focus });
    } else {
      state.target += getCircularOffset(options.focus, state.lastFocus, options.count);
      state.lastFocus = options.focus;
    }
    // Yalnızca Sahne (halka) kare başına DOM hareketi kullanır; raf/kenar native scroll'dur.
    if (options.mode !== 'ring') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, lastTime = 0;
    const draw = (now: number) => {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      state.position = reduced ? state.target : state.position + (state.target - state.position) * (1 - Math.exp(-15 * dt));
      const settled = Math.abs(state.target - state.position) < 0.001;
      if (settled) state.position = state.target;
      for (const card of layerRef.current?.querySelectorAll<HTMLElement>('[data-card-index]') ?? []) {
        const offset = getCircularOffset(Number(card.dataset.cardIndex), state.position, options.count);
        const pose = options.mode === 'ring'
          ? getRingPose(offset, options.slots, options.width, options.height)
          : getFlowPose(offset, options.animation, options.width, options.height, options.mode === 'leftFlow' ? 'left' : options.mode === 'rightFlow' ? 'right' : 'horizontal');
        const style = poseStyle(pose);
        card.style.transform = style.transform;
        card.style.opacity = String(style.opacity);
        card.style.zIndex = String(style.zIndex);
        card.style.pointerEvents = pose.visible && pose.opacity > 0.1 ? 'auto' : 'none';
        card.style.visibility = pose.visible ? 'visible' : 'hidden';
        card.dataset.motion = settled ? 'idle' : 'moving';
      }
      if (!settled) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [options.key, options.count, options.focus, options.slots, options.mode, options.animation, options.width, options.height]);
  return layerRef;
}
