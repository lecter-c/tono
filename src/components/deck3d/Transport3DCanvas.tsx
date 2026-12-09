import { useEffect, useMemo, useRef, useState } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { createChassisPlateGeometry, type GlyphType } from './buttonGeometries';
import { JogWheel3D } from './JogWheel3D';
import { OrganicButton3D } from './OrganicButton3D';
import { PhysicalButton3D } from './PhysicalButton3D';
import { VolumeDial3D } from './VolumeDial3D';
import type { ChassisStyle } from '../../types/theme';

const deckPointer = { x: 0, y: 0 };

function getChassisMatProps(style: ChassisStyle) {
  switch (style) {
    case 'carbon':
      return { roughness: 0.65, metalness: 0.28, clearcoat: 0.06, opacity: 1, transparent: false };
    case 'minimal':
      return { roughness: 0.58, metalness: 0.35, clearcoat: 0.05, opacity: 1, transparent: false };
    case 'glass':
      return { roughness: 0.28, metalness: 0.08, clearcoat: 0.2, opacity: 0.62, transparent: true };
    case 'matte':
    default:
      return { roughness: 0.78, metalness: 0.16, clearcoat: 0, opacity: 1, transparent: false };
  }
}

function DeckRig({ onScrubPreview }: { onScrubPreview?: (ms: number | null) => void }) {
  const rigRef = useRef<THREE.Group>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const chassisMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const ledBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const tmpColor = useRef(new THREE.Color());
  const tmpHousing = useRef(new THREE.Color());

  const playerStyle = useThemeStore((s) => s.theme.controls3D.playerStyle);
  const shape = useThemeStore((s) => s.theme.controls3D.shape);
  const material = useThemeStore((s) => s.theme.controls3D.material);
  const glyphStyle = useThemeStore((s) => s.theme.controls3D.glyphStyle);
  const rimStyle = useThemeStore((s) => s.theme.controls3D.rimStyle);
  const chassisStyle = useThemeStore((s) => s.theme.controls3D.chassisStyle);
  const showLedStrip = useThemeStore((s) => s.theme.controls3D.showLedStrip);
  const showJogWheel = useThemeStore((s) => s.theme.controls3D.showJogWheel);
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
  const chassisWidth =
    (showSecondary3D ? 8.75 : 6.15) * sp +
    (showVolume3D ? 1.1 : 0) +
    (showJogWheel ? 1.35 : 0);
  const chassisHeight = chassisStyle === 'minimal' ? 1.34 : 1.54;
  const chassisDepth = chassisStyle === 'minimal' ? 0.14 : 0.22;

  const chassisGeo = useMemo(
    () => createChassisPlateGeometry(chassisWidth, chassisHeight, chassisDepth, 0.22),
    [chassisWidth, chassisHeight, chassisDepth]
  );

  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.height > 0 ? size.width / size.height : 5.5;
    const halfW = (chassisWidth / 2 + 0.35) * 1.12;
    const vHalf = THREE.MathUtils.degToRad(30 / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * Math.max(1.2, aspect));
    const neededZ = halfW / Math.tan(hHalf);
    camera.position.z = Math.max(5.05, neededZ);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, chassisWidth]);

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
        targetX = deckPointer.x * 2.6;
        targetY = 6.8 - deckPointer.y * 0.9;
      } else if (controls3D.lightMode === 'orbit') {
        const speed = playingNow ? 0.9 : 0.45;
        targetX = Math.sin(t * speed) * 4.5;
        targetY = 6.6 + Math.cos(t * speed * 0.7) * 0.8;
      }

      keyLightRef.current.position.x += (targetX - keyLightRef.current.position.x) * lerp;
      keyLightRef.current.position.y += (targetY - keyLightRef.current.position.y) * lerp;
      const pulse = controls3D.idlePulse && playingNow ? 1 + Math.sin(t * 2.6) * 0.04 : 1;
      keyLightRef.current.intensity = 1.45 * controls3D.lightIntensity * pulse;
    }

    if (chassisMatRef.current) {
      tmpHousing.current.set(colors.buttonHousing);
      // Keep chassis visibly distinct from pure black void
      tmpColor.current.set('#1e2433');
      tmpHousing.current.lerp(tmpColor.current, 0.24);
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

  const renderChassis = showChassis && chassisStyle !== 'floating' && playerStyle === 'mechanical';
  const chassisMatProps = getChassisMatProps(chassisStyle);

  const renderTransportButton = (
    pos: [number, number, number],
    glyph: GlyphType,
    onPress: () => void,
    opts?: { isHero?: boolean; isActive?: boolean }
  ) => {
    if (playerStyle !== 'mechanical') {
      return (
        <OrganicButton3D
          position={pos}
          glyph={glyph}
          family={playerStyle}
          isHero={opts?.isHero}
          isActive={opts?.isActive}
          onPress={onPress}
        />
      );
    }
    return (
      <PhysicalButton3D
        position={pos}
        glyph={glyph}
        shape={shape}
        materialPreset={material}
        glyphStyle={glyphStyle}
        rimStyle={rimStyle}
        isHero={opts?.isHero}
        isActive={opts?.isActive}
        onPress={onPress}
      />
    );
  };

  return (
    <>
      {/* Balanced glare-free studio lighting: crisp 3D bevels & legible forms with zero harsh white hotspot */}
      <ambientLight intensity={1.05} color="#e2e8f0" />
      <hemisphereLight args={['#f8fafc', '#334155', 1.25]} />
      <directionalLight ref={keyLightRef} position={[0, 6.8, 3.6]} intensity={1.45} color="#ffffff" />
      <directionalLight position={[-5.5, 2.8, 5.0]} intensity={0.95} color="#e2e8f0" />
      <directionalLight position={[5.5, -1.8, 4.5]} intensity={0.65} color="#cbd5e1" />

      {/* Broad diffused softbox dome for rich smooth bevel shading (angled off-axis so flat tops never flash white) */}
      <Environment resolution={64}>
        <Lightformer
          form="rect"
          intensity={0.65}
          position={[-8, 4, 2]}
          rotation={[0, Math.PI / 2.3, 0]}
          scale={[8, 6, 1]}
          color="#e2e8f0"
        />
        <Lightformer
          form="rect"
          intensity={0.65}
          position={[8, 4, 2]}
          rotation={[0, -Math.PI / 2.3, 0]}
          scale={[8, 6, 1]}
          color="#f1f5f9"
        />
        <Lightformer
          form="ring"
          intensity={0.5}
          position={[0, -6, 4]}
          rotation={[-Math.PI / 3, 0, 0]}
          scale={[10, 4, 1]}
          color="#94a3b8"
        />
      </Environment>

      <group ref={rigRef} position={[0, -0.04, 0]}>
        {renderChassis && (
          <group
            position={[
              (showVolume3D ? 0.35 * sp : -0.35 * sp) - (showJogWheel ? 0.45 * sp : 0),
              0,
              -0.34,
            ]}
          >
            <mesh geometry={chassisGeo}>
              <meshPhysicalMaterial ref={chassisMatRef} {...chassisMatProps} />
            </mesh>
            {/* 4 machined corner hex/socket screws on the hardware deck plate */}
            {chassisStyle !== 'minimal' &&
              [
                [-(chassisWidth / 2 - 0.18), chassisHeight / 2 - 0.16],
                [chassisWidth / 2 - 0.18, chassisHeight / 2 - 0.16],
                [-(chassisWidth / 2 - 0.18), -(chassisHeight / 2 - 0.16)],
                [chassisWidth / 2 - 0.18, -(chassisHeight / 2 - 0.16)],
              ].map(([sx, sy], idx) => (
                <mesh key={idx} position={[sx, sy, chassisDepth / 2 + 0.01]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.042, 0.042, 0.02, 6]} />
                  <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.32} />
                </mesh>
              ))}
            {showLedStrip && (
              <mesh position={[0, -(chassisHeight / 2 + 0.025), 0.015]}>
                <boxGeometry args={[chassisWidth - 0.36, 0.045, 0.07]} />
                <meshStandardMaterial ref={ledBarMatRef} roughness={0.25} metalness={0.08} />
              </mesh>
            )}
          </group>
        )}

        {showJogWheel && (
          <JogWheel3D
            position={[-(showSecondary3D ? 4.75 : 3.35) * sp, 0, 0]}
            materialPreset={material}
            onScrubPreview={onScrubPreview}
          />
        )}

        {showSecondary3D &&
          renderTransportButton([-3.35 * sp, 0, 0], 'shuffle', () => void toggleShuffle(), { isActive: shuffle })}

        {renderTransportButton([-1.95 * sp, 0, 0], 'prev', () => void prevTrack())}

        {renderTransportButton(
          [-0.4 * sp, 0, 0],
          isPlaying ? 'pause' : 'play',
          () => void togglePlay(),
          { isHero: true, isActive: isPlaying }
        )}

        {renderTransportButton([1.15 * sp, 0, 0], 'next', () => void nextTrack())}

        {showSecondary3D &&
          renderTransportButton([2.55 * sp, 0, 0], 'repeat', () => void cycleRepeat(), {
            isActive: repeatMode !== 'off',
          })}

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

function formatScrubMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function Transport3DCanvas() {
  const dpr = useRenderDpr('controls');
  const [scrubPreviewMs, setScrubPreviewMs] = useState<number | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      deckPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      deckPointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const isPlaying = usePlayerStore((s) => s.playback.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const a11yBtnClass =
    'sr-only focus-visible:not-sr-only rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-2 py-1 text-[11px] text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]';

  return (
    <div
      className="tono-keyplate relative h-[116px] min-w-0 w-full max-w-[740px] select-none"
      role="group"
      aria-label="3D Oynatma Kontrolleri"
    >
      <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center gap-2">
        <button type="button" className={a11yBtnClass} onClick={() => void prevTrack()}>
          Önceki
        </button>
        <button
          type="button"
          className={a11yBtnClass}
          onClick={() => void togglePlay()}
        >
          {isPlaying ? 'Duraklat' : 'Oynat'}
        </button>
        <button type="button" className={a11yBtnClass} onClick={() => void nextTrack()}>
          Sonraki
        </button>
      </div>
      {scrubPreviewMs !== null && (
        <div className="pointer-events-none absolute -top-6 left-4 z-20 rounded-md border border-[var(--color-accent)] bg-[var(--color-surface)]/95 px-2 py-0.5 font-mono text-[11px] tabular-nums text-[var(--color-accent)] shadow-lg">
          {formatScrubMs(scrubPreviewMs)}
        </div>
      )}
      <div className="tono-keyplate__stage">
      <Canvas
        className="tono-keyplate__canvas"
        dpr={dpr}
        camera={{ position: [0, 0.22, 5.05], fov: 30, near: 0.1, far: 30 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.24,
        }}
      >
        <DeckRig onScrubPreview={setScrubPreviewMs} />
      </Canvas>
      </div>
    </div>
  );
}
