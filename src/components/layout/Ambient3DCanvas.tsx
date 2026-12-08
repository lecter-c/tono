import { useEffect, useMemo, useRef } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useThemeStore } from '../../store/themeStore';
import { usePlayerStore } from '../../store/playerStore';

type Scene3DMode = 'orbs3d' | 'wave3d' | 'particles3d';

const mouseRef = { x: 0, y: 0 };

function OrbsScene() {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const accentLightRef = useRef<THREE.PointLight>(null);

  const count = 14;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i % 5) - 2) * 2.6 + (Math.sin(i * 2.3) * 0.8),
        y: (Math.floor(i / 5) - 1) * 2.1 + Math.cos(i * 1.7) * 0.7,
        z: -2 - (i % 4) * 1.6,
        scale: 0.45 + (i % 4) * 0.24,
        speed: 0.35 + (i % 5) * 0.12,
        phase: i * 0.9,
      })),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-6 * dt);
    const t = state.clock.elapsedTime;
    const isPlaying = usePlayerStore.getState().playback.isPlaying;
    const { colors, glow } = useThemeStore.getState().theme;
    const speedMult = isPlaying ? 1.35 : 0.65;

    if (groupRef.current) {
      groupRef.current.rotation.y += (mouseRef.x * 0.14 - groupRef.current.rotation.y) * lerp;
      groupRef.current.rotation.x += (-mouseRef.y * 0.1 - groupRef.current.rotation.x) * lerp;
    }

    if (meshRef.current) {
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        dummy.position.set(
          s.x + Math.sin(t * s.speed * speedMult + s.phase) * 0.45,
          s.y + Math.cos(t * s.speed * 0.85 * speedMult + s.phase) * 0.4,
          s.z + Math.sin(t * 0.4 + s.phase) * 0.5
        );
        const pulse = isPlaying ? 1 + Math.sin(t * 2.2 + s.phase) * 0.06 : 1;
        dummy.scale.setScalar(s.scale * pulse);
        dummy.rotation.set(t * 0.15 + s.phase, t * 0.2 + s.phase, 0);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (matRef.current) {
      tmpColor.set(colors.accent);
      matRef.current.color.lerp(tmpColor, lerp);
      tmpColor.set(glow.color);
      matRef.current.emissive.lerp(tmpColor, lerp);
      matRef.current.emissiveIntensity = glow.enabled ? 0.35 * glow.intensity : 0.1;
    }

    if (accentLightRef.current) {
      tmpColor.set(glow.color);
      accentLightRef.current.color.lerp(tmpColor, lerp);
      accentLightRef.current.intensity = glow.enabled ? 3.2 * glow.intensity : 1.2;
    }
  });

  return (
    <group ref={groupRef}>
      <pointLight ref={accentLightRef} position={[0, 2, 4]} distance={18} intensity={3} />
      <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshPhysicalMaterial
          ref={matRef}
          roughness={0.18}
          metalness={0.25}
          clearcoat={0.9}
          transparent
          opacity={0.72}
        />
      </instancedMesh>
    </group>
  );
}

function WaveScene() {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const geo = useMemo(() => new THREE.PlaneGeometry(24, 14, 34, 20), []);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-6 * dt);
    const t = state.clock.elapsedTime;
    const isPlaying = usePlayerStore.getState().playback.isPlaying;
    const { glow, colors } = useThemeStore.getState().theme;
    const speed = isPlaying ? 1.45 : 0.55;
    const amp = isPlaying ? 0.65 : 0.32;

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z =
        Math.sin(x * 0.45 + t * speed) * Math.cos(y * 0.5 + t * speed * 0.7) * amp +
        Math.sin((x + y) * 0.25 - t * 0.6) * amp * 0.4;
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;

    if (meshRef.current) {
      meshRef.current.rotation.x = -1.08 + -mouseRef.y * 0.08;
      meshRef.current.rotation.z = mouseRef.x * 0.08;
    }

    if (matRef.current) {
      tmpColor.set(glow.enabled ? glow.color : colors.accent);
      matRef.current.color.lerp(tmpColor, lerp);
    }
  });

  return (
    <mesh ref={meshRef} geometry={geo} position={[0, -1.6, -3.5]}>
      <meshBasicMaterial ref={matRef} wireframe transparent opacity={0.42} />
    </mesh>
  );
}

function ParticlesScene() {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const count = 650;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const rand = (seed: number) => {
      const v = Math.sin(seed) * 43758.5453123;
      return v - Math.floor(v);
    };
    // Symmetric 360-degree spherical shell + volume so rotating never leaves empty gaps
    for (let i = 0; i < count; i++) {
      const theta = rand(i * 12.9898 + 1.1) * Math.PI * 2;
      const phi = Math.acos(2 * rand(i * 78.233 + 2.3) - 1);
      const radius = 4.5 + rand(i * 39.425 + 3.7) * 14;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.65;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-5 * dt);
    const isPlaying = usePlayerStore.getState().playback.isPlaying;
    const { glow, colors } = useThemeStore.getState().theme;

    if (pointsRef.current) {
      pointsRef.current.rotation.y += dt * (isPlaying ? 0.065 : 0.025);
      pointsRef.current.rotation.x += (-mouseRef.y * 0.14 - pointsRef.current.rotation.x) * lerp;
      pointsRef.current.position.x += (mouseRef.x * 0.4 - pointsRef.current.position.x) * lerp;
    }

    if (matRef.current) {
      tmpColor.set(glow.enabled ? glow.color : colors.accent);
      matRef.current.color.lerp(tmpColor, lerp);
    }
  });

  return (
    <points ref={pointsRef} geometry={geo}>
      <pointsMaterial ref={matRef} size={0.09} transparent opacity={0.82} sizeAttenuation />
    </points>
  );
}

function InvalidateOnChange({ paused }: { paused: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [paused, invalidate]);
  return null;
}

export function Ambient3DCanvas({ mode, paused = false }: { mode: Scene3DMode; paused?: boolean }) {
  const dpr = useRenderDpr('background');
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      mouseRef.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <Canvas
      frameloop={paused ? 'demand' : 'always'}
      dpr={dpr}
      camera={{ position: [0, 0, 7.5], fov: 48, near: 0.1, far: 40 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
    >
      <InvalidateOnChange paused={paused} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 5]} intensity={1.2} />
      {mode === 'orbs3d' && <OrbsScene />}
      {mode === 'wave3d' && <WaveScene />}
      {mode === 'particles3d' && <ParticlesScene />}
    </Canvas>
  );
}
