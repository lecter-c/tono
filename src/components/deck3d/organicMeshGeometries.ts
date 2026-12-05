import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { OrganicFamilyKey, OrganicShapeVariant } from '../../types/theme';

/** 1. WATER: Open low circular basin, deep droplet bowl, or rounded square pool */
export function createWaterBasinRimGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const s = isHero ? 1.2 : 0.98;
  if (variant === 'alt2') {
    const size = 0.86 * s;
    const hw = size / 2;
    const outer = new THREE.Shape();
    outer.absarc(-hw + 0.12, -hw + 0.12, 0.12, Math.PI, Math.PI * 1.5, false);
    outer.absarc(hw - 0.12, -hw + 0.12, 0.12, Math.PI * 1.5, Math.PI * 2, false);
    outer.absarc(hw - 0.12, hw - 0.12, 0.12, 0, Math.PI * 0.5, false);
    outer.absarc(-hw + 0.12, hw - 0.12, 0.12, Math.PI * 0.5, Math.PI, false);
    outer.closePath();
    const geo = new THREE.ExtrudeGeometry(outer, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    geo.translate(0, 0, -0.14);
    geo.computeVertexNormals();
    return geo;
  }
  const depth = variant === 'alt1' ? -0.22 : -0.14;
  const lip = variant === 'alt1' ? 0.15 : 0.12;
  const pts = [
    new THREE.Vector2(0.0, depth),
    new THREE.Vector2(0.46 * s, depth),
    new THREE.Vector2(0.5 * s, 0.08),
    new THREE.Vector2(0.45 * s, lip),
    new THREE.Vector2(0.42 * s, 0.02),
    new THREE.Vector2(0.0, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createWaterSurfaceGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const r = isHero ? 0.51 : 0.41;
  if (variant === 'alt2') {
    const size = r * 1.75;
    const geo = new THREE.PlaneGeometry(size, size, 24, 24);
    geo.computeVertexNormals();
    return geo;
  }
  const geo = new THREE.RingGeometry(0.001, r, 48, 16);
  geo.computeVertexNormals();
  return geo;
}

/** 2. SMOKE: Open vortex ring, rising column, or compressed mist capsule */
export function createSmokeVortexGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const s = isHero ? 1.22 : 0.98;
  if (variant === 'alt1') {
    const geo = new THREE.CylinderGeometry(0.32 * s, 0.42 * s, 0.52 * s, 40, 12, true);
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }
  const geo = new THREE.TorusGeometry(0.36 * s, 0.15 * s, 24, 56);
  if (variant === 'alt2') geo.scale(1.22, 0.82, 0.85);
  geo.computeVertexNormals();
  return geo;
}

/** 3. CLOUD: Unified flat cushion, tall cumulus, or elongated cloud capsule */
export function createCloudClusterGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const scale = isHero ? 1.18 : 0.96;
  const geo = new THREE.IcosahedronGeometry(0.48 * scale, 4);
  const pos = geo.attributes.position;
  const lobes: Array<[number, number, number, number]> = [
    [-0.24, -0.04, 0.02, 0.28],
    [-0.08, variant === 'alt1' ? 0.22 : 0.14, 0.06, 0.34],
    [0.14, variant === 'alt1' ? 0.18 : 0.11, 0.03, 0.31],
    [0.27, -0.05, -0.01, 0.25],
    [0.02, -0.06, 0.08, 0.32],
  ];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / len, dy = vy / len, dz = vz / len;
    let influence = 0.45;
    for (const [lx, ly, lz, lr] of lobes) {
      const dist = Math.hypot(dx * 0.42 - lx, dy * 0.42 - ly, dz * 0.42 - lz);
      influence += Math.max(0, 1 - dist / (lr * 1.45)) * 0.36;
    }
    const nx = dx * influence * (variant === 'alt2' ? 0.78 : 0.62) * scale;
    let ny = dy * influence * (variant === 'alt1' ? 0.56 : 0.46) * scale;
    if (ny < -0.14 * scale) ny = -0.14 * scale + (ny + 0.14 * scale) * 0.25;
    const nz = dz * influence * 0.38 * scale;
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 4. INK: Asymmetric tilted teardrop, spreading splatter blob, or tailed capsule */
export function createInkTeardropGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const s = isHero ? 1.18 : 0.96;
  const geo = new THREE.SphereGeometry(0.42 * s, 40, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i) * 0.65;
    if (variant === 'alt1') {
      const ang = Math.atan2(y, x);
      const splat = 1 + 0.22 * Math.sin(ang * 3 + 0.6) + 0.12 * Math.cos(ang * 5);
      x *= splat * 1.1;
      y *= splat * 0.92;
      z *= 0.55;
    } else {
      const t = (y / (0.42 * s) + 1) * 0.5;
      const taper = 1 - Math.pow(t, 1.8) * (variant === 'alt2' ? 0.55 : 0.72);
      x = x * taper + Math.pow(t, 2.1) * 0.16 * s;
      if (variant === 'alt2') x *= 1.22;
      y = y * (1 + t * 0.42) - 0.05 * s;
      z = z * (0.95 - t * 0.35);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 5. JELLY: Thick beveled cube, round pudding dome, or wide jelly capsule */
export function createJellyBlockGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const s = isHero ? 1.18 : 0.96;
  if (variant === 'alt1') {
    const geo = new THREE.CylinderGeometry(0.32 * s, 0.44 * s, 0.38 * s, 32, 6);
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }
  const w = variant === 'alt2' ? 0.96 * s : 0.8 * s;
  const h = variant === 'alt2' ? 0.64 * s : 0.8 * s;
  const d = 0.38 * s;
  const geo = new RoundedBoxGeometry(w, h, d, 6, 0.14);
  geo.computeVertexNormals();
  return geo;
}

/** 6. LIQUID GLASS: Chamfered optical prism, convex lens, or faceted 6-sided crystal */
export function createPrismLensGeometry(isHero = false, variant: OrganicShapeVariant = 'primary'): THREE.BufferGeometry {
  const s = isHero ? 1.2 : 0.98;
  if (variant === 'alt1') {
    const geo = new THREE.SphereGeometry(0.45 * s, 40, 24);
    geo.scale(1, 1, 0.44);
    geo.computeVertexNormals();
    return geo;
  }
  if (variant === 'alt2') {
    const geo = new THREE.CylinderGeometry(0.46 * s, 0.42 * s, 0.28 * s, 6);
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }
  const w = 0.84 * s;
  const h = 0.7 * s;
  const c = 0.14 * s;
  const hw = w / 2, hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh); shape.lineTo(hw - c, -hh); shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c); shape.lineTo(hw - c, hh); shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c); shape.lineTo(-hw, -hh + c); shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
  geo.translate(0, 0, -0.12);
  geo.computeVertexNormals();
  return geo;
}

export function createOrganicRimGeometry(family: OrganicFamilyKey, variant: OrganicShapeVariant, isHero = false): THREE.BufferGeometry {
  const s = isHero ? 1.2 : 0.98;
  if (family === 'jelly' && variant !== 'alt1') {
    const w = (variant === 'alt2' ? 0.96 : 0.8) * s + 0.05;
    const h = (variant === 'alt2' ? 0.64 : 0.8) * s + 0.05;
    return new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.04));
  }
  if (family === 'liquidGlass' && variant === 'alt2') {
    return new THREE.RingGeometry(0.44 * s, 0.48 * s, 6);
  }
  if (family === 'cloud' && variant === 'alt2') {
    const g = new THREE.RingGeometry(0.42 * s, 0.47 * s, 32);
    g.scale(1.25, 0.85, 1);
    return g;
  }
  return new THREE.RingGeometry(0.44 * s, 0.49 * s, 40);
}

/**
 * Creates a bounded 3D procedural volumetric smoke ShaderMaterial (zero external PNGs).
 */
export function createSmokeButtonShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPress: { value: 0 },
      uActive: { value: 0 },
      uIntensity: { value: 0.85 },
      uColor1: { value: new THREE.Color('#38bdf8') },
      uColor2: { value: new THREE.Color('#a855f7') },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uPress;

      void main() {
        vec3 p = position;
        float swirl = sin(p.y * 4.0 + uTime * 2.2) * 0.045;
        p.x += swirl * (1.0 + uPress * 1.6);
        p.z *= (1.0 - uPress * 0.35);
        p.xy *= (1.0 + uPress * 0.18);
        vLocalPos = p;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uPress;
      uniform float uActive;
      uniform float uIntensity;
      uniform vec3 uColor1;
      uniform vec3 uColor2;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3d(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3d(p);
          p = p * 2.05 + vec3(0.17, -0.23, 0.11);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float fresnel = pow(max(0.0, dot(normalize(vNormal), normalize(vViewDir))), 1.35);
        vec3 q = vLocalPos * 2.8 + vec3(uTime * 0.55, -uTime * 0.35, uTime * 0.4 + uPress * 2.5);
        float n = fbm(q);
        float density = smoothstep(0.24, 0.78, n) * fresnel;
        vec3 col = mix(uColor1, uColor2, smoothstep(0.3, 0.75, n + uActive * 0.25));
        float alpha = clamp(density * (0.68 + uActive * 0.24) * uIntensity, 0.08, 0.92);
        gl_FragColor = vec4(col * (0.9 + n * 0.5), alpha);
      }
    `,
  });
}
