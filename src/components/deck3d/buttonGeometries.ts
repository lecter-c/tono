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

function octagonShape(size: number, cutRatio = 0.28): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const c = h * cutRatio;
  s.moveTo(-h + c, -h);
  s.lineTo(h - c, -h);
  s.lineTo(h, -h + c);
  s.lineTo(h, h - c);
  s.lineTo(h - c, h);
  s.lineTo(-h + c, h);
  s.lineTo(-h, h - c);
  s.lineTo(-h, -h + c);
  s.closePath();
  return s;
}

function diamondCushionShape(size: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = h * 0.88;
  const k = h * 0.34;
  s.moveTo(0, -r);
  s.lineTo(k, -r + k * 0.38);
  s.lineTo(r - k * 0.38, -k);
  s.lineTo(r, 0);
  s.lineTo(r - k * 0.38, k);
  s.lineTo(k, r - k * 0.38);
  s.lineTo(0, r);
  s.lineTo(-k, r - k * 0.38);
  s.lineTo(-r + k * 0.38, k);
  s.lineTo(-r, 0);
  s.lineTo(-r + k * 0.38, -k);
  s.lineTo(-k, -r + k * 0.38);
  s.closePath();
  return s;
}

function buildCapOutline(shape: ButtonShape, isHero: boolean, inset = 0): THREE.Shape {
  const scale = isHero ? 1.22 : 1;
  if (shape === 'disc') {
    return circleShape(Math.max(0.1, 0.43 * scale - inset));
  }
  if (shape === 'arcade') {
    return circleShape(Math.max(0.1, 0.41 * scale - inset));
  }
  if (shape === 'capsule') {
    const w = Math.max(0.2, (isHero ? 1.18 : 0.96) - inset * 2);
    const h = Math.max(0.2, 0.66 * scale - inset * 2);
    return roundedRectShape(w, h, h / 2);
  }
  if (shape === 'block') {
    const size = Math.max(0.2, 0.8 * scale - inset * 2);
    return roundedRectShape(size, size, 0.045);
  }
  if (shape === 'octagon') {
    const size = Math.max(0.2, 0.86 * scale - inset * 2);
    return octagonShape(size, 0.32);
  }
  if (shape === 'diamond') {
    const size = Math.max(0.2, 0.98 * scale - inset * 2);
    return diamondCushionShape(size);
  }
  if (shape === 'minimalTile') {
    const size = Math.max(0.2, 0.84 * scale - inset * 2);
    return roundedRectShape(size, size, 0.1 * scale);
  }
  const baseSize = Math.max(0.2, 0.84 * scale - inset * 2);
  return roundedRectShape(baseSize, baseSize, 0.13 * scale);
}

export function getCapTopZ(shape: ButtonShape): number {
  switch (shape) {
    case 'minimalTile':
      return 0.19;
    case 'block':
      return 0.375;
    case 'disc':
      return 0.34;
    case 'arcade':
      return 0.365;
    case 'capsule':
      return 0.33;
    case 'octagon':
      return 0.35;
    case 'diamond':
      return 0.365;
    case 'keycap':
    default:
      return 0.355;
  }
}

export function createCapGeometry(shape: ButtonShape, isHero = false): THREE.BufferGeometry {
  const scale = isHero ? 1.22 : 1;

  if (shape === 'disc') {
    const geo = new THREE.ExtrudeGeometry(circleShape(0.43 * scale), {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 5,
      curveSegments: 48,
    });
    geo.translate(0, 0, -0.055);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'arcade') {
    const geo = new THREE.ExtrudeGeometry(circleShape(0.41 * scale), {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.065,
      bevelSegments: 7,
      curveSegments: 48,
    });
    // Taper crown smoothly for a tactile domed arcade plunger
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (z + 0.08) / 0.5));
      const taper = 1 - t * 0.11;
      pos.setX(i, pos.getX(i) * taper);
      pos.setY(i, pos.getY(i) * taper);
    }
    geo.translate(0, 0, -0.055);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'capsule') {
    const w = isHero ? 1.18 : 0.96;
    const h = 0.66 * scale;
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, h / 2), {
      depth: 0.33,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 5,
      curveSegments: 32,
    });
    geo.translate(0, 0, -0.06);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'block') {
    const size = 0.8 * scale;
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(size, size, 0.045), {
      depth: 0.375,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.024);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'octagon') {
    const size = 0.86 * scale;
    const geo = new THREE.ExtrudeGeometry(octagonShape(size, 0.32), {
      depth: 0.35,
      bevelEnabled: true,
      bevelThickness: 0.048,
      bevelSize: 0.042,
      bevelSegments: 2,
      curveSegments: 8,
    });
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (z + 0.048) / 0.45));
      const taper = 1 - t * 0.1;
      pos.setX(i, pos.getX(i) * taper);
      pos.setY(i, pos.getY(i) * taper);
    }
    geo.translate(0, 0, -0.048);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'diamond') {
    const size = 0.98 * scale;
    const geo = new THREE.ExtrudeGeometry(diamondCushionShape(size), {
      depth: 0.365,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.055,
      bevelSegments: 1,
      curveSegments: 8,
    });
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const t = Math.max(0, Math.min(1, (z + 0.065) / 0.5));
      const taper = 1 - t * 0.16;
      pos.setX(i, pos.getX(i) * taper);
      pos.setY(i, pos.getY(i) * taper);
    }
    geo.translate(0, 0, -0.065);
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'minimalTile') {
    const size = 0.84 * scale;
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(size, size, 0.1 * scale), {
      depth: 0.19,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 24,
    });
    geo.translate(0, 0, -0.022);
    geo.computeVertexNormals();
    return geo;
  }

  // Default: 'keycap' — sculpted PBT mechanical keycap with crisp top chamfer
  const baseSize = 0.84 * scale;
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(baseSize, baseSize, 0.13 * scale), {
    depth: 0.355,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 24,
  });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (z + 0.06) / 0.48));
    const taper = 1 - t * 0.13;
    pos.setX(i, pos.getX(i) * taper);
    pos.setY(i, pos.getY(i) * taper);
  }
  geo.translate(0, 0, -0.06);
  geo.computeVertexNormals();
  return geo;
}

export function createSocketGeometry(shape: ButtonShape, isHero = false): THREE.BufferGeometry {
  const outer = buildCapOutline(shape, isHero, -0.1);
  const innerShape = buildCapOutline(shape, isHero, 0.005);
  const pts = innerShape.getPoints(36).reverse();
  outer.holes.push(new THREE.Path(pts));

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 32,
  });
  geo.translate(0, 0, -0.22);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Precision shape-matched thin LED rim hugging the exact contour of the button socket.
 */
export function createRimGeometry(shape: ButtonShape, isHero = false): THREE.BufferGeometry {
  const outer = buildCapOutline(shape, isHero, -0.036);
  const innerShape = buildCapOutline(shape, isHero, 0.012);
  const pts = innerShape.getPoints(36).reverse();
  outer.holes.push(new THREE.Path(pts));

  const geo = new THREE.ShapeGeometry(outer, 32);
  geo.computeVertexNormals();
  return geo;
}

export function createChassisPlateGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.2
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(width, height, radius), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function extrudeGlyphShapes(shapes: THREE.Shape[], depth = 0.042): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 1,
    curveSegments: 24,
  });
  geo.computeVertexNormals();
  return geo;
}

function barShape(x: number, y: number, w: number, h: number, r = 0.012): THREE.Shape {
  const s = roundedRectShape(w, h, Math.min(r, w / 2, h / 2));
  const translated = new THREE.Shape();
  const pts = s.getPoints(12);
  if (pts.length > 0) {
    translated.moveTo(pts[0].x + x, pts[0].y + y);
    for (let i = 1; i < pts.length; i++) {
      translated.lineTo(pts[i].x + x, pts[i].y + y);
    }
    translated.closePath();
  }
  return translated;
}

function orientedSegmentShape(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number
): THREE.Shape {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (thickness / 2);
  const ny = (dx / len) * (thickness / 2);
  const s = new THREE.Shape();
  s.moveTo(x1 + nx, y1 + ny);
  s.lineTo(x2 + nx, y2 + ny);
  s.lineTo(x2 - nx, y2 - ny);
  s.lineTo(x1 - nx, y1 - ny);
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
      // Optically centered crisp play triangle
      const tri = triangleShape(-0.13, -0.2, 0.22, 0, -0.13, 0.2);
      return extrudeGlyphShapes([tri], 0.048);
    }
    case 'pause': {
      return extrudeGlyphShapes(
        [barShape(-0.105, 0, 0.095, 0.35, 0.018), barShape(0.105, 0, 0.095, 0.35, 0.018)],
        0.048
      );
    }
    case 'next': {
      const tri = triangleShape(-0.185, -0.165, 0.075, 0, -0.185, 0.165);
      const bar = barShape(0.145, 0, 0.068, 0.33, 0.014);
      return extrudeGlyphShapes([tri, bar], 0.044);
    }
    case 'prev': {
      const tri = triangleShape(0.185, -0.165, -0.075, 0, 0.185, 0.165);
      const bar = barShape(-0.145, 0, 0.068, 0.33, 0.014);
      return extrudeGlyphShapes([tri, bar], 0.044);
    }
    case 'shuffle': {
      // Crisp non-mushy shuffle: continuous ascending diagonal + split descending diagonal with clean bridge gap
      const t = 0.056;
      const asc = orientedSegmentShape(-0.19, -0.125, 0.13, 0.125, t);
      const descLeft = orientedSegmentShape(-0.19, 0.125, -0.055, 0.025, t);
      const descRight = orientedSegmentShape(0.035, -0.045, 0.13, -0.125, t);
      const headTop = triangleShape(0.085, 0.2, 0.225, 0.125, 0.115, 0.04);
      const headBot = triangleShape(0.085, -0.04, 0.225, -0.125, 0.115, -0.2);
      return extrudeGlyphShapes([asc, descLeft, descRight, headTop, headBot], 0.042);
    }
    case 'repeat': {
      // Crisp symmetric loop arrows with clean gaps so arrowheads read sharply
      const top = barShape(-0.02, 0.135, 0.26, 0.054, 0.012);
      const bot = barShape(0.02, -0.135, 0.26, 0.054, 0.012);
      const left = barShape(-0.155, 0.045, 0.054, 0.19, 0.012);
      const right = barShape(0.155, -0.045, 0.054, 0.19, 0.012);
      const headTop = triangleShape(0.09, 0.215, 0.22, 0.135, 0.09, 0.055);
      const headBot = triangleShape(-0.09, -0.055, -0.22, -0.135, -0.09, -0.215);
      return extrudeGlyphShapes([top, bot, left, right, headTop, headBot], 0.042);
    }
  }
}
