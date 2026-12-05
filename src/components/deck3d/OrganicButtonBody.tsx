import type { RefObject } from 'react';
import * as THREE from 'three';
import type { PlayerEngineStyle } from '../../types/theme';

interface OrganicButtonBodyProps {
  family: Exclude<PlayerEngineStyle, 'mechanical'>;
  isHero: boolean;
  bodyGeo: THREE.BufferGeometry;
  waterBasinGeo: THREE.BufferGeometry | null;
  jellyEdgesGeo: THREE.BufferGeometry | null;
  smokeMat: THREE.ShaderMaterial | null;
  physMatRef: RefObject<THREE.MeshPhysicalMaterial | null>;
  coreMatRef: RefObject<THREE.MeshStandardMaterial | null>;
}

export function OrganicButtonBody({
  family,
  isHero,
  bodyGeo,
  waterBasinGeo,
  jellyEdgesGeo,
  smokeMat,
  physMatRef,
  coreMatRef,
}: OrganicButtonBodyProps) {
  if (family === 'smoke' && smokeMat) {
    return <mesh geometry={bodyGeo} material={smokeMat} />;
  }

  if (family === 'water' && waterBasinGeo) {
    return (
      <group>
        <mesh geometry={waterBasinGeo}>
          <meshStandardMaterial color="#162033" roughness={0.38} metalness={0.55} />
        </mesh>
        <mesh geometry={bodyGeo} position={[0, 0, 0.06]}>
          <meshPhysicalMaterial
            ref={physMatRef}
            roughness={0.05}
            metalness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.04}
            transmission={0.78}
            ior={1.333}
            thickness={0.75}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  if (family === 'cloud') {
    return (
      <mesh geometry={bodyGeo}>
        <meshPhysicalMaterial
          ref={physMatRef}
          color="#e2e8f0"
          roughness={0.82}
          metalness={0.01}
          clearcoat={0.05}
        />
      </mesh>
    );
  }

  if (family === 'jelly') {
    return (
      <group>
        <mesh geometry={bodyGeo}>
          <meshPhysicalMaterial
            ref={physMatRef}
            roughness={0.14}
            metalness={0.04}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
            transmission={0.62}
            ior={1.42}
            thickness={1.1}
            transparent
            opacity={0.9}
          />
        </mesh>
        {jellyEdgesGeo && (
          <lineSegments geometry={jellyEdgesGeo} scale={0.68}>
            <lineBasicMaterial color="#ffffff" transparent opacity={0.28} />
          </lineSegments>
        )}
      </group>
    );
  }

  if (family === 'liquidGlass') {
    return (
      <group>
        <mesh geometry={bodyGeo}>
          <meshPhysicalMaterial
            ref={physMatRef}
            roughness={0.04}
            metalness={0.06}
            clearcoat={1}
            clearcoatRoughness={0.04}
            transmission={0.86}
            ior={1.52}
            thickness={1.25}
            iridescence={0.85}
            transparent
            opacity={0.94}
          />
        </mesh>
        <mesh position={[0, 0, -0.05]}>
          <ringGeometry args={[isHero ? 0.25 : 0.2, isHero ? 0.3 : 0.24, 8]} />
          <meshStandardMaterial ref={coreMatRef} roughness={0.2} metalness={0.15} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  return (
    <mesh geometry={bodyGeo}>
      <meshPhysicalMaterial
        ref={physMatRef}
        roughness={0.05}
        metalness={0.26}
        clearcoat={1}
        clearcoatRoughness={0.04}
        iridescence={0.48}
      />
    </mesh>
  );
}
