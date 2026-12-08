import { useEffect, useState } from 'react';
import { getRenderDpr, observeDisplayChanges, type RenderLayer } from '../lib/renderQuality';
import { useEffectiveRenderQuality } from './useMotion';

export function useRenderDpr(layer: RenderLayer): number {
  const quality = useEffectiveRenderQuality();
  const [nativeDpr, setNativeDpr] = useState(() => window.devicePixelRatio || 1);
  useEffect(() => observeDisplayChanges(() => setNativeDpr(window.devicePixelRatio || 1)), []);
  return getRenderDpr(quality, nativeDpr, layer);
}
