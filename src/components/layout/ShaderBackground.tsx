import { useEffect, useMemo, useRef } from 'react';
import { useRenderDpr } from '../../hooks/useRenderDpr';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sampleRhythmFrame } from '../../lib/rhythmEngine';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';

import { SHADER_PACK_A } from './shaderPackA';
import { SHADER_PACK_B } from './shaderPackB';

export type ShaderBgMode =
  | 'silkShader'
  | 'plasmaShader'
  | 'iridescentSea'
  | 'prismaticBurst'
  | 'voronoiCells'
  | 'topoFlow'
  | 'volumetricFog'
  | 'moireField'
  | 'eclipseCorona'
  | 'spiralInk'
  | 'sandRipples'
  | 'grainGradient';

const shaderMouse = { x: 0.5, y: 0.5 };

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const SILK_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uBeat;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  uniform vec3 uBg;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

    float dist = length(p - m);
    vec2 mouseWarp = (p - m) * exp(-dist * 2.4) * (0.35 + uBeat * 0.25);
    vec2 q = p * 2.1 + mouseWarp;

    float t = uTime * 0.35;
    float n1 = noise(q + vec2(t, -t * 0.6));
    float n2 = noise(q * 1.8 + vec2(n1 * 2.2 - t * 0.5, n1 * 1.6 + t * 0.4));
    float silk = sin(q.x * 3.2 + n2 * 5.2 + t * 1.4) * 0.5 + 0.5;
    float sheen = pow(silk, 3.2) * (0.6 + uBeat * 0.45);
    float ridge = smoothstep(0.45, 0.96, sin(q.y * 4.0 - n1 * 4.5 + t) * 0.5 + 0.5);

    vec3 dual = mix(uColorA, uColorB, clamp(n2 * 1.25, 0.0, 1.0));
    vec3 col = uBg;
    col = mix(col, dual * 0.45, sheen * 0.85);
    col += dual * ridge * 0.22 * (0.7 + uBeat * 0.5);
    col += uColorA * exp(-dist * 4.2) * 0.03;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PLASMA_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uBeat;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  uniform vec3 uBg;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 2.6;
    vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0) * 2.6;

    float t = uTime * 0.55;
    float dMouse = length(p - m);
    p += (p - m) * exp(-dMouse * 1.4) * 0.42;

    float v1 = sin(p.x * 1.4 + t);
    float v2 = sin(1.3 * (p.x * sin(t * 0.4) + p.y * cos(t * 0.35)) + t);
    float v3 = sin(length(p + vec2(sin(t * 0.5), cos(t * 0.45))) * 2.2 - t * 1.3);
    float v = (v1 + v2 + v3) / 3.0;

    float crestA = smoothstep(0.15, 0.95, sin(v * 3.14159) * 0.5 + 0.5);
    float crestB = smoothstep(0.2, 0.95, cos(v * 3.14159 + 1.1) * 0.5 + 0.5);

    vec3 col = uBg;
    col += uColorA * crestA * (0.28 + uBeat * 0.24);
    col += uColorB * crestB * (0.24 + uBeat * 0.2);
    col += mix(uColorA, uColorB, 0.5) * exp(-dMouse * 2.6) * 0.035;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function ShaderPlane({ mode }: { mode: ShaderBgMode }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const { size } = useThree();
  const smoothMouse = useRef(new THREE.Vector2(0.5, 0.5));
  const tmpA = useMemo(() => new THREE.Color(), []);
  const tmpB = useMemo(() => new THREE.Color(), []);
  const tmpBg = useMemo(() => new THREE.Color(), []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBeat: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uBg: { value: new THREE.Color('#06080e') },
      uColorA: { value: new THREE.Color('#38bdf8') },
      uColorB: { value: new THREE.Color('#a855f7') },
    }),
    []
  );

  useFrame((state, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-6 * dt);
    const pb = usePlayerStore.getState().playback;
    const { colors, glow } = useThemeStore.getState().theme;
    const rhythm = sampleRhythmFrame(state.clock.elapsedTime, pb.isPlaying, pb.currentTrack?.id ?? null);

    mat.uniforms.uTime.value += dt * (pb.isPlaying ? 1.25 : 0.55);
    mat.uniforms.uBeat.value += (rhythm.bass - mat.uniforms.uBeat.value) * 0.16;

    smoothMouse.current.x += (shaderMouse.x - smoothMouse.current.x) * lerp;
    smoothMouse.current.y += (shaderMouse.y - smoothMouse.current.y) * lerp;
    mat.uniforms.uMouse.value.copy(smoothMouse.current);
    mat.uniforms.uResolution.value.set(size.width, size.height);

    tmpBg.set(colors.bg);
    tmpA.set(glow.enabled ? glow.color : colors.accent);
    tmpB.set(colors.accentSecondary);
    mat.uniforms.uBg.value.lerp(tmpBg, lerp);
    mat.uniforms.uColorA.value.lerp(tmpA, lerp);
    mat.uniforms.uColorB.value.lerp(tmpB, lerp);
  });

  const fragmentShader =
    mode === 'silkShader'
      ? SILK_FRAGMENT_SHADER
      : mode === 'plasmaShader'
        ? PLASMA_FRAGMENT_SHADER
        : (SHADER_PACK_A[mode] ?? SHADER_PACK_B[mode] ?? SILK_FRAGMENT_SHADER);

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        key={mode}
        ref={matRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

function InvalidateOnChange({ paused }: { paused: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [paused, invalidate]);
  return null;
}

export function ShaderBackground({ mode, paused = false }: { mode: ShaderBgMode; paused?: boolean }) {
  const dpr = useRenderDpr('background');
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      shaderMouse.x = e.clientX / Math.max(1, window.innerWidth);
      shaderMouse.y = 1 - e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <Canvas
      frameloop={paused ? 'demand' : 'always'}
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
    >
      <InvalidateOnChange paused={paused} />
      <ShaderPlane mode={mode} />
    </Canvas>
  );
}
