import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { playMechanicalClick } from '../../lib/tactileSound';
import { useThemeStore } from '../../store/themeStore';
import {
  createCapGeometry,
  createGlyphGeometry,
  createSocketGeometry,
  type GlyphType,
} from './buttonGeometries';
import type { ButtonMaterial, ButtonShape } from '../../types/theme';

interface PhysicalButton3DProps {
  position: [number, number, number];
  glyph: GlyphType;
  isHero?: boolean;
  isActive?: boolean;
  shape: ButtonShape;
  materialPreset: ButtonMaterial;
  onPress: () => void;
}

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();
const tmpColorC = new THREE.Color();

export function PhysicalButton3D({
  position,
  glyph,
  isHero = false,
  isActive = false,
  shape,
  materialPreset,
  onPress,
}: PhysicalButton3DProps) {
  const capGroupRef = useRef<THREE.Group>(null);
  const capMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const socketMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glyphMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const hoverCountRef = useRef(0);
  const hoveredRef = useRef(false);
  const pressedRef = useRef(false);
  const clickImpulseRef = useRef(0);
  const currentZRef = useRef(0);
  const currentEmissiveRef = useRef(0.3);

  const capGeo = useMemo(() => createCapGeometry(shape, isHero), [shape, isHero]);
  const socketGeo = useMemo(() => createSocketGeometry(shape, isHero), [shape, isHero]);
  const glyphGeo = useMemo(() => createGlyphGeometry(glyph), [glyph]);

  useEffect(() => {
    return () => {
      capGeo.dispose();
      socketGeo.dispose();
      glyphGeo.dispose();
    };
  }, [capGeo, socketGeo, glyphGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-22 * dt);
    const theme = useThemeStore.getState().theme;
    const { colors, glow, controls3D } = theme;

    // Decay transient click impulse smoothly
    if (clickImpulseRef.current > 0.001) {
      clickImpulseRef.current *= Math.exp(-14 * dt);
    } else {
      clickImpulseRef.current = 0;
    }

    // Physical Z-axis mechanical travel into the recessed socket
    const hoverLift = hoveredRef.current ? 0.045 : 0;
    const pressOffset =
      pressedRef.current || clickImpulseRef.current > 0.25
        ? -controls3D.pressDepth
        : isActive && !isHero
          ? -controls3D.pressDepth * 0.35
          : 0;
    const targetZ = hoverLift + pressOffset;
    currentZRef.current += (targetZ - currentZRef.current) * lerpFactor;

    if (capGroupRef.current) {
      capGroupRef.current.position.z = currentZRef.current;
      // Subtle mechanical rock only while hovered/pressed, keeping real 3D perspective primary
      const targetScale = hoveredRef.current ? 1.02 : 1;
      capGroupRef.current.scale.x += (targetScale - capGroupRef.current.scale.x) * lerpFactor;
      capGroupRef.current.scale.y += (targetScale - capGroupRef.current.scale.y) * lerpFactor;
    }

    // Sync material colors & emissive directly without React re-renders
    const baseEmissive = glow.enabled ? glow.emissive3D : 0.15;
    const targetEmissive =
      (isActive ? 1.35 : hoveredRef.current ? 0.95 : 0.45) * baseEmissive +
      clickImpulseRef.current * 0.9;
    currentEmissiveRef.current += (targetEmissive - currentEmissiveRef.current) * lerpFactor;

    if (capMatRef.current) {
      tmpColorA.set(colors.buttonBase);
      capMatRef.current.color.lerp(tmpColorA, lerpFactor);
      tmpColorB.set(glow.color);
      capMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
      const bodyGlow =
        materialPreset === 'neon'
          ? currentEmissiveRef.current * 0.45
          : isActive
            ? currentEmissiveRef.current * 0.14
            : 0.02;
      capMatRef.current.emissiveIntensity = bodyGlow;
    }

    if (socketMatRef.current) {
      tmpColorC.set(colors.buttonHousing);
      socketMatRef.current.color.lerp(tmpColorC, lerpFactor);
    }

    if (glyphMatRef.current) {
      tmpColorB.set(isActive ? colors.accent : colors.buttonGlyph);
      glyphMatRef.current.color.lerp(tmpColorB, lerpFactor);
      glyphMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
      glyphMatRef.current.emissiveIntensity = currentEmissiveRef.current;
    }

    if (ringMatRef.current) {
      tmpColorB.set(glow.color);
      ringMatRef.current.color.lerp(tmpColorB, lerpFactor);
      ringMatRef.current.opacity = glow.enabled
        ? Math.min(0.85, (isActive ? 0.55 : hoveredRef.current ? 0.35 : 0.12) * glow.intensity)
        : 0;
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoverCountRef.current += 1;
    hoveredRef.current = true;
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoverCountRef.current = Math.max(0, hoverCountRef.current - 1);
    if (hoverCountRef.current === 0) {
      hoveredRef.current = false;
      document.body.style.cursor = 'auto';
    }
  };

  const triggerPress = () => {
    const { tactileSound, tactileVolume } = useThemeStore.getState().theme.controls3D;
    if (tactileSound) playMechanicalClick(tactileVolume);
    onPress();
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    pressedRef.current = true;
    const onWindowUp = () => {
      if (pressedRef.current) {
        pressedRef.current = false;
        if (hoveredRef.current) {
          clickImpulseRef.current = 1;
          triggerPress();
        }
      }
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
    };
    const onWindowCancel = () => {
      pressedRef.current = false;
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowCancel);
    };
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowCancel);
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (pressedRef.current) {
      pressedRef.current = false;
      clickImpulseRef.current = 1;
      triggerPress();
    }
  };

  const matProps =
    materialPreset === 'metal'
      ? { metalness: 0.85, roughness: 0.22, clearcoat: 0.4, iridescence: 0, transmission: 0, opacity: 1, transparent: false }
      : materialPreset === 'chrome'
        ? { metalness: 1, roughness: 0.06, clearcoat: 1, iridescence: 0.15, transmission: 0, opacity: 1, transparent: false }
        : materialPreset === 'carbon'
          ? { metalness: 0.45, roughness: 0.52, clearcoat: 0.25, iridescence: 0, transmission: 0, opacity: 1, transparent: false }
          : materialPreset === 'holographic'
            ? { metalness: 0.65, roughness: 0.14, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.45, transmission: 0, opacity: 1, transparent: false }
            : materialPreset === 'glass'
              ? { metalness: 0.1, roughness: 0.12, clearcoat: 1, iridescence: 0.2, transmission: 0.45, opacity: 0.88, transparent: true }
              : materialPreset === 'neon'
                ? { metalness: 0.25, roughness: 0.3, clearcoat: 0.6, iridescence: 0, transmission: 0, opacity: 1, transparent: false }
                : { metalness: 0.15, roughness: 0.62, clearcoat: 0.12, iridescence: 0, transmission: 0, opacity: 1, transparent: false };

  return (
    <group position={position}>
      {/* Fixed machined 3D socket / chassis bezel */}
      <mesh geometry={socketGeo} receiveShadow>
        <meshStandardMaterial ref={socketMatRef} roughness={0.75} metalness={0.35} />
      </mesh>

      {/* Recessed socket floor plate + visible glowing LED rim inside cavity */}
      <mesh position={[0, 0, -0.22]}>
        <circleGeometry args={[isHero ? 0.56 : 0.45, 24]} />
        <meshStandardMaterial color="#05070b" roughness={0.95} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.005]}>
        <ringGeometry args={[isHero ? 0.44 : 0.35, isHero ? 0.52 : 0.42, 32]} />
        <meshBasicMaterial ref={ringMatRef} transparent opacity={0.35} />
      </mesh>

      {/* Moving 3D physical button cap + extruded 3D glyph */}
      <group
        ref={capGroupRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <mesh geometry={capGeo} castShadow receiveShadow>
          <meshPhysicalMaterial ref={capMatRef} {...matProps} />
        </mesh>

        {/* Extruded 3D glyph seated flush on the top face of the cap */}
        <mesh geometry={glyphGeo} position={[0, 0, 0.355]} scale={isHero ? 1.15 : 0.92}>
          <meshStandardMaterial ref={glyphMatRef} roughness={0.25} metalness={0.2} />
        </mesh>
      </group>
    </group>
  );
}
