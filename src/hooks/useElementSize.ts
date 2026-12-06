import { useCallback, useEffect, useState } from 'react';

export function useElementSize<T extends HTMLElement>(fallbackWidth = 1024, fallbackHeight = 600) {
  const [el, setElement] = useState<T | null>(null);
  const ref = useCallback((node: T | null) => setElement(node), []);
  const [size, setSize] = useState({ width: fallbackWidth, height: fallbackHeight });
  useEffect(() => {
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const width = Math.round(rect.width), height = Math.round(rect.height);
      setSize((old) => old.width === width && old.height === height ? old : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [el]);
  return { ref, ...size };
}
