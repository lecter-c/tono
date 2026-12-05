import { describe, it, expect } from 'vitest';
import { createCapGeometry, createSocketGeometry, createGlyphGeometry } from './buttonGeometries';
import type { ButtonShape } from '../../types/theme';

describe('buttonGeometries', () => {
  const shapes: ButtonShape[] = ['keycap', 'disc', 'capsule', 'block'];
  const glyphs = ['play', 'pause', 'prev', 'next', 'shuffle', 'repeat'] as const;

  it('produces valid non-empty 3D geometries with real Z depth for all button shapes', () => {
    for (const shape of shapes) {
      const cap = createCapGeometry(shape, false);
      cap.computeBoundingBox();
      expect(cap.attributes.position.count).toBeGreaterThan(24);
      const size = cap.boundingBox!.max.z - cap.boundingBox!.min.z;
      expect(size).toBeGreaterThan(0.15);
      cap.dispose();

      const socket = createSocketGeometry(shape, false);
      expect(socket.attributes.position.count).toBeGreaterThan(24);
      socket.dispose();
    }
  });

  it('produces extruded 3D glyph geometries for all transport symbols', () => {
    for (const glyph of glyphs) {
      const geo = createGlyphGeometry(glyph);
      geo.computeBoundingBox();
      expect(geo.attributes.position.count).toBeGreaterThan(12);
      expect(geo.boundingBox!.max.z - geo.boundingBox!.min.z).toBeGreaterThan(0.02);
      geo.dispose();
    }
  });
});
