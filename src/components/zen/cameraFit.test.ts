import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import { mobius3d } from 'three/examples/jsm/geometries/ParametricFunctions.js';
import { computeSafeCameraDistance } from './cameraFit';

describe('computeSafeCameraDistance', () => {
  it('keeps the Mobius strip inside NDC [-1, 1] across all aspect ratios and rotations', () => {
    const geo = new ParametricGeometry(mobius3d, 48, 12);
    geo.scale(0.62, 0.62, 0.62);
    geo.computeBoundingSphere();
    const radius = geo.boundingSphere!.radius;

    const aspects = [512 / 110, 512 / 210, 320 / 210, 260 / 280];
    const rotations = [
      new THREE.Euler(0.34, 0, 0),
      new THREE.Euler(0.34, Math.PI / 2, 0),
      new THREE.Euler(Math.PI / 2, 0.4, 0.2),
    ];

    for (const aspect of aspects) {
      const dist = computeSafeCameraDistance(radius, 36, aspect, 1.09, 1.16);
      const cam = new THREE.PerspectiveCamera(36, aspect, 0.1, 100);
      cam.position.set(0, 0, dist);
      cam.updateMatrixWorld();

      for (const rot of rotations) {
        const mat = new THREE.Matrix4().makeRotationFromEuler(rot);
        const v = new THREE.Vector3();
        for (let i = 0; i < geo.attributes.position.count; i++) {
          v.fromBufferAttribute(geo.attributes.position, i)
            .multiplyScalar(1.09)
            .applyMatrix4(mat)
            .project(cam);
          expect(Math.abs(v.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(v.y)).toBeLessThanOrEqual(1);
        }
      }
    }
    geo.dispose();
  });

  it('keeps Sculpture3D inside NDC [-1, 1] across ultrawide, square, and narrow aspect ratios at max rhythm expansion', () => {
    const aspects = [21 / 9, 16 / 9, 1, 3 / 4];
    const dists = aspects.map((a) => computeSafeCameraDistance(1.28, 38, a, 1.42, 1.18));
    dists.forEach((d, idx) => {
      const cam = new THREE.PerspectiveCamera(38, aspects[idx], 0.1, 100);
      cam.position.set(0, 0, d);
      cam.updateMatrixWorld();
      const maxExtent = 1.28 * 1.42;
      const top = new THREE.Vector3(0, maxExtent, 0).project(cam);
      const right = new THREE.Vector3(maxExtent, 0, 0).project(cam);
      expect(Math.abs(top.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(right.x)).toBeLessThanOrEqual(1);
    });
  });
});
