import type { RefObject } from 'react';
import * as THREE from 'three';
import type { OrganicFamilyKey, OrganicSurfaceVariant, RimStyle } from '../../types/theme';

interface OrganicButtonBodyProps {
  family: OrganicFamilyKey;
  surfaceVariant: OrganicSurfaceVariant;
  rimStyle: RimStyle;
  isHero: boolean;
  bodyGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  waterBasinGeo: THREE.BufferGeometry | null;
  jellyEdgesGeo: THREE.BufferGeometry | null;
  smokeMat: THREE.ShaderMaterial | null;
  physMatRef: RefObject<THREE.MeshPhysicalMaterial | null>;
  coreMatRef: RefObject<THREE.MeshStandardMaterial | null>;
  rimMatRef: RefObject<THREE.MeshBasicMaterial | null>;
}

export function OrganicButtonBody({
  family,
  surfaceVariant,
  rimStyle,
  isHero,
  bodyGeo,
  rimGeo,
  waterBasinGeo,
  jellyEdgesGeo,
  smokeMat,
  physMatRef,
  coreMatRef,
  rimMatRef,
}: OrganicButtonBodyProps) {
  const isFrosted = surfaceVariant === 'frosted';
  const rimNode = rimStyle !== 'none' && (
    <mesh
      geometry={rimGeo}
      position={[0, 0, rimStyle === 'underlight' ? -0.14 : 0.02]}
      scale={rimStyle === 'underlight' ? 1.05 : 1}
    >
      <meshBasicMaterial ref={rimMatRef} transparent opacity={0.35} side={THREE.DoubleSide} />
    </mesh>
  );

  if (family === 'smoke' && smokeMat) {
    return (
      <group>
        <mesh geometry={bodyGeo} material={smokeMat} />
        {rimNode}
      </group>
    );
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
            roughness={isFrosted ? 0.28 : 0.05}
            metalness={0.04}
            clearcoat={1}
            clearcoatRoughness={isFrosted ? 0.25 : 0.04}
            transmission={isFrosted ? 0.45 : 0.78}
            ior={1.333}
            thickness={0.75}
            transparent
            opacity={isFrosted ? 0.96 : 0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
        {rimNode}
      </group>
    );
  }

  if (family === 'cloud') {
    return (
      <group>
        <mesh geometry={bodyGeo}>
          <meshPhysicalMaterial
            ref={physMatRef}
            color="#e2e8f0"
            roughness={isFrosted ? 0.55 : 0.84}
            metalness={isFrosted ? 0.08 : 0.01}
            iridescence={isFrosted ? 0.45 : 0}
            transparent={surfaceVariant === 'tinted'}
            opacity={surfaceVariant === 'tinted' ? 0.86 : 1}
          />
        </mesh>
        {rimNode}
      </group>
    );
  }

  if (family === 'jelly') {
    return (
      <group>
        <mesh geometry={bodyGeo}>
          <meshPhysicalMaterial
            ref={physMatRef}
            roughness={isFrosted ? 0.36 : 0.12}
            metalness={0.04}
            clearcoat={isFrosted ? 0.4 : 0.95}
            transmission={surfaceVariant === 'tinted' ? 0.22 : isFrosted ? 0.42 : 0.65}
            ior={1.42}
            thickness={1.1}
            transparent
            opacity={0.92}
          />
        </mesh>
        {jellyEdgesGeo && (
          <lineSegments geometry={jellyEdgesGeo} scale={0.68}>
            <lineBasicMaterial color="#ffffff" transparent opacity={0.28} />
          </lineSegments>
        )}
        {rimNode}
      </group>
    );
  }

  if (family === 'liquidGlass') {
    return (
      <group>
        <mesh geometry={bodyGeo}>
          <meshPhysicalMaterial
            ref={physMatRef}
            roughness={isFrosted ? 0.32 : 0.04}
            metalness={0.06}
            clearcoat={1}
            clearcoatRoughness={isFrosted ? 0.26 : 0.04}
            transmission={isFrosted ? 0.55 : 0.86}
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
        {rimNode}
      </group>
    );
  }

  return (
    <group>
      <mesh geometry={bodyGeo}>
        <meshPhysicalMaterial
          ref={physMatRef}
          roughness={isFrosted ? 0.22 : 0.05}
          metalness={isFrosted ? 0.65 : 0.24}
          clearcoat={1}
          clearcoatRoughness={0.04}
          iridescence={0.5}
        />
      </mesh>
      {rimNode}
    </group>
  );
}
