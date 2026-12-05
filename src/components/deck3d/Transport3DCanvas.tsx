import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { PhysicalButton3D } from './PhysicalButton3D';
import { VolumeDial3D } from './VolumeDial3D';

function DeckRig() {
  const rigRef = useRef<THREE.Group>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const accentLightRef = useRef<THREE.PointLight>(null);
  const tmpColor = useRef(new THREE.Color());

  const shape = useThemeStore((s) => s.theme.controls3D.shape);
  const material = useThemeStore((s) => s.theme.controls3D.material);
  const secondaryMode = useThemeStore((s) => s.theme.controls3D.secondaryControlMode);

  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const shuffle = usePlayerStore((s) => s.playback.shuffle);
  const repeatMode = usePlayerStore((s) => s.playback.repeatMode);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-12 * dt);
    const { controls3D, glow } = useThemeStore.getState().theme;

    if (rigRef.current) {
      // Real 3D perspective angle tilted toward the viewer so bevels & depth are unmistakably 3D
      const targetRad = -THREE.MathUtils.degToRad(controls3D.cameraAngle);
      rigRef.current.rotation.x += (targetRad - rigRef.current.rotation.x) * lerp;
    }

    if (keyLightRef.current) {
      keyLightRef.current.intensity = 1.7 * controls3D.lightIntensity;
    }

    if (accentLightRef.current) {
      tmpColor.current.set(glow.color);
      accentLightRef.current.color.lerp(tmpColor.current, lerp);
      accentLightRef.current.intensity = glow.enabled
        ? 2.2 * glow.intensity * controls3D.lightIntensity
        : 0.4;
    }
  });

  const showSecondary3D = secondaryMode === '3d';

  return (
    <>
      <ambientLight intensity={0.45} />
      <directionalLight ref={keyLightRef} position={[3.5, 5.5, 6]} intensity={2.0} />
      <directionalLight position={[-4, -2, 3]} intensity={0.55} color="#cbd5e1" />
      <pointLight ref={accentLightRef} position={[0, 1.4, 2.4]} distance={9} intensity={2.0} />

      <group ref={rigRef} position={[0, -0.05, 0]}>
        {showSecondary3D && (
          <PhysicalButton3D
            position={[-3.35, 0, 0]}
            glyph="shuffle"
            shape={shape}
            materialPreset={material}
            isActive={shuffle}
            onPress={() => void toggleShuffle()}
          />
        )}

        <PhysicalButton3D
          position={[-1.95, 0, 0]}
          glyph="prev"
          shape={shape}
          materialPreset={material}
          onPress={() => void prevTrack()}
        />

        <PhysicalButton3D
          position={[-0.4, 0, 0]}
          glyph={isPlaying ? 'pause' : 'play'}
          isHero
          isActive={isPlaying}
          shape={shape}
          materialPreset={material}
          onPress={() => void togglePlay()}
        />

        <PhysicalButton3D
          position={[1.15, 0, 0]}
          glyph="next"
          shape={shape}
          materialPreset={material}
          onPress={() => void nextTrack()}
        />

        {showSecondary3D && (
          <PhysicalButton3D
            position={[2.55, 0, 0]}
            glyph="repeat"
            shape={shape}
            materialPreset={material}
            isActive={repeatMode !== 'off'}
            onPress={() => void cycleRepeat()}
          />
        )}

        <VolumeDial3D position={[showSecondary3D ? 3.95 : 2.75, 0, 0]} />
      </group>
    </>
  );
}

export function Transport3DCanvas() {
  return (
    <div
      className="relative h-[108px] w-full max-w-[640px] select-none"
      aria-label="3D Oynatma Kontrolleri"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.25, 4.9], fov: 32, near: 0.1, far: 30 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <DeckRig />
      </Canvas>
    </div>
  );
}
