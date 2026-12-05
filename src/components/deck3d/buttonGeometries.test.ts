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
  createOrganicRimGeometry,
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

  it('produces 18 distinct 3D organic shape variants and matched rim geometries', () => {
    const variants = ['primary', 'alt1', 'alt2'] as const;
    const geos: import('three').BufferGeometry[] = [];
    for (const v of variants) {
      geos.push(
        createWaterSurfaceGeometry(true, v),
        createWaterBasinRimGeometry(true, v),
        createSmokeVortexGeometry(true, v),
        createCloudClusterGeometry(true, v),
        createInkTeardropGeometry(true, v),
        createJellyBlockGeometry(true, v),
        createPrismLensGeometry(true, v),
        createOrganicRimGeometry('water', v, true),
        createOrganicRimGeometry('jelly', v, true)
      );
    }

    const counts = new Set<number>();
    for (const g of geos) {
      g.computeBoundingBox();
      expect(g.attributes.position.count).toBeGreaterThan(20);
      counts.add(g.attributes.position.count);
      g.dispose();
    }
    expect(counts.size).toBeGreaterThanOrEqual(8);

    const smokeMat = createSmokeButtonShaderMaterial();
    expect(smokeMat.uniforms.uTime).toBeDefined();
    expect(smokeMat.uniforms.uPress).toBeDefined();
    smokeMat.dispose();
  });
});
