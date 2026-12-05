import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** 1. WATER: Open low circular basin rim (LatheGeometry) + separate ripple disc surface */
export function createWaterBasinRimGeometry(isHero = false): THREE.BufferGeometry {
  const s = isHero ? 1.2 : 0.98;
  const pts = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.46 * s, -0.14),
    new THREE.Vector2(0.5 * s, 0.08),
    new THREE.Vector2(0.45 * s, 0.12),
    new THREE.Vector2(0.42 * s, 0.02),
    new THREE.Vector2(0.0, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createWaterSurfaceGeometry(isHero = false): THREE.BufferGeometry {
  const r = isHero ? 0.51 : 0.41;
  // Polar disc mesh with radial rings so ripple waves deform smoothly
  const geo = new THREE.RingGeometry(0.001, r, 48, 16);
  geo.computeVertexNormals();
  return geo;
}

/** 2. SMOKE: Open-center 3D twisted vortex ring volume */
export function createSmokeVortexGeometry(isHero = false): THREE.BufferGeometry {
  const r = isHero ? 0.44 : 0.35;
  const tube = isHero ? 0.19 : 0.15;
  const geo = new THREE.TorusGeometry(r, tube, 24, 56);
  geo.computeVertexNormals();
  return geo;
}

/** 3. CLOUD: Single unified asymmetric metaball-like cloud cushion (flat bottom, billowy top) */
export function createCloudClusterGeometry(isHero = false): THREE.BufferGeometry {
  const scale = isHero ? 1.18 : 0.96;
  const geo = new THREE.IcosahedronGeometry(0.48 * scale, 4);
  const pos = geo.attributes.position;
  const lobes: Array<[number, number, number, number]> = [
    [-0.24, -0.04, 0.02, 0.28],
    [-0.08, 0.14, 0.06, 0.34],
    [0.14, 0.11, 0.03, 0.31],
    [0.27, -0.05, -0.01, 0.25],
    [0.02, -0.06, 0.08, 0.32],
  ];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const dx = vx / len;
    const dy = vy / len;
    const dz = vz / len;

    let influence = 0.45;
    for (const [lx, ly, lz, lr] of lobes) {
      const dist = Math.hypot(dx * 0.42 - lx, dy * 0.42 - ly, dz * 0.42 - lz);
      influence += Math.max(0, 1 - dist / (lr * 1.45)) * 0.36;
    }
    const nx = dx * influence * 0.62 * scale;
    let ny = dy * influence * 0.46 * scale;
    // Flatten underside so it reads as a true cloud silhouette
    if (ny < -0.14 * scale) ny = -0.14 * scale + (ny + 0.14 * scale) * 0.25;
    const nz = dz * influence * 0.38 * scale;
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 4. INK: Asymmetric tilted teardrop with tapered tail */
export function createInkTeardropGeometry(isHero = false): THREE.BufferGeometry {
  const s = isHero ? 1.18 : 0.96;
  const geo = new THREE.SphereGeometry(0.42 * s, 40, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i) * 0.65;
    const t = (y / (0.42 * s) + 1) * 0.5; // 0 bottom, 1 top
    // Taper top into an asymmetric tilted ink tail
    const taper = 1 - Math.pow(t, 1.8) * 0.72;
    x = x * taper + Math.pow(t, 2.1) * 0.16 * s;
    y = y * (1 + t * 0.42) - 0.05 * s;
    z = z * (0.95 - t * 0.35);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 5. JELLY: Thick beveled rounded cube block (not a sphere!) */
export function createJellyBlockGeometry(isHero = false): THREE.BufferGeometry {
  const w = isHero ? 0.96 : 0.78;
  const d = isHero ? 0.42 : 0.36;
  const geo = new RoundedBoxGeometry(w, w, d, 6, 0.14);
  geo.computeVertexNormals();
  return geo;
}

/** 6. LIQUID GLASS: Chamfered octagonal/rectangular optical prism lens */
export function createPrismLensGeometry(isHero = false): THREE.BufferGeometry {
  const w = isHero ? 0.98 : 0.8;
  const h = isHero ? 0.82 : 0.68;
  const c = 0.16;
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.12);
  geo.computeVertexNormals();
  return geo;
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
