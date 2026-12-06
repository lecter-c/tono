import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import type { ShowcaseMeshProps } from './showcaseObjectsA';

export function TensegrityMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    grp.current.rotation.y += dt * (isPlaying ? 0.6 + mid * 0.5 : 0.14);
    grp.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.8) * (0.15 + bass * 0.18);
  });
  const struts: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
    { pos: [0.35, 0, 0], rot: [0.3, 0, 0.25] },
    { pos: [-0.35, 0, 0], rot: [-0.3, 0, -0.25] },
    { pos: [0, 0.32, 0.25], rot: [0.2, 0.4, Math.PI / 2] },
    { pos: [0, -0.32, -0.25], rot: [-0.2, -0.4, Math.PI / 2] },
  ];
  return (
    <group ref={grp}>
      {struts.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={s.rot}>
          <cylinderGeometry args={[0.045, 0.045, 1.55, 12]} />
          <meshStandardMaterial color={i % 2 === 0 ? c1 : c2} metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      <mesh>
        <octahedronGeometry args={[0.92, 0]} />
        <meshBasicMaterial color={c1} wireframe transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

class LissajousCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 2;
    return target.set(Math.sin(3 * a) * 0.92, Math.sin(4 * a) * 0.85, Math.cos(5 * a) * 0.72);
  }
}

export function LissajousMesh({ isPlaying, rhythmRef, c1, reduced }: ShowcaseMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => new THREE.TubeGeometry(new LissajousCurve(), 180, 0.065, 12, true), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, delta) => {
    if (!meshRef.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    meshRef.current.rotation.y += dt * (isPlaying ? 0.65 + mid * 0.6 : 0.16);
    meshRef.current.rotation.x += dt * 0.25;
    meshRef.current.scale.setScalar(1 + bass * 0.12);
  });
  return (
    <mesh ref={meshRef} geometry={geo}>
      <meshPhysicalMaterial color={c1} emissive={c1} emissiveIntensity={0.25} roughness={0.18} metalness={0.5} clearcoat={0.8} iridescence={0.6} />
    </mesh>
  );
}

export function HelicoidMesh({ isPlaying, rhythmRef, c1, reduced }: ShowcaseMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const g = new ParametricGeometry(
      (u, v, target) => {
        const a = (u - 0.5) * Math.PI * 3.5;
        const r = (v - 0.5) * 1.45;
        target.set(r * Math.cos(a), (u - 0.5) * 1.65, r * Math.sin(a));
      },
      64,
      18
    );
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, delta) => {
    if (!meshRef.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const dt = Math.min(delta, 0.05);
    meshRef.current.rotation.y += dt * (isPlaying ? 0.85 + mid * 0.7 : 0.2);
    meshRef.current.scale.setScalar(1 + bass * 0.1);
  });
  return (
    <mesh ref={meshRef} geometry={geo} rotation={[0.3, 0, 0.15]}>
      <meshPhysicalMaterial color={c1} side={THREE.DoubleSide} roughness={0.22} metalness={0.55} iridescence={0.65} />
    </mesh>
  );
}

export function MetaballOrganismMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const t = state.clock.elapsedTime;
    grp.current.rotation.y += Math.min(delta, 0.05) * (isPlaying ? 0.45 : 0.12);
    grp.current.children.forEach((ch, idx) => {
      if (idx === 0) { ch.scale.setScalar(1 + bass * 0.22); return; }
      const phase = t * (isPlaying ? 1.8 + mid : 0.4) + idx * 1.4;
      const dist = 0.52 + Math.sin(phase) * (0.28 + bass * 0.2);
      ch.position.set(Math.cos(phase * 0.7 + idx) * dist, Math.sin(phase * 0.9) * dist * 0.7, Math.sin(phase * 0.6 + idx) * dist);
    });
  });
  return (
    <group ref={grp}>
      <mesh><sphereGeometry args={[0.48, 28, 28]} /><meshPhysicalMaterial color={c1} roughness={0.1} metalness={0.2} clearcoat={1} /></mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.28, 24, 24]} />
          <meshPhysicalMaterial color={i % 2 === 0 ? c2 : c1} roughness={0.12} metalness={0.25} clearcoat={1} />
        </mesh>
      ))}
    </group>
  );
}

export function WaveDiscMesh({ isPlaying, rhythmRef, c1, c2, reduced }: ShowcaseMeshProps) {
  const grp = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (!grp.current || reduced) return;
    const { bass, mid } = rhythmRef.current;
    const t = state.clock.elapsedTime;
    grp.current.rotation.z += Math.min(delta, 0.05) * (isPlaying ? 0.4 : 0.1);
    grp.current.children.forEach((ch, idx) => {
      const wave = Math.sin(t * (isPlaying ? 4.2 + mid * 2 : 1.0) - idx * 0.45);
      ch.scale.z = 1 + (0.6 + wave * 0.6) * (isPlaying ? 1 + bass * 1.6 : 0.4);
    });
  });
  return (
    <group ref={grp} rotation={[-0.65, 0, 0]}>
      {Array.from({ length: 24 }).map((_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[0.52, 0.11, 0.14]} />
            <meshStandardMaterial color={i % 2 === 0 ? c1 : c2} metalness={0.65} roughness={0.25} />
          </mesh>
        );
      })}
    </group>
  );
}
