import { useRenderDpr } from '../../hooks/useRenderDpr';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import { mobius3d } from 'three/examples/jsm/geometries/ParametricFunctions.js';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { computeSafeCameraDistance } from './cameraFit';

function RibbonMesh({ resetSignal = 0 }: { resetSignal?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const ribbonMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const rimMatRef = useRef<THREE.LineBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const dragRef = useRef({ active: false, vx: 0, vy: 0, lastX: 0, lastY: 0 });
  const tmpColorA = useMemo(() => new THREE.Color(), []);
  const tmpColorB = useMemo(() => new THREE.Color(), []);
  const reducedMotionRef = useRef(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const { camera, size } = useThree();

  // Genuine parametric 3D Möbius strip surface (Three r176 ParametricGeometry + mobius3d)
  const { geo, edgesGeo, radius } = useMemo(() => {
    const g = new ParametricGeometry(mobius3d, 96, 20);
    g.scale(0.62, 0.62, 0.62);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const r = g.boundingSphere?.radius ?? 1.725;
    const e = new THREE.EdgesGeometry(g, 26);
    return { geo: g, edgesGeo: e, radius: r };
  }, []);

  useEffect(() => {
    const aspect = size.height > 0 ? size.width / size.height : 1;
    camera.position.z = computeSafeCameraDistance(radius, 36, aspect, 1.09, 1.18);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, radius]);

  useEffect(() => {
    return () => {
      geo.dispose();
      edgesGeo.dispose();
    };
  }, [geo, edgesGeo]);

  useEffect(() => {
    if (groupRef.current && resetSignal > 0) {
      groupRef.current.rotation.set(0.32, 0.2, 0);
      dragRef.current.vx = 0;
      dragRef.current.vy = 0;
    }
  }, [resetSignal]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-8 * dt);
    const t = state.clock.elapsedTime;
    const pb = usePlayerStore.getState().playback;
    const { glow, colors } = useThemeStore.getState().theme;
    const frame = sampleRhythmFrame(t, pb.isPlaying, pb.currentTrack?.id ?? null);

    if (groupRef.current) {
      if (!reducedMotionRef.current) {
        const autoSpeed = pb.isPlaying ? 0.32 + frame.mid * 0.18 : 0.04;
        groupRef.current.rotation.y += dt * autoSpeed + dragRef.current.vx;
        groupRef.current.rotation.x += dragRef.current.vy;
        if (!dragRef.current.active) {
          groupRef.current.rotation.x += (0.34 + Math.sin(t * 0.4) * 0.12 - groupRef.current.rotation.x) * dt * 1.5;
        }
        dragRef.current.vx *= 0.92;
        dragRef.current.vy *= 0.92;
      }
      const breath = 1 + (pb.isPlaying ? frame.bass * 0.09 : 0);
      groupRef.current.scale.setScalar(breath);
    }

    const wave = 0.5 + 0.5 * Math.sin(t * 0.85);
    tmpColorA.set(glow.enabled ? glow.color : colors.accent);
    tmpColorB.set(colors.accentSecondary);
    tmpColorA.lerp(tmpColorB, wave);

    if (ribbonMatRef.current) {
      ribbonMatRef.current.color.lerp(tmpColorA, lerp);
      ribbonMatRef.current.emissive.lerp(tmpColorA, lerp);
      ribbonMatRef.current.emissiveIntensity = glow.enabled
        ? (pb.isPlaying ? 0.28 + frame.bass * 0.42 : 0.12) * Math.min(glow.intensity, 1.1)
        : 0.1;
    }

    if (rimMatRef.current) {
      rimMatRef.current.color.lerp(tmpColorB, lerp);
      rimMatRef.current.opacity = pb.isPlaying ? 0.35 + frame.energy * 0.35 : 0.18;
    }

    if (lightRef.current) {
      lightRef.current.color.lerp(tmpColorA, lerp);
      lightRef.current.intensity = pb.isPlaying ? 1.8 + frame.bass * 1.4 : 1.1;
    }
  });

  return (
    <group
      ref={groupRef}
      rotation={[0.32, 0.2, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        const onMove = (ev: PointerEvent) => {
          if (!dragRef.current.active) return;
          dragRef.current.vx = (ev.clientX - dragRef.current.lastX) * 0.009;
          dragRef.current.vy = (ev.clientY - dragRef.current.lastY) * 0.009;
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
      <pointLight ref={lightRef} position={[2.2, 2.4, 3]} distance={12} intensity={2.0} />
      <mesh geometry={geo}>
        <meshPhysicalMaterial
          ref={ribbonMatRef}
          side={THREE.DoubleSide}
          roughness={0.2}
          metalness={0.55}
          clearcoat={0.75}
          clearcoatRoughness={0.16}
          iridescence={0.65}
        />
      </mesh>
      <lineSegments geometry={edgesGeo}>
        <lineBasicMaterial ref={rimMatRef} transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
}

export function KineticRibbonCanvas({
  width,
  height = 220,
  resetSignal = 0,
}: {
  width?: number;
  height?: number;
  resetSignal?: number;
}) {
  const dpr = useRenderDpr('canvas');
  return (
    <div
      data-testid="kinetic-ribbon-canvas"
      title="Möbius Şeridi · Sürükleyerek döndürebilirsin"
      style={{
        height: `${height}px`,
        width: width ? `${width}px` : '100%',
      }}
      className="max-w-full cursor-grab select-none active:cursor-grabbing"
    >
      <Canvas
        dpr={dpr}
        camera={{ position: [0, 0, 7.1], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 5, 4]} intensity={1.35} />
        <directionalLight position={[-4, -3, 3]} intensity={0.6} />
        <RibbonMesh resetSignal={resetSignal} />
      </Canvas>
    </div>
  );
}
