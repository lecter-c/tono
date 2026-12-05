import * as THREE from 'three';

/**
 * High-subdivision rounded cushion geometry for vertex-animated 3D Water, Ink, and Jelly buttons.
 */
export function createOrganicCushionGeometry(isHero = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(isHero ? 0.56 : 0.45, 36, 24);
  geo.scale(1, 1, 0.52);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Thick convex refractive lens geometry for 3D Liquid Glass buttons.
 */
export function createLensGeometry(isHero = false): THREE.BufferGeometry {
  const r = isHero ? 0.54 : 0.43;
  const geo = new THREE.SphereGeometry(r, 40, 24);
  geo.scale(1, 1, 0.42);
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
