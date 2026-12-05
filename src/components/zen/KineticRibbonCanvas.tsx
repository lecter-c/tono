import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

function RibbonMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const ribbonMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const rimMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const tmpColorA = useMemo(() => new THREE.Color(), []);
  const tmpColorB = useMemo(() => new THREE.Color(), []);
  const reducedMotionRef = useRef(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const geo = useMemo(() => new THREE.TorusKnotGeometry(1.12, 0.22, 160, 28, 2, 3), []);
  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-8 * dt);
    const t = state.clock.elapsedTime;
    const pb = usePlayerStore.getState().playback;
    const { glow, colors } = useThemeStore.getState().theme;
    const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

    if (groupRef.current) {
      if (!reducedMotionRef.current) {
        const speed = pb.isPlaying ? 0.38 + frame.mid * 0.22 : 0.12;
        groupRef.current.rotation.y += dt * speed;
        groupRef.current.rotation.x = Math.sin(t * 0.45) * 0.28;
        groupRef.current.rotation.z = Math.cos(t * 0.32) * 0.14;
      }
      const breath = 1 + (pb.isPlaying ? frame.bass * 0.12 : 0.015 * Math.sin(t));
      groupRef.current.scale.setScalar(breath);
    }

    const wave = 0.5 + 0.5 * Math.sin(t * 0.9);
    tmpColorA.set(glow.enabled ? glow.color : colors.accent);
    tmpColorB.set(colors.accentSecondary);
    tmpColorA.lerp(tmpColorB, wave);

    if (ribbonMatRef.current) {
      ribbonMatRef.current.color.lerp(tmpColorA, lerp);
      ribbonMatRef.current.emissive.lerp(tmpColorA, lerp);
      ribbonMatRef.current.emissiveIntensity = glow.enabled
        ? 0.32 + frame.bass * 0.48 * Math.min(glow.intensity, 1.1)
        : 0.14;
    }

    if (rimMatRef.current) {
      rimMatRef.current.color.lerp(tmpColorB, lerp);
      rimMatRef.current.opacity = 0.16 + frame.energy * 0.22;
    }

    if (lightRef.current) {
      lightRef.current.color.lerp(tmpColorA, lerp);
      lightRef.current.intensity = 1.8 + frame.bass * 1.6;
    }
  });

  return (
    <group ref={groupRef}>
      <pointLight ref={lightRef} position={[2.2, 2.4, 3]} distance={12} intensity={2.2} />
      <mesh geometry={geo}>
        <meshPhysicalMaterial
          ref={ribbonMatRef}
          roughness={0.22}
          metalness={0.48}
          clearcoat={0.7}
          clearcoatRoughness={0.18}
          iridescence={0.65}
        />
      </mesh>
      <mesh geometry={geo} scale={1.03}>
        <meshBasicMaterial ref={rimMatRef} wireframe transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

export function KineticRibbonCanvas({ height = 220 }: { height?: number }) {
  return (
    <div
      data-testid="kinetic-ribbon-canvas"
      style={{ height: `${height}px` }}
      className="w-full max-w-md select-none"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 4.5], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 5, 4]} intensity={1.35} />
        <directionalLight position={[-4, -3, 3]} intensity={0.55} />
        <RibbonMesh />
      </Canvas>
    </div>
  );
}
