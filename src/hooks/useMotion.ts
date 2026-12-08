import { useEffect, useState } from 'react';
import type { RenderQuality } from '../lib/renderQuality';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

function getMediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(REDUCE_QUERY) ?? null;
}

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => getMediaQuery()?.matches ?? false);
  useEffect(() => {
    const mq = getMediaQuery();
    if (!mq) return;
    const onChange = () => setReduced(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

export function useReducedMotion(): boolean {
  const pref = useUiPreferencesStore((s) => s.motionPreference);
  const system = useSystemReducedMotion();
  if (pref === 'reduced') return true;
  if (pref === 'full') return false;
  return system;
}

export function useStaticBackground(): boolean {
  const reduced = useReducedMotion();
  const guardActive = useUiPreferencesStore((s) => s.performanceGuardActive);
  return reduced || guardActive;
}

export function useEffectiveRenderQuality(): RenderQuality {
  const quality = useUiPreferencesStore((s) => s.renderQuality);
  const guardActive = useUiPreferencesStore((s) => s.performanceGuardActive);
  return guardActive && quality === 'auto' ? 'performance' : quality;
}
