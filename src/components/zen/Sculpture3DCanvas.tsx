import { useRenderDpr } from '../../hooks/useRenderDpr';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { computeSafeCameraDistance } from './cameraFit';

function SculptureMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const coreMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const wireMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const dragRef = useRef({ active: false, vx: 0, vy: 0, lastX: 0, lastY: 0 });
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const { camera, size } = useThree();
  const { geo, basePos } = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1.18, 3);
    const bp = new Float32Array(g.attributes.position.array.length);
    bp.set(g.attributes.position.array);
    return { geo: g, basePos: bp };
  }, []);

  useEffect(() => {
    const aspect = size.height > 0 ? size.width / size.height : 1;
    camera.position.z = computeSafeCameraDistance(1.28, 38, aspect, 1.42, 1.18);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-8 * dt);
    const t = state.clock.elapsedTime;
    const pb = usePlayerStore.getState().playback;
    const { glow, colors } = useThemeStore.getState().theme;
    const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

    // Organic vertex displacement driven by live rhythm bass & mid energy
    const pos = geo.attributes.position;
    const amp = pb.isPlaying ? 0.14 + frame.bass * 0.24 : 0.035;
    for (let i = 0; i < pos.count; i++) {
      const bx = basePos[i * 3];
      const by = basePos[i * 3 + 1];
      const bz = basePos[i * 3 + 2];
      const n =
        Math.sin(bx * 2.6 + t * 2.4) *
        Math.cos(by * 2.6 - t * 1.9) *
        Math.sin(bz * 2.6 + t * 1.5);
      const scale = 1 + n * amp + frame.mid * 0.06;
      pos.setXYZ(i, bx * scale, by * scale, bz * scale);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    if (groupRef.current) {
      groupRef.current.rotation.y += dt * (pb.isPlaying ? 0.45 : 0.16) + dragRef.current.vx;
      groupRef.current.rotation.x += dt * 0.12 + dragRef.current.vy;
      dragRef.current.vx *= 0.92;
      dragRef.current.vy *= 0.92;
    }

    const accentHex = glow.enabled ? glow.color : colors.accent;
    tmpColor.set(accentHex);

    if (coreMatRef.current) {
      coreMatRef.current.color.lerp(tmpColor, lerp);
      coreMatRef.current.emissive.lerp(tmpColor, lerp);
      coreMatRef.current.emissiveIntensity = glow.enabled
        ? 0.28 + frame.bass * 0.65 * glow.intensity
        : 0.12;
    }

    if (wireMatRef.current) {
      wireMatRef.current.color.lerp(tmpColor, lerp);
      wireMatRef.current.opacity = 0.35 + frame.energy * 0.45;
    }

    if (lightRef.current) {
      lightRef.current.color.lerp(tmpColor, lerp);
      lightRef.current.intensity = 2.4 + frame.bass * 2.8;
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        const onMove = (ev: PointerEvent) => {
          if (!dragRef.current.active) return;
          dragRef.current.vx = (ev.clientX - dragRef.current.lastX) * 0.008;
          dragRef.current.vy = (ev.clientY - dragRef.current.lastY) * 0.008;
          dragRef.current.lastX = ev.clientX;
          dragRef.current.lastY = ev.clientY;
        };
        const onUp = () => {
          dragRef.current.active = false;
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      }}
    >
      <pointLight ref={lightRef} position={[2, 2.5, 3]} distance={12} intensity={3} />
      <mesh geometry={geo}>
        <meshPhysicalMaterial
          ref={coreMatRef}
          roughness={0.14}
          metalness={0.25}
          clearcoat={1}
          transparent
          opacity={0.72}
        />
      </mesh>
      <mesh geometry={geo} scale={1.08}>
        <meshBasicMaterial ref={wireMatRef} wireframe transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

export function Sculpture3DCanvas({
  width,
  height = 240,
}: {
  width?: number;
  height?: number;
}) {
  const dpr = useRenderDpr('canvas');
  return (
    <div
      data-testid="sculpture-3d-canvas"
      title="3D Ses Heykeli · Sürükleyerek döndürebilirsin"
      style={{
        height: `${height}px`,
        width: width ? `${width}px` : '100%',
      }}
      className="max-w-full cursor-grab select-none active:cursor-grabbing"
    >
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 4.1], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 5, 4]} intensity={1.4} />
        <SculptureMesh />
      </Canvas>
    </div>
  );
}
