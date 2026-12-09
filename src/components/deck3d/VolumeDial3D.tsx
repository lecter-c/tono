import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { getKnurlTexture } from './proceduralTextures';
import type { ButtonMaterial } from '../../types/theme';
import { createDragController, createRafThrottle, type DragController } from './dragController';

interface VolumeDial3DProps {
  position: [number, number, number];
  materialPreset?: ButtonMaterial;
}

const tmpColor = new THREE.Color();
const tmpGlow = new THREE.Color();
const tmpGold = new THREE.Color('#d4af37');
const tmpLiftKnob = new THREE.Color('#384154');
const tmpLiftCollar = new THREE.Color('#1d2433');

export function VolumeDial3D({ position, materialPreset = 'matte' }: VolumeDial3DProps) {
  const knobRef = useRef<THREE.Group>(null);
  const bodyMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const notchMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const baseMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const startYRef = useRef(0);
  const startVolRef = useRef(0.7);
  const hoveredRef = useRef(false);
  const angleRef = useRef(0);
  const dragRef = useRef<DragController | null>(null);

  useEffect(
    () => () => {
      dragRef.current?.cancel();
      dragRef.current = null;
      document.body.style.cursor = 'auto';
    },
    [],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-18 * dt);
    const { volume, muted } = usePlayerStore.getState().playback;
    const { colors, glow } = useThemeStore.getState().theme;

    const effective = muted ? 0 : volume;
    const targetAngle = (0.5 - effective) * Math.PI * 1.5;
    angleRef.current += (targetAngle - angleRef.current) * lerp;

    if (knobRef.current) {
      knobRef.current.rotation.z = angleRef.current;
      const targetZ = hoveredRef.current ? 0.03 : 0;
      knobRef.current.position.z += (targetZ - knobRef.current.position.z) * lerp;
    }

    if (bodyMatRef.current) {
      tmpColor.set(colors.buttonBase);
      if (materialPreset === 'gold') {
        tmpColor.lerp(tmpGold, 0.72);
      } else {
        tmpColor.lerp(tmpLiftKnob, 0.26);
      }
      bodyMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (baseMatRef.current) {
      tmpColor.set(colors.buttonHousing);
      tmpColor.lerp(tmpLiftCollar, 0.24);
      baseMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (notchMatRef.current) {
      tmpGlow.set(muted ? colors.muted : colors.accent);
      notchMatRef.current.color.lerp(tmpGlow, lerp);
      notchMatRef.current.emissive.lerp(tmpGlow, lerp);
      notchMatRef.current.emissiveIntensity = muted
        ? 0.05
        : Math.min(0.85, (glow.enabled ? glow.emissive3D : 0.35) * 0.75);
    }
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    dragRef.current?.cancel();
    draggingRef.current = true;
    dragMovedRef.current = false;
    startYRef.current = e.clientY;
    startVolRef.current = usePlayerStore.getState().playback.volume;

    let lastVolume: number | null = null;
    const throttle = createRafThrottle<number>((v) => {
      void usePlayerStore.getState().setVolume(v);
    });

    dragRef.current = createDragController(window, e.pointerId, {
      onMove: (ev) => {
        const dy = startYRef.current - ev.clientY;
        if (Math.abs(dy) > 3) dragMovedRef.current = true;
        lastVolume = Math.max(0, Math.min(1, startVolRef.current + dy / 140));
        throttle.push(lastVolume);
      },
      onUp: () => {
        if (!dragMovedRef.current) {
          void usePlayerStore.getState().toggleMute();
        } else if (lastVolume !== null) {
          throttle.cancel();
          void usePlayerStore.getState().setVolume(lastVolume);
        }
        draggingRef.current = false;
        dragRef.current = null;
      },
      onCancel: () => {
        throttle.cancel();
        draggingRef.current = false;
        dragRef.current = null;
      },
    });
  };

  const onWheel = (e: ThreeEvent<WheelEvent>) => {
    e.stopPropagation();
    const curr = usePlayerStore.getState().playback.volume;
    const step = (e.nativeEvent.shiftKey ? 0.001 : 0.01) * (e.deltaY < 0 ? 1 : -1);
    void usePlayerStore.getState().setVolume(curr + step);
  };

  const isGlossy =
    materialPreset === 'chrome' || materialPreset === 'ceramic' || materialPreset === 'glass';
  const isMetallic =
    materialPreset === 'metal' ||
    materialPreset === 'brushed' ||
    materialPreset === 'gold' ||
    materialPreset === 'chrome';

  const knurlTex = useMemo(() => getKnurlTexture(), []);
  const tickAngles = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < 11; i++) {
      const norm = i / 10;
      arr.push((0.5 - norm) * Math.PI * 1.5);
    }
    return arr;
  }, []);

  return (
    <group position={position}>
      {/* Recessed rotary dial collar */}
      <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.48, 0.52, 0.22, 48]} />
        <meshStandardMaterial ref={baseMatRef} roughness={0.82} metalness={0.22} />
      </mesh>

      {/* Fixed 11 precision calibration tick marks around the dial collar */}
      {tickAngles.map((a, idx) => {
        const r = 0.545;
        return (
          <mesh
            key={idx}
            position={[-Math.sin(a) * r, Math.cos(a) * r, -0.025]}
            rotation={[0, 0, a]}
          >
            <boxGeometry args={[0.022, idx === 0 || idx === 5 || idx === 10 ? 0.075 : 0.05, 0.015]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.45} metalness={0.5} />
          </mesh>
        );
      })}

      {/* Rotating 3D precision encoder knob with machined knurled rim */}
      <group
        ref={knobRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoveredRef.current = true;
          document.body.style.cursor = 'ns-resize';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          hoveredRef.current = false;
          document.body.style.cursor = 'auto';
        }}
        onPointerDown={onPointerDown}
        onWheel={onWheel}
      >
        <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.37, 0.41, 0.36, 48]} />
          <meshPhysicalMaterial
            ref={bodyMatRef}
            metalness={isMetallic ? 0.85 : 0.22}
            roughness={isGlossy ? 0.22 : 0.54}
            clearcoat={isGlossy ? 0.55 : 0.12}
            bumpMap={knurlTex}
            bumpScale={knurlTex ? 0.012 : 0}
          />
        </mesh>

        {/* Crisp LED position notch embedded on top */}
        <mesh position={[0, 0.21, 0.35]}>
          <boxGeometry args={[0.058, 0.18, 0.036]} />
          <meshStandardMaterial ref={notchMatRef} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}
