import * as THREE from 'three';
import type { ButtonShape } from '../../types/theme';

export type GlyphType = 'play' | 'pause' | 'prev' | 'next' | 'shuffle' | 'repeat';

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function circleShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
}

export function createCapGeometry(shape: ButtonShape, isHero = false): THREE.BufferGeometry {
  const scale = isHero ? 1.24 : 1;

  if (shape === 'disc') {
    const geo = new THREE.ExtrudeGeometry(circleShape(0.42 * scale), {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 4,
      curveSegments: 28,
    });
    geo.translate(0, 0, -0.06);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'capsule') {
    const w = (isHero ? 1.18 : 0.94);
    const h = 0.64 * scale;
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, h / 2), {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 4,
      curveSegments: 18,
    });
    geo.translate(0, 0, -0.06);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'block') {
    const size = 0.78 * scale;
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(size, size, 0.04), {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 4,
    });
    geo.translate(0, 0, -0.03);
    geo.computeVertexNormals();
    return geo;
  }

  // Default: 'keycap' — sculpted mechanical keycap with tapered top crown
  const baseSize = 0.82 * scale;
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(baseSize, baseSize, 0.14 * scale), {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 12,
  });
  // Taper upper Z vertices inward like a real sculpted PBT mechanical keycap
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (z + 0.07) / 0.5));
    const taper = 1 - t * 0.14;
    pos.setX(i, pos.getX(i) * taper);
    pos.setY(i, pos.getY(i) * taper);
  }
  geo.translate(0, 0, -0.07);
  geo.computeVertexNormals();
  return geo;
}

export function createSocketGeometry(shape: ButtonShape, isHero = false): THREE.BufferGeometry {
  const scale = isHero ? 1.24 : 1;
  let outer: THREE.Shape;
  let inner: THREE.Path;

  if (shape === 'disc') {
    outer = circleShape(0.54 * scale);
    inner = new THREE.Path().absarc(0, 0, 0.44 * scale, 0, Math.PI * 2, true);
  } else if (shape === 'capsule') {
    const w = isHero ? 1.38 : 1.14;
    const h = 0.84 * scale;
    outer = roundedRectShape(w, h, h / 2);
    const iw = w - 0.18;
    const ih = h - 0.18;
    inner = new THREE.Path(roundedRectShape(iw, ih, ih / 2).getPoints(24));
  } else if (shape === 'block') {
    const s = 0.96 * scale;
    outer = roundedRectShape(s, s, 0.06);
    inner = new THREE.Path(roundedRectShape(s - 0.16, s - 0.16, 0.04).getPoints(12));
  } else {
    const s = 1.0 * scale;
    outer = roundedRectShape(s, s, 0.18 * scale);
    inner = new THREE.Path(roundedRectShape(s - 0.18, s - 0.18, 0.12 * scale).getPoints(20));
  }

  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geo.translate(0, 0, -0.24);
  geo.computeVertexNormals();
  return geo;
}

function extrudeShapes(shapes: THREE.Shape[], depth = 0.065): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.computeVertexNormals();
  return geo;
}

function barShape(x: number, y: number, w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x - w / 2, y - h / 2);
  s.lineTo(x + w / 2, y - h / 2);
  s.lineTo(x + w / 2, y + h / 2);
  s.lineTo(x - w / 2, y + h / 2);
  s.closePath();
  return s;
}

function triangleShape(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x1, y1);
  s.lineTo(x2, y2);
  s.lineTo(x3, y3);
  s.closePath();
  return s;
}

export function createGlyphGeometry(glyph: GlyphType): THREE.BufferGeometry {
  switch (glyph) {
    case 'play': {
      const tri = triangleShape(-0.14, -0.19, 0.21, 0, -0.14, 0.19);
      return extrudeShapes([tri], 0.075);
    }
    case 'pause': {
      return extrudeShapes([barShape(-0.1, 0, 0.1, 0.34), barShape(0.1, 0, 0.1, 0.34)], 0.075);
    }
    case 'next': {
      const tri = triangleShape(-0.17, -0.15, 0.09, 0, -0.17, 0.15);
      const bar = barShape(0.14, 0, 0.065, 0.3);
      return extrudeShapes([tri, bar], 0.065);
    }
    case 'prev': {
      const tri = triangleShape(0.17, -0.15, -0.09, 0, 0.17, 0.15);
      const bar = barShape(-0.14, 0, 0.065, 0.3);
      return extrudeShapes([tri, bar], 0.065);
    }
    case 'shuffle': {
      // Two crossing diagonal bars + arrowheads
      const d1 = new THREE.Shape();
      d1.moveTo(-0.18, -0.12);
      d1.lineTo(0.14, 0.12);
      d1.lineTo(0.18, 0.07);
      d1.lineTo(-0.14, -0.17);
      d1.closePath();

      const d2 = new THREE.Shape();
      d2.moveTo(-0.18, 0.12);
      d2.lineTo(0.14, -0.12);
      d2.lineTo(0.18, -0.07);
      d2.lineTo(-0.14, 0.17);
      d2.closePath();

      const head1 = triangleShape(0.1, 0.16, 0.22, 0.11, 0.12, 0.03);
      const head2 = triangleShape(0.1, -0.03, 0.22, -0.11, 0.12, -0.16);
      return extrudeShapes([d1, d2, head1, head2], 0.055);
    }
    case 'repeat': {
      // Top & bottom loop bars + directional arrows
      const top = barShape(-0.02, 0.12, 0.28, 0.055);
      const bot = barShape(0.02, -0.12, 0.28, 0.055);
      const left = barShape(-0.15, 0.02, 0.055, 0.2);
      const right = barShape(0.15, -0.02, 0.055, 0.2);
      const headTop = triangleShape(0.08, 0.19, 0.21, 0.12, 0.08, 0.05);
      const headBot = triangleShape(-0.08, -0.05, -0.21, -0.12, -0.08, -0.19);
      return extrudeShapes([top, bot, left, right, headTop, headBot], 0.055);
    }
  }
}
