import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { getKnurlTexture } from './proceduralTextures';
import type { ButtonMaterial } from '../../types/theme';
import { createDragController, type DragController } from './dragController';

interface JogWheel3DProps {
  position: [number, number, number];
  materialPreset?: ButtonMaterial;
  onScrubPreview?: (ms: number | null) => void;
}

const tmpColor = new THREE.Color();
const tmpAccent = new THREE.Color();
const tmpHousing = new THREE.Color('#1d2433');
const DISC_TINT = new THREE.Color('#475569');

export function JogWheel3D({
  position,
  materialPreset = 'brushed',
  onScrubPreview,
}: JogWheel3DProps) {
  const wheelRef = useRef<THREE.Group>(null);
  const discMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const markerMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const collarMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startPosMsRef = useRef(0);
  const previewMsRef = useRef<number | null>(null);
  const spinAngleRef = useRef(0);
  const hoveredRef = useRef(false);
  const dragRef = useRef<DragController | null>(null);

  const knurlTex = useMemo(() => getKnurlTexture(), []);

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
    const lerp = 1 - Math.exp(-14 * dt);
    const { isPlaying, durationMs } = usePlayerStore.getState().playback;
    const { colors, glow } = useThemeStore.getState().theme;

    if (!draggingRef.current) {
      if (isPlaying) {
        spinAngleRef.current -= dt * 1.15;
      }
    } else if (previewMsRef.current !== null && durationMs > 0) {
      const deltaMs = previewMsRef.current - startPosMsRef.current;
      spinAngleRef.current -= (deltaMs / 1000) * 0.14;
    }

    if (wheelRef.current) {
      wheelRef.current.rotation.z += (spinAngleRef.current - wheelRef.current.rotation.z) * lerp;
      const targetZ = hoveredRef.current ? 0.03 : 0;
      wheelRef.current.position.z += (targetZ - wheelRef.current.position.z) * lerp;
    }

    if (discMatRef.current) {
      tmpColor.set(colors.buttonBase);
      tmpColor.lerp(DISC_TINT, materialPreset === 'gold' ? 0.15 : 0.35);
      discMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (collarMatRef.current) {
      tmpColor.set(colors.buttonHousing).lerp(tmpHousing, 0.25);
      collarMatRef.current.color.lerp(tmpColor, lerp);
    }

    if (markerMatRef.current) {
      tmpAccent.set(draggingRef.current ? colors.accentSecondary : colors.accent);
      markerMatRef.current.color.lerp(tmpAccent, lerp);
      markerMatRef.current.emissive.lerp(tmpAccent, lerp);
      markerMatRef.current.emissiveIntensity = draggingRef.current
        ? 1.1
        : isPlaying && glow.enabled
          ? 0.65
          : 0.25;
    }
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const pb = usePlayerStore.getState().playback;
    if (pb.durationMs <= 0) return;

    dragRef.current?.cancel();
    const dragTrackId = pb.currentTrack?.id ?? null;
    draggingRef.current = true;
    startXRef.current = e.clientX;
    const elapsed = pb.isPlaying ? Date.now() - pb.positionUpdatedAt : 0;
    startPosMsRef.current = Math.min(pb.durationMs, pb.positionMs + elapsed);
    previewMsRef.current = startPosMsRef.current;
    onScrubPreview?.(startPosMsRef.current);

    const finish = () => {
      draggingRef.current = false;
      previewMsRef.current = null;
      dragRef.current = null;
      onScrubPreview?.(null);
    };

    dragRef.current = createDragController(window, e.pointerId, {
      onMove: (ev) => {
        const dx = ev.clientX - startXRef.current;
        // 180px horizontal drag = +-45 seconds scrub preview (single seek on release)
        const next = Math.max(0, Math.min(pb.durationMs, startPosMsRef.current + (dx / 180) * 45_000));
        previewMsRef.current = next;
        onScrubPreview?.(next);
      },
      onUp: () => {
        const target = previewMsRef.current;
        const currentId = usePlayerStore.getState().playback.currentTrack?.id ?? null;
        if (target !== null && currentId === dragTrackId) {
          void usePlayerStore.getState().seekTo(target);
        }
        finish();
      },
      onCancel: finish,
    });
  };

  return (
    <group position={position}>
      {/* Fixed machined collar */}
      <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.51, 0.54, 0.2, 48]} />
        <meshStandardMaterial ref={collarMatRef} roughness={0.8} metalness={0.25} />
      </mesh>

      {/* Spinning TP-7 inspired tactile jog reel */}
      <group
        ref={wheelRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoveredRef.current = true;
          document.body.style.cursor = 'ew-resize';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          hoveredRef.current = false;
          document.body.style.cursor = 'auto';
        }}
        onPointerDown={onPointerDown}
      >
        <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 0.2, 48]} />
          <meshPhysicalMaterial
            ref={discMatRef}
            metalness={0.82}
            roughness={0.34}
            clearcoat={0.25}
            bumpMap={knurlTex}
            bumpScale={knurlTex ? 0.01 : 0}
          />
        </mesh>

        {/* Center finger dimple + rotating position marker */}
        <mesh position={[0, 0, 0.19]}>
          <ringGeometry args={[0.1, 0.13, 32]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.26, 0.19]}>
          <boxGeometry args={[0.048, 0.19, 0.025]} />
          <meshStandardMaterial ref={markerMatRef} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}
