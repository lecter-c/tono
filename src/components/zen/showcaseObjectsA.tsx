import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface RhythmValues {
  bass: number;
  mid: number;
  energy: number;
}

export interface ShowcaseMeshProps {
  isPlaying: boolean;
  rhythmRef: MutableRefObject<RhythmValues>;
  c1: THREE.Color;
  c2: THREE.Color;
  reduced: boolean;
}

export function GyroscopeMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  const r3 = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    const spd = isPlaying ? 1.1 + mid * 1.4 : 0.25;
    if (r1.current) { r1.current.rotation.x += dt * spd * 0.8; r1.current.rotation.y += dt * spd * 0.4; }
    if (r2.current) { r2.current.rotation.y += dt * spd * 1.1; r2.current.rotation.z += dt * spd * 0.5; }
    if (r3.current) { r3.current.rotation.z -= dt * spd * 1.4; r3.current.rotation.x += dt * spd * 0.6; }
    if (core.current) core.current.scale.setScalar(1 + bass * 0.25);
  });
  return (
    <group>
      <mesh ref={r1}><torusGeometry args={[1.22, 0.055, 16, 64]} /><meshStandardMaterial color={c1} metalness={0.8} roughness={0.22} /></mesh>
      <mesh ref={r2}><torusGeometry args={[0.92, 0.05, 16, 56]} /><meshStandardMaterial color={c2} metalness={0.8} roughness={0.22} /></mesh>
      <mesh ref={r3}><torusGeometry args={[0.62, 0.045, 16, 48]} /><meshStandardMaterial color={c1} metalness={0.85} roughness={0.18} /></mesh>
      <mesh ref={core}><octahedronGeometry args={[0.28, 0]} /><meshStandardMaterial color={c2} emissive={c2} emissiveIntensity={0.5} metalness={0.6} roughness={0.2} /></mesh>
    </group>
  );
}

export function KineticIrisMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    grp.current.rotation.z += dt * (isPlaying ? 0.45 : 0.1);
    const open = isPlaying ? 0.32 + bass * 0.35 : 0.22 + 0.06 * Math.sin(state.clock.elapsedTime);
    grp.current.children.forEach((ch, idx) => {
      const a = (idx / 8) * Math.PI * 2;
      ch.position.set(Math.cos(a) * (0.65 + open * 0.45), Math.sin(a) * (0.65 + open * 0.45), 0);
      ch.rotation.z = a + open * 0.9;
    });
  });
  return (
    <group ref={grp}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i}>
          <boxGeometry args={[0.72, 0.24, 0.06]} />
          <meshStandardMaterial color={i % 2 === 0 ? c1 : c2} metalness={0.78} roughness={0.24} />
        </mesh>
      ))}
    </group>
  );
}

export function DoubleHelixMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  const pairs = useMemo(() => Array.from({ length: 12 }, (_, i) => i), []);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    grp.current.rotation.y += dt * (isPlaying ? 0.9 + mid * 0.8 : 0.22);
    grp.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.5) * 0.18;
    grp.current.scale.setScalar(1 + bass * 0.08);
  });
  return (
    <group ref={grp} rotation={[0.25, 0, 0.2]}>
      {pairs.map((i) => {
        const t = (i / 11) * 2.2 - 1.1;
        const a = i * 0.58;
        const r = 0.52;
        return (
          <group key={i} position={[0, t, 0]}>
            <mesh position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
              <sphereGeometry args={[0.095, 14, 14]} />
              <meshStandardMaterial color={c1} emissive={c1} emissiveIntensity={0.4} roughness={0.25} />
            </mesh>
            <mesh position={[-Math.cos(a) * r, 0, -Math.sin(a) * r]}>
              <sphereGeometry args={[0.095, 14, 14]} />
              <meshStandardMaterial color={c2} emissive={c2} emissiveIntensity={0.4} roughness={0.25} />
            </mesh>
            <mesh rotation={[0, -a, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, r * 2, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function CrystalClusterMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  const dirs = useMemo(
    () => [
      [0, 0.8, 0],
      [0.6, 0.3, 0.4],
      [-0.6, 0.2, 0.4],
      [0.5, -0.4, -0.5],
      [-0.5, -0.3, -0.4],
      [0, -0.7, 0.3],
      [0.1, 0.1, -0.6],
    ],
    []
  );
  useFrame((_, delta) => {
    if (!grp.current || reduced) return;
    const { bass, energy } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    grp.current.rotation.y += dt * (isPlaying ? 0.55 + energy * 0.6 : 0.15);
    const spread = 0.45 + (isPlaying ? bass * 0.45 : 0);
    grp.current.children.forEach((ch, idx) => {
      const [dx, dy, dz] = dirs[idx];
      ch.position.set(dx * spread, dy * spread, dz * spread);
    });
  });
  return (
    <group ref={grp}>
      {dirs.map((d, i) => (
        <mesh key={i} rotation={[d[2], d[0], d[1]]}>
          <cylinderGeometry args={[0, 0.24, 0.82, 5]} />
          <meshPhysicalMaterial color={i % 2 === 0 ? c1 : c2} roughness={0.14} metalness={0.25} clearcoat={0.9} iridescence={0.6} />
        </mesh>
      ))}
    </group>
  );
}

export function OrigamiFlowerMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    grp.current.rotation.y += dt * (isPlaying ? 0.5 + mid * 0.4 : 0.12);
    const bloom = isPlaying ? 0.45 + bass * 0.55 : 0.38 + 0.08 * Math.sin(state.clock.elapsedTime);
    grp.current.children.forEach((ch, idx) => {
      const a = (idx / 8) * Math.PI * 2;
      ch.rotation.set(0, -a, bloom);
    });
  });
  return (
    <group ref={grp} rotation={[0.45, 0, 0]}>
      {Array.from({ length: 8 }).map((_, i) => (
        <group key={i}>
          <mesh position={[0, 0.45, 0]}>
            <coneGeometry args={[0.26, 0.9, 3]} />
            <meshStandardMaterial color={i % 2 === 0 ? c1 : c2} roughness={0.35} metalness={0.2} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
