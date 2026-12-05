const GLSL_HEADER = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uBeat;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  uniform vec3 uBg;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
`;

export const SHADER_PACK_B: Record<string, string> = {
  moireField: GLSL_HEADER + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);
      float t = uTime * 0.35;
      float w1 = sin(length(p - vec2(0.25 * sin(t), 0.18 * cos(t))) * 42.0);
      float w2 = sin(length(p - m * 0.35 + vec2(0.2 * cos(t * 0.7), 0.0)) * 40.0);
      float inter = smoothstep(-0.2, 0.9, w1 * w2);
      vec3 col = mix(uBg, mix(uColorA, uColorB, 0.5 + 0.5 * w1), inter * (0.28 + uBeat * 0.14));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  eclipseCorona: GLSL_HEADER + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      float r = length(p);
      float a = atan(p.y, p.x);
      float n = fbm(vec2(cos(a) * 2.5, sin(a) * 2.5) + uTime * 0.25);
      float ring = exp(-abs(r - (0.28 + n * 0.06)) * 12.0);
      float coreMask = smoothstep(0.22, 0.26, r);
      vec3 corona = mix(uColorA, uColorB, n);
      vec3 col = mix(uBg * 0.65, mix(uBg, corona, ring * (0.85 + uBeat * 0.35)), coreMask);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  spiralInk: GLSL_HEADER + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      float r = length(p);
      float a = atan(p.y, p.x) + log(r + 0.15) * 3.4 - uTime * 0.45;
      float n = fbm(p * 2.5 + uTime * 0.15);
      float swirl = smoothstep(-0.3, 0.7, sin(a * 3.0 + n * 3.5));
      vec3 col = mix(uBg, mix(uColorA, uColorB, swirl), (0.38 + uBeat * 0.18) * (1.0 - smoothstep(0.2, 1.1, r) * 0.4));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  sandRipples: GLSL_HEADER + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 3.2;
      float warp = fbm(p * 0.7 + uTime * 0.08) * 2.2;
      float ridge = 0.5 + 0.5 * sin(p.x * 6.0 + p.y * 2.5 + warp * 3.0 - uTime * 0.35);
      float crest = pow(ridge, 2.2);
      vec3 col = mix(uBg, mix(uColorB * 0.55, uColorA, crest), crest * (0.48 + uBeat * 0.18));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  grainGradient: GLSL_HEADER + /* glsl */ `
    void main() {
      vec2 uv = vUv;
      float t = uTime * 0.22;
      float b1 = smoothstep(0.9, 0.0, length(uv - vec2(0.3 + 0.15 * sin(t), 0.35 + 0.1 * cos(t))));
      float b2 = smoothstep(0.9, 0.0, length(uv - vec2(0.7 + 0.15 * cos(t * 0.8), 0.65 - 0.12 * sin(t))));
      float g = (hash21(uv * uResolution * 0.5 + fract(uTime) * 100.0) - 0.5) * 0.07;
      vec3 col = uBg + uColorA * b1 * 0.42 + uColorB * b2 * 0.42 + g;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
