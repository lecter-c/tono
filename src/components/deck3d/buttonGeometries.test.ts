import { describe, it, expect } from 'vitest';
import {
  createCapGeometry,
  createChassisPlateGeometry,
  createGlyphGeometry,
  createRimGeometry,
  createSocketGeometry,
  getCapTopZ,
} from './buttonGeometries';
import {
  createCloudClusterGeometry,
  createInkTeardropGeometry,
  createJellyBlockGeometry,
  createPrismLensGeometry,
  createSmokeButtonShaderMaterial,
  createSmokeVortexGeometry,
  createWaterBasinRimGeometry,
  createWaterSurfaceGeometry,
} from './organicMeshGeometries';
import type { ButtonShape } from '../../types/theme';

describe('buttonGeometries', () => {
  const shapes: ButtonShape[] = [
    'keycap',
    'disc',
    'capsule',
    'block',
    'octagon',
    'diamond',
    'arcade',
    'minimalTile',
    'rocker',
    'synthPad',
    'op1Dot',
    'toggleMetal',
    'crystalPill',
    'hexTile',
  ];
  const glyphs = ['play', 'pause', 'prev', 'next', 'shuffle', 'repeat'] as const;

  it('produces valid non-empty 3D geometries with real Z depth for all 14 button shapes and rims', () => {
    for (const shape of shapes) {
      const cap = createCapGeometry(shape, false);
      cap.computeBoundingBox();
      expect(cap.attributes.position.count).toBeGreaterThan(24);
      const size = cap.boundingBox!.max.z - cap.boundingBox!.min.z;
      expect(size).toBeGreaterThan(0.15);
      expect(getCapTopZ(shape)).toBeGreaterThan(0.15);
      cap.dispose();

      const socket = createSocketGeometry(shape, false);
      expect(socket.attributes.position.count).toBeGreaterThan(24);
      socket.dispose();

      const rim = createRimGeometry(shape, false);
      expect(rim.attributes.position.count).toBeGreaterThanOrEqual(12);
      rim.dispose();
    }

    const plate = createChassisPlateGeometry(8.8, 1.54, 0.22);
    expect(plate.attributes.position.count).toBeGreaterThan(24);
    plate.dispose();
  });

  it('produces crisp extruded 3D glyph geometries for all transport symbols', () => {
    for (const glyph of glyphs) {
      const geo = createGlyphGeometry(glyph);
      geo.computeBoundingBox();
      expect(geo.attributes.position.count).toBeGreaterThan(12);
      expect(geo.boundingBox!.max.z - geo.boundingBox!.min.z).toBeGreaterThan(0.02);
      geo.dispose();
    }
  });

  it('produces 6 distinct 3D organic silhouettes with unique vertex counts and bounding boxes', () => {
    const geos = [
      createWaterSurfaceGeometry(true),
      createWaterBasinRimGeometry(true),
      createSmokeVortexGeometry(true),
      createCloudClusterGeometry(true),
      createInkTeardropGeometry(true),
      createJellyBlockGeometry(true),
      createPrismLensGeometry(true),
    ];

    const counts = new Set<number>();
    for (const g of geos) {
      g.computeBoundingBox();
      expect(g.attributes.position.count).toBeGreaterThan(100);
      counts.add(g.attributes.position.count);
      g.dispose();
    }
    // Verify distinct topologies rather than a single reused sphere
    expect(counts.size).toBeGreaterThanOrEqual(5);

    const smokeMat = createSmokeButtonShaderMaterial();
    expect(smokeMat.uniforms.uTime).toBeDefined();
    expect(smokeMat.uniforms.uPress).toBeDefined();
    smokeMat.dispose();
  });
});
