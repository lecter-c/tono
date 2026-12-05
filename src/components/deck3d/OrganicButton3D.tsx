import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { playButtonSound } from '../../lib/tactileSound';
import { useThemeStore } from '../../store/themeStore';
import type { OrganicFamilyKey } from '../../types/theme';
import { createGlyphGeometry, type GlyphType } from './buttonGeometries';
import { OrganicButtonBody } from './OrganicButtonBody';
import {
  createCloudClusterGeometry,
  createInkTeardropGeometry,
  createJellyBlockGeometry,
  createOrganicRimGeometry,
  createPrismLensGeometry,
  createSmokeButtonShaderMaterial,
  createSmokeVortexGeometry,
  createWaterBasinRimGeometry,
  createWaterSurfaceGeometry,
} from './organicMeshGeometries';

interface OrganicButton3DProps {
  position: [number, number, number];
  glyph: GlyphType;
  family: OrganicFamilyKey;
  isHero?: boolean;
  isActive?: boolean;
  onPress: () => void;
}

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();

export function OrganicButton3D({ position, glyph, family, isHero = false, isActive = false, onPress }: OrganicButton3DProps) {
  const profile = useThemeStore((s) => s.theme.controls3D.organicProfiles[family]);
  const bodyRef = useRef<THREE.Group>(null);
  const physMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const glyphMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const hoveredRef = useRef(false);
  const pressedRef = useRef(false);
  const pressImpulseRef = useRef(0);
  const springPosRef = useRef(0);
  const springVelRef = useRef(0);
  const reducedMotionRef = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const { bodyGeo, basePos, rimGeo, waterBasinGeo, jellyEdgesGeo, glyphGeo, smokeMat } = useMemo(() => {
    const sv = profile.shapeVariant;
    let g: THREE.BufferGeometry;
    if (family === 'water') g = createWaterSurfaceGeometry(isHero, sv);
    else if (family === 'smoke') g = createSmokeVortexGeometry(isHero, sv);
    else if (family === 'cloud') g = createCloudClusterGeometry(isHero, sv);
    else if (family === 'ink') g = createInkTeardropGeometry(isHero, sv);
    else if (family === 'jelly') g = createJellyBlockGeometry(isHero, sv);
    else g = createPrismLensGeometry(isHero, sv);

    const bp = new Float32Array(g.attributes.position.array.length);
    bp.set(g.attributes.position.array);
    return {
      bodyGeo: g,
      basePos: bp,
      rimGeo: createOrganicRimGeometry(family, sv, isHero),
      waterBasinGeo: family === 'water' ? createWaterBasinRimGeometry(isHero, sv) : null,
      jellyEdgesGeo: family === 'jelly' ? new THREE.EdgesGeometry(g, 24) : null,
      glyphGeo: createGlyphGeometry(glyph),
      smokeMat: family === 'smoke' ? createSmokeButtonShaderMaterial() : null,
    };
  }, [family, profile.shapeVariant, isHero, glyph]);

  useEffect(() => {
    const onDeckKey = (e: Event) => {
      const g = (e as CustomEvent<{ glyph?: string }>).detail?.glyph;
      if (g && (g === glyph || (g === 'playPause' && (glyph === 'play' || glyph === 'pause')))) {
        pressImpulseRef.current = 1;
        springVelRef.current = -5.5;
      }
    };
    window.addEventListener('deck:key-press', onDeckKey);
    return () => window.removeEventListener('deck:key-press', onDeckKey);
  }, [glyph]);

  useEffect(() => () => {
    bodyGeo.dispose();
    rimGeo.dispose();
    waterBasinGeo?.dispose();
    jellyEdgesGeo?.dispose();
    glyphGeo.dispose();
    smokeMat?.dispose();
  }, [bodyGeo, rimGeo, waterBasinGeo, jellyEdgesGeo, glyphGeo, smokeMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-16 * dt);
    const t = state.clock.elapsedTime;
    const { colors, glow, controls3D } = useThemeStore.getState().theme;
    const intensity = controls3D.organicIntensity;
    const reduced = reducedMotionRef.current;

    pressImpulseRef.current = pressImpulseRef.current > 0.001 ? pressImpulseRef.current * Math.exp(-7 * dt) : 0;
    const targetRest = pressedRef.current ? -0.14 : hoveredRef.current ? 0.04 : 0;
    const stiff = 165 * profile.stiffness;
    const damp = 10 * profile.damping;
    springVelRef.current = (springVelRef.current + (targetRest - springPosRef.current) * stiff * dt) * Math.exp(-damp * dt);
    springPosRef.current += springVelRef.current * dt;

    if (bodyRef.current) {
      bodyRef.current.position.z = springPosRef.current;
      if (family === 'jelly' || family === 'cloud' || family === 'ink') {
        const squish = Math.max(-0.24, Math.min(0.18, -springPosRef.current * (family === 'jelly' ? 1.8 : 1.2)));
        bodyRef.current.scale.set(1 + squish * 0.7, 1 + squish * 0.7, Math.max(0.62, 1 - squish * 1.1));
      } else {
        bodyRef.current.scale.set(1, 1, 1);
      }
    }

    if (!reduced && (family === 'water' || family === 'ink')) {
      const pos = bodyGeo.attributes.position;
      const amp = (family === 'water' ? 0.024 : 0.026) * intensity;
      const ripple = pressImpulseRef.current * (family === 'water' ? 0.065 : 0.045);
      for (let i = 0; i < pos.count; i++) {
        const bx = basePos[i * 3], by = basePos[i * 3 + 1], bz = basePos[i * 3 + 2];
        const wave = Math.sin(bx * 6.5 + t * 2.8) * Math.cos(by * 6.5 - t * 2.1) * amp + Math.sin(Math.hypot(bx, by) * 16 - t * 9) * ripple;
        pos.setXYZ(i, bx, by, bz + wave);
      }
      pos.needsUpdate = true;
      bodyGeo.computeVertexNormals();
    }

    tmpColorA.set(isActive ? colors.accent : glow.enabled ? glow.color : colors.accent);
    tmpColorB.set(colors.accentSecondary);
    if (smokeMat) {
      smokeMat.uniforms.uTime.value = reduced ? 0.5 : t;
      smokeMat.uniforms.uPress.value = pressImpulseRef.current;
      smokeMat.uniforms.uActive.value = isActive ? 1 : 0;
      smokeMat.uniforms.uIntensity.value = intensity;
      smokeMat.uniforms.uColor1.value.copy(tmpColorA);
      smokeMat.uniforms.uColor2.value.copy(tmpColorB);
    }
    if (physMatRef.current) {
      if (family === 'cloud') {
        tmpColorA.set('#e2e8f0').lerp(tmpColorB, profile.surfaceVariant === 'tinted' ? 0.35 : isActive ? 0.2 : 0.06);
      } else if (family === 'ink') {
        tmpColorA.set('#0b0f19').lerp(tmpColorB, profile.surfaceVariant === 'tinted' ? 0.45 : isActive ? 0.32 : 0.12);
      } else if (profile.surfaceVariant === 'pure') {
        tmpColorA.set('#e0f2fe').lerp(tmpColorA, 0.28);
      }
      physMatRef.current.color.lerp(tmpColorA, lerp);
    }
    if (coreMatRef.current) {
      coreMatRef.current.color.lerp(tmpColorA, lerp);
      coreMatRef.current.emissive.lerp(tmpColorA, lerp);
      coreMatRef.current.emissiveIntensity = isActive ? 0.95 : hoveredRef.current ? 0.65 : 0.3;
    }
    if (rimMatRef.current) {
      rimMatRef.current.color.lerp(profile.rimStyle === 'dualGlow' ? tmpColorB : tmpColorA, lerp);
      rimMatRef.current.opacity = isActive ? 0.72 : hoveredRef.current ? 0.48 : 0.22;
    }
    if (glyphMatRef.current) {
      tmpColorA.set(family === 'cloud' ? '#0f172a' : isActive ? colors.accent : '#f8fafc');
      glyphMatRef.current.color.lerp(tmpColorA, lerp);
      glyphMatRef.current.emissive.lerp(tmpColorA, lerp);
      glyphMatRef.current.emissiveIntensity =
        profile.glyphMode === 'glow' ? (isActive ? 1.1 : 0.65) : profile.glyphMode === 'etched' ? 0.08 : isActive ? 0.7 : 0.22;
    }
  });

  const hitboxR = isHero ? 0.6 : 0.48;
  const baseZ = family === 'cloud' ? 0.28 : family === 'liquidGlass' ? 0.25 : 0.27;
  const glyphZ =
    profile.glyphMode === 'core' ? 0.02 : profile.glyphMode === 'etched' ? baseZ - 0.03 : baseZ;

  return (
    <group position={position}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); hoveredRef.current = true; document.body.style.cursor = 'pointer'; }}
        onPointerOut={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); hoveredRef.current = false; pressedRef.current = false; document.body.style.cursor = 'auto'; }}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); pressedRef.current = true; }}
        onPointerUp={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (pressedRef.current) {
            pressedRef.current = false;
            const { tactileSound, tactileVolume } = useThemeStore.getState().theme.controls3D;
            if (tactileSound) {
              const snd = profile.soundAuto ? family : profile.soundProfile;
              playButtonSound(snd, tactileVolume, {
                shapeVariant: profile.shapeVariant,
                surfaceVariant: profile.surfaceVariant,
              });
            }
            pressImpulseRef.current = 1;
            springVelRef.current = -5.5;
            onPress();
          }
        }}
      >
        <cylinderGeometry args={[hitboxR, hitboxR, 0.5, 20]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <group ref={bodyRef}>
        <OrganicButtonBody
          family={family}
          surfaceVariant={profile.surfaceVariant}
          rimStyle={profile.rimStyle}
          isHero={isHero}
          bodyGeo={bodyGeo}
          rimGeo={rimGeo}
          waterBasinGeo={waterBasinGeo}
          jellyEdgesGeo={jellyEdgesGeo}
          smokeMat={smokeMat}
          physMatRef={physMatRef}
          coreMatRef={coreMatRef}
          rimMatRef={rimMatRef}
        />
        <mesh geometry={glyphGeo} position={[0, 0, glyphZ]} scale={isHero ? 1.15 : 0.95}>
          <meshStandardMaterial ref={glyphMatRef} roughness={0.3} metalness={0.1} />
        </mesh>
      </group>
    </group>
  );
}

