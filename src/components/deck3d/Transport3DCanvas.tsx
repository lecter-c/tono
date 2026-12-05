import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { createChassisPlateGeometry } from './buttonGeometries';
import { PhysicalButton3D } from './PhysicalButton3D';
import { VolumeDial3D } from './VolumeDial3D';
import type { ChassisStyle } from '../../types/theme';

const deckPointer = { x: 0, y: 0 };

function getChassisMatProps(style: ChassisStyle) {
  switch (style) {
    case 'carbon':
      return { roughness: 0.68, metalness: 0.32, clearcoat: 0.08, opacity: 1, transparent: false };
    case 'minimal':
      return { roughness: 0.62, metalness: 0.4, clearcoat: 0.05, opacity: 1, transparent: false };
    case 'glass':
      return { roughness: 0.24, metalness: 0.06, clearcoat: 0.22, opacity: 0.56, transparent: true };
    case 'matte':
    default:
      return { roughness: 0.84, metalness: 0.18, clearcoat: 0, opacity: 1, transparent: false };
  }
}

function DeckRig() {
  const rigRef = useRef<THREE.Group>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const chassisMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const ledBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useRef(new THREE.Color());
  const tmpHousing = useRef(new THREE.Color());

  const shape = useThemeStore((s) => s.theme.controls3D.shape);
  const material = useThemeStore((s) => s.theme.controls3D.material);
  const glyphStyle = useThemeStore((s) => s.theme.controls3D.glyphStyle);
  const rimStyle = useThemeStore((s) => s.theme.controls3D.rimStyle);
  const chassisStyle = useThemeStore((s) => s.theme.controls3D.chassisStyle);
  const showLedStrip = useThemeStore((s) => s.theme.controls3D.showLedStrip);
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

  const showSecondary3D = secondaryMode === '3d';
  const showVolume3D = volumeMode === '3d' || volumeMode === 'both';
  const sp = buttonSpacing;
  const chassisWidth = (showSecondary3D ? 8.75 : 6.15) * sp + (showVolume3D ? 1.1 : 0);
  const chassisHeight = chassisStyle === 'minimal' ? 1.34 : 1.54;
  const chassisDepth = chassisStyle === 'minimal' ? 0.14 : 0.22;

  const chassisGeo = useMemo(
    () => createChassisPlateGeometry(chassisWidth, chassisHeight, chassisDepth, 0.22),
    [chassisWidth, chassisHeight, chassisDepth]
  );

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
    };
  }, [chassisGeo]);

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
        targetX = deckPointer.x * 6.5;
        targetY = 4.6 - deckPointer.y * 2.0;
      } else if (controls3D.lightMode === 'orbit') {
        const speed = playingNow ? 1.0 : 0.48;
        targetX = Math.sin(t * speed) * 6.0;
        targetY = 5.0 + Math.cos(t * speed * 0.7) * 1.2;
      }

      keyLightRef.current.position.x += (targetX - keyLightRef.current.position.x) * lerp;
      keyLightRef.current.position.y += (targetY - keyLightRef.current.position.y) * lerp;
      const pulse = controls3D.idlePulse && playingNow ? 1 + Math.sin(t * 2.8) * 0.08 : 1;
      keyLightRef.current.intensity = 1.65 * controls3D.lightIntensity * pulse;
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
        ? (0.45 + rhythm.bass * 1.1) * Math.min(glow.emissive3D, 1.4)
        : 0.2;
    }
  });

  const renderChassis = showChassis && chassisStyle !== 'floating';
  const chassisMatProps = getChassisMatProps(chassisStyle);

  return (
    <>
      {/* Clean glare-free studio lighting: zero harsh pointLight hotspot or overhead white reflection band */}
      <hemisphereLight args={['#f1f5f9', '#0a0e17', 0.65]} />
      <directionalLight ref={keyLightRef} position={[0, 5.2, 6.2]} intensity={1.65} color="#ffffff" />
      <directionalLight position={[-5, -2.5, 4.5]} intensity={0.42} color="#cbd5e1" />

      {/* Ultra-soft low-glare side reflections ONLY for metallic/chrome/glass depth (no glaring back strip) */}
      <Environment resolution={64}>
        <Lightformer
          form="ring"
          intensity={0.45}
          position={[-8, 3, 2]}
          rotation={[0, Math.PI / 2.2, 0]}
          scale={[5, 5, 1]}
          color="#cbd5e1"
        />
        <Lightformer
          form="ring"
          intensity={0.45}
          position={[8, 3, 2]}
          rotation={[0, -Math.PI / 2.2, 0]}
          scale={[5, 5, 1]}
          color="#e2e8f0"
        />
      </Environment>

      <group ref={rigRef} position={[0, -0.04, 0]}>
        {renderChassis && (
          <group position={[showVolume3D ? 0.35 * sp : -0.35 * sp, 0, -0.34]}>
            <mesh geometry={chassisGeo}>
              <meshPhysicalMaterial ref={chassisMatRef} {...chassisMatProps} />
            </mesh>
            {showLedStrip && (
              <mesh position={[0, -(chassisHeight / 2 + 0.025), 0.015]}>
                <boxGeometry args={[chassisWidth - 0.36, 0.045, 0.07]} />
                <meshStandardMaterial ref={ledBarMatRef} roughness={0.25} metalness={0.08} />
              </mesh>
            )}
          </group>
        )}

        {showSecondary3D && (
          <PhysicalButton3D
            position={[-3.35 * sp, 0, 0]}
            glyph="shuffle"
            shape={shape}
            materialPreset={material}
            glyphStyle={glyphStyle}
            rimStyle={rimStyle}
            isActive={shuffle}
            onPress={() => void toggleShuffle()}
          />
        )}

        <PhysicalButton3D
          position={[-1.95 * sp, 0, 0]}
          glyph="prev"
          shape={shape}
          materialPreset={material}
          glyphStyle={glyphStyle}
          rimStyle={rimStyle}
          onPress={() => void prevTrack()}
        />

        <PhysicalButton3D
          position={[-0.4 * sp, 0, 0]}
          glyph={isPlaying ? 'pause' : 'play'}
          isHero
          isActive={isPlaying}
          shape={shape}
          materialPreset={material}
          glyphStyle={glyphStyle}
          rimStyle={rimStyle}
          onPress={() => void togglePlay()}
        />

        <PhysicalButton3D
          position={[1.15 * sp, 0, 0]}
          glyph="next"
          shape={shape}
          materialPreset={material}
          glyphStyle={glyphStyle}
          rimStyle={rimStyle}
          onPress={() => void nextTrack()}
        />

        {showSecondary3D && (
          <PhysicalButton3D
            position={[2.55 * sp, 0, 0]}
            glyph="repeat"
            shape={shape}
            materialPreset={material}
            glyphStyle={glyphStyle}
            rimStyle={rimStyle}
            isActive={repeatMode !== 'off'}
            onPress={() => void cycleRepeat()}
          />
        )}

        {showVolume3D && (
          <VolumeDial3D
            position={[(showSecondary3D ? 3.95 : 2.75) * sp, 0, 0]}
            materialPreset={material}
          />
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
      className="relative h-[116px] w-full max-w-[680px] select-none"
      aria-label="3D Oynatma Kontrolleri"
    >
      <Canvas
        dpr={[1.75, 2.5]}
        camera={{ position: [0, 0.22, 4.85], fov: 30, near: 0.1, far: 30 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
      >
        <DeckRig />
      </Canvas>
    </div>
  );
}
