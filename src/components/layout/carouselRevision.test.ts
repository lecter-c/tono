import { describe, expect, it } from 'vitest';
import { getFlowPose, getRingPose, getRingCapacity, getCircularOffset } from './carouselGeometry';

describe('reference carousel geometry', () => {
  it('places the ring focus at the front bottom, larger and closer than the rear', () => {
    const front = getRingPose(0, 10, 1400, 320);
    const rear = getRingPose(5, 10, 1400, 320);
    expect(front.y).toBeGreaterThan(0);
    expect(rear.y).toBeLessThan(0);
    expect(front.z).toBeGreaterThan(rear.z);
    expect(front.scale).toBeGreaterThan(rear.scale);
    expect(front.x).toBeCloseTo(0);
  });
  it('moves through intermediate angles on the ellipse instead of straight-line tweening', () => {
    const a = getRingPose(0, 10, 1400, 320);
    const b = getRingPose(1, 10, 1400, 320);
    const mid = getRingPose(0.5, 10, 1400, 320);
    expect(mid.y).toBeGreaterThan((a.y + b.y) / 2);
    expect(mid.x).toBeGreaterThan((a.x + b.x) / 2);
    expect(getRingPose(10, 10, 1400, 320).x).toBeCloseTo(a.x);
  });
  it('shows more than eight cards when the stage has space, but limits narrow stages', () => {
    expect(getRingCapacity(1400, 30)).toBeGreaterThan(8);
    expect(getRingCapacity(1400, 30)).toBeLessThanOrEqual(12);
    expect(getRingCapacity(650, 30)).toBeLessThan(getRingCapacity(1400, 30));
    expect(getRingCapacity(1400, 3)).toBe(3);
  });
  it('changes the flow axis, not the typography, and mirrors side depth for every animation', () => {
    for (const animation of ['cascade', 'coverflow', 'orbit', 'flip', 'fan'] as const) {
      const top = getFlowPose(1, animation, 1680, 760, 'horizontal');
      const left = getFlowPose(1, animation, 300, 760, 'left');
      const right = getFlowPose(1, animation, 300, 760, 'right');
      expect(top.x).toBeGreaterThan(0);
      expect(left.y).toBeGreaterThan(0);
      expect(left.z).toBe(top.z);
      expect(left.scale).toBe(top.scale);
      expect(left.width).toBe(top.width);
      expect(left.x).toBeCloseTo(-right.x);
      expect(left.y).toBe(right.y);
      expect(left.rotateZ).toBeLessThan(30);
      expect(Math.abs(left.rotateX)).toBeGreaterThan(0);
    }
  });
  it('does not draw two cards in the same rear slot when more lists exist than ring slots', () => {
    const visible = Array.from({ length: 24 }, (_, i) => getRingPose(getCircularOffset(i, 0, 24), 10, 1400, 320)).filter(p => p.visible);
    expect(visible).toHaveLength(10);
  });
  it('spaces the shoulders along ellipse distance and keeps rear typography readable', () => {
    const frontShoulder = getRingPose(2, 10, 1342, 200);
    const rearShoulder = getRingPose(3, 10, 1342, 200);
    const rear = getRingPose(5, 10, 1342, 200);
    expect(Math.abs(frontShoulder.y - rearShoulder.y)).toBeGreaterThan(52);
    expect(rear.scale * 1150 / (1150 - rear.z)).toBeGreaterThan(0.68);
  });
  it('keeps projected ring card bounds inside narrow and wide stages', () => {
    for (const [width, height] of [[960, 150], [1342, 200], [1896, 400]]) {
      const slots = getRingCapacity(width, 30);
      for (let i = -slots / 2 + 0.1; i <= slots / 2; i += 0.2) {
        const p = getRingPose(i, slots, width, height);
        const projected = 1150 / (1150 - p.z);
        expect(Math.abs(p.x * projected) + p.width * p.scale * projected / 2).toBeLessThan(width / 2);
        expect(Math.abs(p.y * projected) + p.height * p.scale * projected / 2).toBeLessThan(height / 2 + 1);
      }
    }
  });
  it('normalizes multi-turn and fractional focus distances', () => {
    expect(getCircularOffset(0, 25, 11)).toBe(-3);
    expect(getCircularOffset(0, -25, 11)).toBe(3);
    expect(getCircularOffset(0, 11.5, 11)).toBe(-0.5);
  });
});
