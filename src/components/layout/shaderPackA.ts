const GLSL_NOISE_HELPERS = /* glsl */ `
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
  vec2 hash22(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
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

export const SHADER_PACK_A: Record<string, string> = {
  iridescentSea: GLSL_NOISE_HELPERS + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);
      float t = uTime * 0.28;
      float d = length(p - m);
      p += (p - m) * exp(-d * 2.8) * 0.14;
      float f1 = fbm(p * 2.2 + vec2(t, -t * 0.6));
      float f2 = fbm(p * 3.1 + f1 * 1.4 - vec2(t * 0.5, t * 0.4));
      float phase = f2 * 6.2831 + t + uBeat * 0.5;
      vec3 irid = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.1, 4.2));
      vec3 col = mix(uBg, mix(uColorA, uColorB, irid.r) * 0.72 + irid * 0.22, 0.46 + f2 * 0.34);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  prismaticBurst: GLSL_NOISE_HELPERS + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      float a = atan(p.y, p.x);
      float r = length(p);
      float t = uTime * 0.25;
      float facets = abs(sin(a * 7.0 + t + r * 2.4)) * abs(cos(a * 4.0 - t * 0.7));
      float shard = smoothstep(0.15, 0.85, facets);
      float glow = exp(-r * (1.5 - uBeat * 0.3));
      vec3 prism = mix(uColorA, uColorB, 0.5 + 0.5 * sin(a * 3.0 + r * 4.0 - t));
      vec3 col = mix(uBg, prism, shard * glow * 0.72 + glow * 0.18);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  voronoiCells: GLSL_NOISE_HELPERS + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 uv = (vUv - 0.5) * vec2(aspect, 1.0) * 3.8;
      vec2 n = floor(uv); vec2 f = fract(uv);
      float md1 = 8.0; float md2 = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          o = 0.5 + 0.42 * sin(uTime * 0.45 + 6.2831 * o);
          float d = length(g + o - f);
          if (d < md1) { md2 = md1; md1 = d; }
          else if (d < md2) { md2 = d; }
        }
      }
      float edge = 1.0 - smoothstep(0.02, 0.14, md2 - md1);
      vec3 cellCol = mix(uBg, uColorB * 0.45, smoothstep(0.0, 0.9, md1) * 0.45);
      vec3 col = mix(cellCol, uColorA, edge * (0.65 + uBeat * 0.35));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  topoFlow: GLSL_NOISE_HELPERS + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 2.3;
      float h = fbm(p + vec2(uTime * 0.1, -uTime * 0.08));
      float lines = abs(fract(h * 11.0) - 0.5);
      float contour = 1.0 - smoothstep(0.02, 0.09, lines);
      vec3 col = mix(uBg, mix(uColorA, uColorB, h), contour * (0.58 + uBeat * 0.25) + h * 0.14);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  volumetricFog: GLSL_NOISE_HELPERS + /* glsl */ `
    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
      float acc = 0.0;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float z = 1.0 + fi * 0.45;
        vec2 q = p * z + vec2(uTime * (0.08 + fi * 0.02), -uTime * 0.05);
        acc += fbm(q) * (0.28 - fi * 0.035);
      }
      float mist = smoothstep(0.28, 0.88, acc);
      vec3 col = mix(uBg, mix(uColorA, uColorB, acc), mist * (0.68 + uBeat * 0.22));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
