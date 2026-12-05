import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

interface VolumeDial3DProps {
  position: [number, number, number];
}

const tmpColor = new THREE.Color();
const tmpGlow = new THREE.Color();

export function VolumeDial3D({ position }: VolumeDial3DProps) {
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

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-18 * dt);
    const { volume, muted } = usePlayerStore.getState().playback;
    const { colors, glow } = useThemeStore.getState().theme;

    const effective = muted ? 0 : volume;
    // Sweep 270 degrees from -135 deg to +135 deg
    const targetAngle = (0.5 - effective) * Math.PI * 1.5;
    angleRef.current += (targetAngle - angleRef.current) * lerp;

    if (knobRef.current) {
      knobRef.current.rotation.z = angleRef.current;
      const targetZ = hoveredRef.current ? 0.03 : 0;
      knobRef.current.position.z += (targetZ - knobRef.current.position.z) * lerp;
    }

    if (bodyMatRef.current) {
      tmpColor.set(colors.buttonBase);
      bodyMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (baseMatRef.current) {
      tmpColor.set(colors.buttonHousing);
      baseMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (notchMatRef.current) {
      tmpGlow.set(muted ? colors.muted : colors.accent);
      notchMatRef.current.color.lerp(tmpGlow, lerp);
      notchMatRef.current.emissive.lerp(tmpGlow, lerp);
      notchMatRef.current.emissiveIntensity = muted
        ? 0.05
        : (glow.enabled ? glow.emissive3D : 0.35) * 1.1;
    }
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    draggingRef.current = true;
    dragMovedRef.current = false;
    startYRef.current = e.clientY;
    startVolRef.current = usePlayerStore.getState().playback.volume;

    const handleMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      const dy = startYRef.current - ev.clientY;
      if (Math.abs(dy) > 3) dragMovedRef.current = true;
      const next = Math.max(0, Math.min(1, startVolRef.current + dy / 140));
      void usePlayerStore.getState().setVolume(next);
    };

    const handleUp = () => {
      if (!dragMovedRef.current) {
        void usePlayerStore.getState().toggleMute();
      }
      draggingRef.current = false;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const onWheel = (e: ThreeEvent<WheelEvent>) => {
    e.stopPropagation();
    const curr = usePlayerStore.getState().playback.volume;
    const step = e.deltaY < 0 ? 0.06 : -0.06;
    void usePlayerStore.getState().setVolume(curr + step);
  };

  return (
    <group position={position}>
      {/* Recessed rotary dial collar */}
      <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.48, 0.52, 0.22, 32]} />
        <meshStandardMaterial ref={baseMatRef} roughness={0.75} metalness={0.35} />
      </mesh>

      {/* Rotating 3D knurled encoder knob */}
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
        {/* Main cylindrical body */}
        <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.36, 0.4, 0.36, 24]} />
          <meshPhysicalMaterial
            ref={bodyMatRef}
            metalness={0.65}
            roughness={0.28}
            clearcoat={0.35}
          />
        </mesh>

        {/* Glowing LED position notch embedded on top */}
        <mesh position={[0, 0.2, 0.36]}>
          <boxGeometry args={[0.065, 0.18, 0.05]} />
          <meshStandardMaterial ref={notchMatRef} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}
