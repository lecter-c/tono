import { lazy, Suspense } from 'react';
import { useThemeStore } from '../../store/themeStore';
import { FlatTransport } from './FlatTransport';

const Transport3DCanvas = lazy(() =>
  import('../deck3d/Transport3DCanvas').then((m) => ({ default: m.Transport3DCanvas }))
);

export function PlayerEngineHost({ large = false }: { large?: boolean } = {}) {
  const material = useThemeStore((s) => s.theme.design.material);

  if (material !== 'physical') return <FlatTransport large={large} />;

  return (
    <Suspense fallback={<FlatTransport large={large} />}>
      <Transport3DCanvas />
    </Suspense>
  );
}
