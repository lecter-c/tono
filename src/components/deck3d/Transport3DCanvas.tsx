import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { PhysicalButton3D } from './PhysicalButton3D';
import { VolumeDial3D } from './VolumeDial3D';

const deckPointer = { x: 0, y: 0 };

function DeckRig() {
  const rigRef = useRef<THREE.Group>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const accentLightRef = useRef<THREE.PointLight>(null);
  const chassisMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const ledBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useRef(new THREE.Color());
  const tmpHousing = useRef(new THREE.Color());

  const shape = useThemeStore((s) => s.theme.controls3D.shape);
  const material = useThemeStore((s) => s.theme.controls3D.material);
  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);
  const volumeMode = useThemeStore((s) => s.theme.controls3D.volumeControlMode);
  const showChassis = useThemeStore((s) => s.theme.controls3D.showChassis);
  const buttonSpacing = useThemeStore((s) => s.theme.controls3D.buttonSpacing);

  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-12 * dt);
    const { controls3D, glow, colors } = useThemeStore.getState().theme;
    const pb = usePlayerStore.getState().playback;
    const playingNow = pb.isPlaying;
    const t = state.clock.elapsedTime;

    if (rigRef.current) {
      const targetRad = -THREE.MathUtils.degToRad(controls3D.cameraAngle);
      rigRef.current.rotation.x += (targetRad - rigRef.current.rotation.x) * lerp;
      const targetS = controls3D.buttonScale;
      rigRef.current.scale.x += (targetS - rigRef.current.scale.x) * lerp;
      rigRef.current.scale.y += (targetS - rigRef.current.scale.y) * lerp;
      rigRef.current.scale.z += (targetS - rigRef.current.scale.z) * lerp;
    }

    if (keyLightRef.current) {
      let targetX = controls3D.lightX;
      let targetY = controls3D.lightY;

      if (controls3D.lightMode === 'mouse') {
        targetX = deckPointer.x * 7.5;
        targetY = 4.8 - deckPointer.y * 2.4;
      } else if (controls3D.lightMode === 'orbit') {
        const speed = playingNow ? 1.15 : 0.55;
        targetX = Math.sin(t * speed) * 6.5;
        targetY = 5.2 + Math.cos(t * speed * 0.7) * 1.4;
      }

      keyLightRef.current.position.x += (targetX - keyLightRef.current.position.x) * lerp;
      keyLightRef.current.position.y += (targetY - keyLightRef.current.position.y) * lerp;
      keyLightRef.current.intensity = 1.85 * controls3D.lightIntensity;
    }

    if (accentLightRef.current) {
      tmpColor.current.set(glow.color);
      accentLightRef.current.color.lerp(tmpColor.current, lerp);
      const pulse =
        controls3D.idlePulse && playingNow ? 1 + Math.sin(t * 3.2) * 0.25 : 1;
      accentLightRef.current.intensity = glow.enabled
        ? 2.4 * glow.intensity * controls3D.lightIntensity * pulse
        : 0.45;
      if (controls3D.lightMode === 'mouse') {
        accentLightRef.current.position.x +=
          (deckPointer.x * 3.2 - accentLightRef.current.position.x) * lerp;
      } else if (controls3D.lightMode === 'orbit') {
        accentLightRef.current.position.x +=
          (Math.sin(t * 0.9) * 3.0 - accentLightRef.current.position.x) * lerp;
      } else {
        accentLightRef.current.position.x +=
          (controls3D.lightX * 0.4 - accentLightRef.current.position.x) * lerp;
      }
    }

    if (chassisMatRef.current) {
      tmpHousing.current.set(colors.buttonHousing);
      chassisMatRef.current.color.lerp(tmpHousing.current, lerp);
    }

    if (ledBarMatRef.current) {
      const rhythm = sampleRhythmFrame(t, playingNow, pb.currentTrack?.id ?? null);
      const blend = 0.5 + 0.5 * Math.sin(t * 1.1);
      tmpColor.current.set(glow.enabled ? glow.color : colors.accent);
      tmpHousing.current.set(colors.accentSecondary);
      tmpColor.current.lerp(tmpHousing.current, blend * 0.65);
      ledBarMatRef.current.color.lerp(tmpColor.current, lerp);
      ledBarMatRef.current.emissive.lerp(tmpColor.current, lerp);
      ledBarMatRef.current.emissiveIntensity = glow.enabled
        ? (0.55 + rhythm.bass * 1.5) * glow.emissive3D
        : 0.2;
    }
  });

  const showSecondary3D = secondaryMode === '3d';
  const showVolume3D = volumeMode === '3d' || volumeMode === 'both';
  const sp = buttonSpacing;
  const chassisWidth = (showSecondary3D ? 8.8 : 6.2) * sp + (showVolume3D ? 1.1 : 0);

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight ref={keyLightRef} position={[0, 5.5, 6]} intensity={2.0} />
      <directionalLight position={[-4.5, -2, 3.5]} intensity={0.55} color="#cbd5e1" />
      <pointLight ref={accentLightRef} position={[0, 1.4, 2.4]} distance={10} intensity={2.2} />

      {/* Baked lightweight 128px studio softbox reflections for Chrome / Glass / Holographic / Metal */}
      <Environment resolution={128}>
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[0, 5, 4]}
          scale={[10, 2, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[-6, 1, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[4, 3, 1]}
          color="#e2e8f0"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[6, 1, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[4, 3, 1]}
          color="#e2e8f0"
        />
      </Environment>

      <group ref={rigRef} position={[0, -0.05, 0]}>
        {showChassis && (
          <group position={[showVolume3D ? 0.35 * sp : -0.35 * sp, 0, -0.36]}>
            <mesh receiveShadow>
              <boxGeometry args={[chassisWidth, 1.55, 0.22]} />
              <meshPhysicalMaterial
                ref={chassisMatRef}
                roughness={0.42}
                metalness={0.55}
                clearcoat={0.45}
              />
            </mesh>
            <mesh position={[0, -0.78, 0.02]}>
              <boxGeometry args={[chassisWidth - 0.3, 0.06, 0.09]} />
              <meshStandardMaterial ref={ledBarMatRef} roughness={0.2} metalness={0.1} />
            </mesh>
          </group>
        )}

        {showSecondary3D && (
          <PhysicalButton3D
            position={[-3.35 * sp, 0, 0]}
            glyph="shuffle"
            shape={shape}
            materialPreset={material}
            isActive={shuffle}
            onPress={() => void toggleShuffle()}
          />
        )}

        <PhysicalButton3D
          position={[-1.95 * sp, 0, 0]}
          glyph="prev"
          shape={shape}
          materialPreset={material}
          onPress={() => void prevTrack()}
        />

        <PhysicalButton3D
          position={[-0.4 * sp, 0, 0]}
          glyph={isPlaying ? 'pause' : 'play'}
          isHero
          isActive={isPlaying}
          shape={shape}
          materialPreset={material}
          onPress={() => void togglePlay()}
        />

        <PhysicalButton3D
          position={[1.15 * sp, 0, 0]}
          glyph="next"
          shape={shape}
          materialPreset={material}
          onPress={() => void nextTrack()}
        />

        {showSecondary3D && (
          <PhysicalButton3D
            position={[2.55 * sp, 0, 0]}
            glyph="repeat"
            shape={shape}
            materialPreset={material}
            isActive={repeatMode !== 'off'}
            onPress={() => void cycleRepeat()}
          />
        )}

        {showVolume3D && (
          <VolumeDial3D position={[(showSecondary3D ? 3.95 : 2.75) * sp, 0, 0]} />
        )}
      </group>
    </>
  );
}

export function Transport3DCanvas() {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      deckPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      deckPointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div
      className="relative h-[108px] w-full max-w-[660px] select-none"
      aria-label="3D Oynatma Kontrolleri"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.25, 5.1], fov: 32, near: 0.1, far: 30 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <DeckRig />
      </Canvas>
    </div>
  );
}
