import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { playMechanicalClick } from '../../lib/tactileSound';
import { useThemeStore } from '../../store/themeStore';
import {
  createCapGeometry,
  createGlyphGeometry,
  createRimGeometry,
  createSocketGeometry,
  getCapTopZ,
  type GlyphType,
} from './buttonGeometries';
import { getBrushedTexture, getPbtGrainTexture } from './proceduralTextures';
import type { ButtonMaterial, ButtonShape, GlyphStyle, RimStyle } from '../../types/theme';

interface PhysicalButton3DProps {
  position: [number, number, number];
  glyph: GlyphType;
  isHero?: boolean;
  isActive?: boolean;
  shape: ButtonShape;
  materialPreset: ButtonMaterial;
  glyphStyle: GlyphStyle;
  rimStyle: RimStyle;
  onPress: () => void;
}

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();
const tmpColorC = new THREE.Color();
const tmpGold = new THREE.Color('#d4af37');
const tmpDarkEtch = new THREE.Color('#090b10');
const tmpLiftCap = new THREE.Color('#333c4f');
const tmpLiftSocket = new THREE.Color('#1a202e');

function getMaterialConfig(materialPreset: ButtonMaterial) {
  switch (materialPreset) {
    case 'ceramic':
      return {
        metalness: 0.04,
        roughness: 0.34,
        clearcoat: 0.28,
        clearcoatRoughness: 0.3,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'brushed':
      return {
        metalness: 0.72,
        roughness: 0.42,
        clearcoat: 0.04,
        clearcoatRoughness: 0.4,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'gold':
      return {
        metalness: 0.86,
        roughness: 0.34,
        clearcoat: 0.1,
        clearcoatRoughness: 0.32,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'metal':
      return {
        metalness: 0.78,
        roughness: 0.34,
        clearcoat: 0.08,
        clearcoatRoughness: 0.35,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'chrome':
      return {
        metalness: 0.96,
        roughness: 0.14,
        clearcoat: 0.5,
        clearcoatRoughness: 0.14,
        iridescence: 0.1,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'carbon':
      return {
        metalness: 0.32,
        roughness: 0.64,
        clearcoat: 0,
        clearcoatRoughness: 0.5,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'holographic':
      return {
        metalness: 0.52,
        roughness: 0.24,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
        iridescence: 1,
        iridescenceIOR: 1.45,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'glass':
      return {
        metalness: 0.05,
        roughness: 0.22,
        clearcoat: 0.35,
        clearcoatRoughness: 0.24,
        iridescence: 0.12,
        transmission: 0.32,
        opacity: 0.88,
        transparent: true,
      };
    case 'neon':
      return {
        metalness: 0.14,
        roughness: 0.42,
        clearcoat: 0.12,
        clearcoatRoughness: 0.35,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
    case 'matte':
    default:
      return {
        metalness: 0.05,
        roughness: 0.84,
        clearcoat: 0,
        clearcoatRoughness: 0.75,
        iridescence: 0,
        transmission: 0,
        opacity: 1,
        transparent: false,
      };
  }
}

export function PhysicalButton3D({
  position,
  glyph,
  isHero = false,
  isActive = false,
  shape,
  materialPreset,
  glyphStyle,
  rimStyle,
  onPress,
}: PhysicalButton3DProps) {
  const capGroupRef = useRef<THREE.Group>(null);
  const capMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const socketMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glyphMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const togglePivotRef = useRef<THREE.Group>(null);
  const accentDetailMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const hoverCountRef = useRef(0);
  const hoveredRef = useRef(false);
  const pressedRef = useRef(false);
  const clickImpulseRef = useRef(0);
  const currentZRef = useRef(0);
  const currentTiltRef = useRef(0);
  const currentToggleAngleRef = useRef(0);
  const currentEmissiveRef = useRef(0.35);

  const capGeo = useMemo(() => createCapGeometry(shape, isHero), [shape, isHero]);
  const socketGeo = useMemo(() => createSocketGeometry(shape, isHero), [shape, isHero]);
  const rimGeo = useMemo(() => createRimGeometry(shape, isHero), [shape, isHero]);
  const glyphGeo = useMemo(() => createGlyphGeometry(glyph), [glyph]);

  useEffect(() => {
    const onDeckKey = (e: Event) => {
      const detail = (e as CustomEvent<{ glyph?: string }>).detail;
      if (!detail?.glyph) return;
      const matches =
        detail.glyph === glyph ||
        (detail.glyph === 'playPause' && (glyph === 'play' || glyph === 'pause'));
      if (matches) {
        clickImpulseRef.current = 1;
      }
    };
    window.addEventListener('deck:key-press', onDeckKey);
    return () => window.removeEventListener('deck:key-press', onDeckKey);
  }, [glyph]);

  useEffect(() => {
    return () => {
      capGeo.dispose();
      socketGeo.dispose();
      rimGeo.dispose();
      glyphGeo.dispose();
    };
  }, [capGeo, socketGeo, rimGeo, glyphGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-22 * dt);
    const theme = useThemeStore.getState().theme;
    const { colors, glow, controls3D } = theme;
    const t = state.clock.elapsedTime;

    if (clickImpulseRef.current > 0.001) {
      clickImpulseRef.current *= Math.exp(-14 * dt);
    } else {
      clickImpulseRef.current = 0;
    }

    // Physical Z-axis mechanical travel + shape-specific kinematics
    const isCrystal = shape === 'crystalPill';
    const isRocker = shape === 'rocker';
    const isSynth = shape === 'synthPad';
    const isToggle = shape === 'toggleMetal';

    const hoverLift = hoveredRef.current ? (isCrystal ? 0.08 : 0.04) : 0;
    const pressOffset =
      pressedRef.current || clickImpulseRef.current > 0.25
        ? -controls3D.pressDepth * (isRocker ? 0.45 : isToggle ? 0.2 : 1)
        : isActive && !isHero && !isRocker && !isToggle
          ? -controls3D.pressDepth * 0.28
          : 0;
    const targetZ = hoverLift + pressOffset;
    currentZRef.current += (targetZ - currentZRef.current) * lerpFactor;

    const targetTilt = isRocker
      ? pressedRef.current || clickImpulseRef.current > 0.25
        ? 0.24
        : isActive
          ? -0.16
          : 0.1
      : 0;
    currentTiltRef.current += (targetTilt - currentTiltRef.current) * lerpFactor;

    const targetToggleAngle = isToggle
      ? pressedRef.current || clickImpulseRef.current > 0.25
        ? 0.48
        : isActive
          ? -0.38
          : 0.32
      : 0;
    currentToggleAngleRef.current += (targetToggleAngle - currentToggleAngleRef.current) * lerpFactor;

    if (capGroupRef.current) {
      capGroupRef.current.position.z = currentZRef.current;
      capGroupRef.current.rotation.x = currentTiltRef.current;
      const squish = isSynth && (pressedRef.current || clickImpulseRef.current > 0.25) ? 1.035 : 1;
      const targetScale = (hoveredRef.current ? 1.018 : 1) * squish;
      capGroupRef.current.scale.x += (targetScale - capGroupRef.current.scale.x) * lerpFactor;
      capGroupRef.current.scale.y += (targetScale - capGroupRef.current.scale.y) * lerpFactor;
    }

    if (togglePivotRef.current) {
      togglePivotRef.current.rotation.x = currentToggleAngleRef.current;
    }

    // Controlled emissive curve (keeps legends crisp without washing out keycaps)
    const baseEmissive = glow.enabled ? Math.min(glow.emissive3D, 1.35) : 0.22;
    const targetEmissive =
      (isActive ? 0.95 : hoveredRef.current ? 0.72 : 0.42) * baseEmissive +
      clickImpulseRef.current * 0.45;
    currentEmissiveRef.current += (targetEmissive - currentEmissiveRef.current) * lerpFactor;

    if (capMatRef.current) {
      tmpColorA.set(colors.buttonBase);
      if (materialPreset === 'gold') {
        tmpColorA.lerp(tmpGold, 0.72);
      } else {
        // Gentle architectural lift so very dark themes still show crisp 3D keycap walls & bevels
        tmpColorA.lerp(tmpLiftCap, 0.22);
        if (isActive && materialPreset === 'neon') {
          tmpColorB.set(colors.accent);
          tmpColorA.lerp(tmpColorB, 0.24);
        }
      }
      capMatRef.current.color.lerp(tmpColorA, lerpFactor);

      tmpColorB.set(glow.color);
      capMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
      const bodyGlow =
        materialPreset === 'neon'
          ? currentEmissiveRef.current * (isActive ? 0.22 : 0.1)
          : 0;
      capMatRef.current.emissiveIntensity = bodyGlow;
    }

    if (socketMatRef.current) {
      tmpColorC.set(colors.buttonHousing);
      tmpColorC.lerp(tmpLiftSocket, 0.2);
      socketMatRef.current.color.lerp(tmpColorC, lerpFactor);
    }

    if (glyphMatRef.current) {
      if (glyphStyle === 'etched') {
        tmpColorB.set(tmpDarkEtch);
        if (isActive) {
          tmpColorC.set(colors.accent);
          tmpColorB.lerp(tmpColorC, 0.28);
        }
        glyphMatRef.current.color.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissiveIntensity = isActive ? 0.18 : 0.02;
      } else if (glyphStyle === 'dualTone') {
        const wave = 0.5 + 0.5 * Math.sin(t * 1.4 + position[0] * 0.6);
        tmpColorB.set(colors.accent);
        tmpColorC.set(colors.accentSecondary);
        tmpColorB.lerp(tmpColorC, wave);
        glyphMatRef.current.color.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissiveIntensity = currentEmissiveRef.current * 0.75;
      } else if (glyphStyle === 'neon') {
        tmpColorB.set(isActive ? colors.accent : colors.buttonGlyph);
        glyphMatRef.current.color.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissiveIntensity = currentEmissiveRef.current * 1.15;
      } else {
        // 'crisp' (default): ultra-legible razor-sharp legend with zero bloom washout
        if (materialPreset === 'gold') {
          tmpColorB.set('#0b0c10');
        } else {
          tmpColorB.set(isActive ? colors.accent : colors.buttonGlyph);
        }
        glyphMatRef.current.color.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
        glyphMatRef.current.emissiveIntensity =
          materialPreset === 'gold'
            ? 0.04
            : Math.min(0.65, currentEmissiveRef.current * 0.55);
      }
    }

    if (accentDetailMatRef.current) {
      tmpColorB.set(isActive ? colors.accent : glow.enabled ? glow.color : colors.accentSecondary);
      accentDetailMatRef.current.color.lerp(tmpColorB, lerpFactor);
      accentDetailMatRef.current.emissive.lerp(tmpColorB, lerpFactor);
      accentDetailMatRef.current.emissiveIntensity =
        (isActive ? 1.05 : hoveredRef.current ? 0.72 : 0.34) *
        (glow.enabled ? Math.min(glow.emissive3D, 1.3) : 0.5);
    }

    if (rimMatRef.current) {
      if (rimStyle === 'none') {
        rimMatRef.current.opacity = 0;
      } else if (rimStyle === 'dualGlow') {
        const wave = 0.5 + 0.5 * Math.sin(t * 1.6 + position[0]);
        tmpColorB.set(colors.accent);
        tmpColorC.set(colors.accentSecondary);
        tmpColorB.lerp(tmpColorC, wave);
        rimMatRef.current.color.lerp(tmpColorB, lerpFactor);
        rimMatRef.current.opacity = isActive ? 0.92 : hoveredRef.current ? 0.65 : 0.28;
      } else if (rimStyle === 'underlight') {
        tmpColorB.set(glow.enabled ? glow.color : colors.accent);
        rimMatRef.current.color.lerp(tmpColorB, lerpFactor);
        rimMatRef.current.opacity = isActive ? 0.85 : hoveredRef.current ? 0.55 : 0.22;
      } else {
        // 'thin': razor-sharp subtle accent perimeter on active/hovered keys
        tmpColorB.set(colors.accent);
        rimMatRef.current.color.lerp(tmpColorB, lerpFactor);
        rimMatRef.current.opacity = isActive ? 0.82 : hoveredRef.current ? 0.48 : 0.14;
      }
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

  const matProps = getMaterialConfig(shape === 'crystalPill' ? 'glass' : materialPreset);
  const bumpTex = useMemo(() => {
    if (materialPreset === 'brushed' || materialPreset === 'metal') return getBrushedTexture();
    if (materialPreset === 'matte') return getPbtGrainTexture();
    return null;
  }, [materialPreset]);
  const bumpScale = materialPreset === 'brushed' || materialPreset === 'metal' ? 0.008 : 0.004;
  const topZ = getCapTopZ(shape) + (glyphStyle === 'etched' ? -0.012 : 0.002);

  return (
    <group position={position}>
      {/* Fixed machined 3D socket / chassis bezel */}
      <mesh geometry={socketGeo}>
        <meshStandardMaterial ref={socketMatRef} roughness={0.82} metalness={0.22} />
      </mesh>

      {/* Recessed socket floor plate */}
      <mesh position={[0, 0, -0.21]}>
        <circleGeometry args={[isHero ? 0.52 : 0.42, 32]} />
        <meshStandardMaterial color="#04060a" roughness={0.96} metalness={0.1} />
      </mesh>

      {/* Precision shape-matched LED contour rim */}
      {rimStyle !== 'none' && (
        <mesh
          geometry={rimGeo}
          position={[0, 0, rimStyle === 'underlight' ? -0.01 : 0.008]}
          scale={rimStyle === 'underlight' ? 1.04 : 1}
        >
          <meshBasicMaterial ref={rimMatRef} transparent opacity={0.25} />
        </mesh>
      )}

      {/* Moving 3D physical button cap + crisp precision 3D glyph */}
      <group
        ref={capGroupRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <mesh geometry={capGeo}>
          <meshPhysicalMaterial
            ref={capMatRef}
            {...matProps}
            bumpMap={bumpTex}
            bumpScale={bumpTex ? bumpScale : 0}
          />
        </mesh>

        {/* Crystal Pill: glowing inner neon core suspended inside glass capsule */}
        {shape === 'crystalPill' && (
          <mesh position={[0, 0, 0.13]} scale={[isHero ? 0.72 : 0.58, 0.24, 0.12]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial ref={accentDetailMatRef} roughness={0.2} metalness={0.1} />
          </mesh>
        )}

        {/* Rocker Switch: integrated studio status LED bar on upper bevel */}
        {shape === 'rocker' && (
          <mesh position={[0, 0.28, topZ - 0.01]}>
            <boxGeometry args={[0.36, 0.055, 0.03]} />
            <meshStandardMaterial ref={accentDetailMatRef} roughness={0.25} metalness={0.1} />
          </mesh>
        )}

        {/* OP-1 Dot: precision concentric tactile ring */}
        {shape === 'op1Dot' && (
          <mesh position={[0, 0, topZ + 0.01]}>
            <ringGeometry args={[isHero ? 0.38 : 0.31, isHero ? 0.41 : 0.335, 48]} />
            <meshStandardMaterial ref={accentDetailMatRef} roughness={0.35} metalness={0.2} />
          </mesh>
        )}

        {/* Metal Toggle Switch: machined hex collar + physical rotating lever arm */}
        {shape === 'toggleMetal' && (
          <group position={[0, 0.12, topZ]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.13, 0.15, 0.09, 20]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.25} />
            </mesh>
            <group ref={togglePivotRef} position={[0, 0, 0.03]}>
              <mesh position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.048, 0.036, 0.34, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
              </mesh>
              <mesh position={[0, 0, 0.35]}>
                <sphereGeometry args={[0.072, 16, 16]} />
                <meshStandardMaterial ref={accentDetailMatRef} metalness={0.5} roughness={0.22} />
              </mesh>
            </group>
          </group>
        )}

        {/* Precision laser-cut 3D glyph seated cleanly on top face */}
        <mesh
          geometry={glyphGeo}
          position={[0, shape === 'toggleMetal' ? -0.2 : 0, topZ]}
          scale={shape === 'toggleMetal' ? 0.62 : isHero ? 1.18 : 0.96}
        >
          <meshStandardMaterial
            ref={glyphMatRef}
            roughness={glyphStyle === 'etched' ? 0.78 : 0.35}
            metalness={glyphStyle === 'etched' ? 0.1 : 0.08}
          />
        </mesh>
      </group>
    </group>
  );
}
