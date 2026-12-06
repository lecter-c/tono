import { useEffect, useState } from 'react';
import { getRenderDpr, observeDisplayChanges, type RenderLayer } from '../lib/renderQuality';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';

export function useRenderDpr(layer: RenderLayer): number {
  const quality = useUiPreferencesStore((s) => s.renderQuality);
  const [nativeDpr, setNativeDpr] = useState(() => window.devicePixelRatio || 1);
  useEffect(() => observeDisplayChanges(() => setNativeDpr(window.devicePixelRatio || 1)), []);
  return getRenderDpr(quality, nativeDpr, layer);
}
