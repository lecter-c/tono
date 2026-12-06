import { useRenderDpr } from '../../hooks/useRenderDpr';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import type { VisualizerStyle } from '../../types/theme';
import { computeSafeCameraDistance } from './cameraFit';
import {
  CrystalClusterMesh,
  DoubleHelixMesh,
  GyroscopeMesh,
  KineticIrisMesh,
  OrigamiFlowerMesh,
} from './showcaseObjectsA';
import {
  HelicoidMesh,
  LissajousMesh,
  MetaballOrganismMesh,
  TensegrityMesh,
  WaveDiscMesh,
} from './showcaseObjectsB';

export type Showcase3DMode =
  | 'gyroscope3d'
  | 'kineticIris3d'
  | 'doubleHelix3d'
  | 'crystalCluster3d'
  | 'origamiFlower3d'
  | 'tensegrity3d'
  | 'lissajous3d'
  | 'helicoid3d'
  | 'metaball3d'
  | 'waveDisc3d';

export const SHOWCASE_3D_MODES = new Set<VisualizerStyle>([
  'gyroscope3d',
  'kineticIris3d',
  'doubleHelix3d',
  'crystalCluster3d',
  'origamiFlower3d',
  'tensegrity3d',
  'lissajous3d',
  'helicoid3d',
  'metaball3d',
  'waveDisc3d',
]);

function ShowcaseRig({ mode }: { mode: Showcase3DMode }) {
  const { camera, size } = useThree();
  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const trackId = usePlayerStore((s) => s.playback.currentTrack?.id ?? null);
  const colors = useThemeStore((s) => s.theme.colors);
  const glow = useThemeStore((s) => s.theme.glow);

  const reduced = useMemo(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    []
  );
  const c1 = useMemo(() => new THREE.Color(glow.enabled ? glow.color : colors.accent), [glow.enabled, glow.color, colors.accent]);
  const c2 = useMemo(() => new THREE.Color(colors.accentSecondary), [colors.accentSecondary]);
  const frameRef = useRef({ bass: 0, mid: 0, energy: 0 });

  useEffect(() => {
    const aspect = size.height > 0 ? size.width / size.height : 1;
    camera.position.z = computeSafeCameraDistance(1.52, 36, aspect, 1.24, 1.18);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  useFrame((state) => {
    const f = sampleRhythmFrame(state.clock.elapsedTime, isPlaying, trackId);
    frameRef.current.bass = f.bass;
    frameRef.current.mid = f.mid;
    frameRef.current.energy = f.energy;
  });

  const props = {
    isPlaying,
    rhythmRef: frameRef,
    c1,
    c2,
    reduced,
  };

  switch (mode) {
    case 'gyroscope3d': return <GyroscopeMesh {...props} />;
    case 'kineticIris3d': return <KineticIrisMesh {...props} />;
    case 'doubleHelix3d': return <DoubleHelixMesh {...props} />;
    case 'crystalCluster3d': return <CrystalClusterMesh {...props} />;
    case 'origamiFlower3d': return <OrigamiFlowerMesh {...props} />;
    case 'tensegrity3d': return <TensegrityMesh {...props} />;
    case 'lissajous3d': return <LissajousMesh {...props} />;
    case 'helicoid3d': return <HelicoidMesh {...props} />;
    case 'metaball3d': return <MetaballOrganismMesh {...props} />;
    case 'waveDisc3d': return <WaveDiscMesh {...props} />;
  }
}

export function Showcase3DCanvas({
  mode,
  width,
  height = 220,
}: {
  mode: Showcase3DMode;
  width?: number;
  height?: number;
}) {
  const dpr = useRenderDpr('canvas');
  return (
    <div
      data-testid="showcase-3d-canvas"
      data-showcase-mode={mode}
      style={{
        height: `${height}px`,
        width: width ? `${width}px` : '100%',
      }}
      className="max-w-full select-none"
    >
      <Canvas dpr={dpr} camera={{ position: [0, 0, 6.2], fov: 36 }} gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}>
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 5, 4]} intensity={1.45} />
        <directionalLight position={[-4, -3, 3]} intensity={0.65} />
        <ShowcaseRig mode={mode} />
      </Canvas>
    </div>
  );
}
