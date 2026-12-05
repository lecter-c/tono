import type { RefObject } from 'react';
import * as THREE from 'three';
import type { PlayerEngineStyle } from '../../types/theme';

const CLOUD_LOBES: Array<[number, number, number, number]> = [
  [-0.22, -0.02, 0.02, 0.24],
  [-0.08, 0.12, 0.05, 0.28],
  [0.12, 0.1, 0.04, 0.27],
  [0.24, -0.03, 0.01, 0.23],
  [0.0, -0.1, 0.04, 0.26],
  [0.0, 0.02, 0.09, 0.3],
];

interface OrganicButtonBodyProps {
  family: Exclude<PlayerEngineStyle, 'mechanical'>;
  isHero: boolean;
  bodyGeo: THREE.BufferGeometry;
  smokeMat: THREE.ShaderMaterial | null;
  physMatRef: RefObject<THREE.MeshPhysicalMaterial | null>;
  coreMatRef: RefObject<THREE.MeshStandardMaterial | null>;
}

export function OrganicButtonBody({
  family,
  isHero,
  bodyGeo,
  smokeMat,
  physMatRef,
  coreMatRef,
}: OrganicButtonBodyProps) {
  if (family === 'smoke' && smokeMat) {
    return <mesh geometry={bodyGeo} material={smokeMat} scale={1.16} />;
  }

  if (family === 'cloud') {
    return (
      <group scale={isHero ? 1.18 : 0.96}>
        {CLOUD_LOBES.map(([lx, ly, lz, lr], i) => (
          <mesh key={i} position={[lx, ly, lz]}>
            <sphereGeometry args={[lr, 24, 18]} />
            <meshPhysicalMaterial
              ref={i === 0 ? physMatRef : undefined}
              color="#e2e8f0"
              roughness={0.68}
              metalness={0.02}
              clearcoat={0.1}
            />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <>
      <mesh geometry={bodyGeo}>
        <meshPhysicalMaterial
          ref={physMatRef}
          roughness={
            family === 'water' ? 0.08 : family === 'liquidGlass' ? 0.05 : family === 'ink' ? 0.06 : 0.14
          }
          metalness={family === 'ink' ? 0.28 : 0.05}
          clearcoat={1}
          clearcoatRoughness={0.08}
          transmission={
            family === 'liquidGlass' ? 0.85 : family === 'water' ? 0.72 : family === 'jelly' ? 0.58 : 0
          }
          ior={family === 'liquidGlass' ? 1.52 : 1.33}
          thickness={0.95}
          iridescence={family === 'liquidGlass' || family === 'ink' ? 0.8 : 0.2}
          transparent={family !== 'ink'}
          opacity={family === 'ink' ? 1 : 0.92}
        />
      </mesh>
      {family === 'liquidGlass' && (
        <mesh position={[0, 0, -0.02]}>
          <torusGeometry args={[isHero ? 0.34 : 0.27, 0.032, 12, 36]} />
          <meshStandardMaterial ref={coreMatRef} roughness={0.2} metalness={0.1} />
        </mesh>
      )}
    </>
  );
}
