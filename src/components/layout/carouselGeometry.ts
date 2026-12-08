import type { CarouselAnimation } from '../../types/theme';

export function getCircularOffset(index: number, focusedIndex: number, count: number): number {
  if (count <= 0) return 0;
  let diff = ((index - focusedIndex) % count + count) % count;
  if (diff > count / 2) diff -= count;
  return diff;
}

export interface CarouselPose {
  x: number; y: number; z: number;
  rotateX: number; rotateY: number; rotateZ: number;
  scale: number; opacity: number;
  width: number; height: number; visible: boolean;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const ellipseTables = new Map<string, number[]>();

function ellipseAngle(offset: number, slots: number, radiusX: number, radiusY: number): number {
  const key = `${radiusX.toFixed(1)}:${radiusY.toFixed(1)}`;
  let distances = ellipseTables.get(key);
  const samples = 256;
  if (!distances) {
    distances = [0];
    for (let i = 1; i <= samples; i++) {
      const angle = (i - 0.5) * Math.PI * 2 / samples;
      const speed = Math.hypot(radiusX * Math.cos(angle), radiusY * Math.sin(angle));
      distances.push(distances[i - 1] + speed);
    }
    if (ellipseTables.size >= 12) ellipseTables.clear();
    ellipseTables.set(key, distances);
  }
  const phase = ((offset / Math.max(1, slots)) % 1 + 1) % 1;
  const target = phase * distances[samples];
  let i = 1;
  while (i < samples && distances[i] < target) i++;
  const fraction = (target - distances[i - 1]) / Math.max(0.001, distances[i] - distances[i - 1]);
  return (i - 1 + fraction) * Math.PI * 2 / samples;
}

export function getRingCapacity(width: number, count: number): number {
  const capacity = clamp(Math.floor(width / 125 / 2) * 2, 6, 12);
  return Math.max(1, Math.min(count, capacity));
}

/** A shallow ellipse with a front hero, not a top-down circle. Fractional
 * offsets are used during motion so cards follow the orbit at every frame. */
export function getRingPose(offset: number, slots: number, width: number, height: number): CarouselPose {
  const cardWidth = clamp(width * 0.16, 174, 244);
  const cardHeight = clamp(height * 0.29, 74, 92);
  const radiusX = Math.max(0, width / 2 - cardWidth * 0.54 - 24);
  const radiusY = clamp((height - cardHeight - 32) / 2, 12, Math.min(86, height * 0.25));
  const angle = ellipseAngle(offset, slots, radiusX, radiusY);
  const depth = (Math.cos(angle) + 1) / 2;
  return {
    x: Math.sin(angle) * radiusX, y: Math.cos(angle) * radiusY,
    z: -80 * (1 - depth), scale: 0.74 + depth * 0.26,
    rotateX: 0, rotateY: -Math.sin(angle) * 16, rotateZ: 0,
    opacity: 0.48 + depth * 0.52, width: cardWidth, height: cardHeight,
    visible: offset > -slots / 2 + 0.000001 && offset <= slots / 2 + 0.000001,
  };
}

/** Same flow in three orientations; card text is never rotated by 90deg. */
export function getFlowPose(offset: number, animation: CarouselAnimation, width: number, height: number, axis: 'horizontal' | 'left' | 'right'): CarouselPose {
  const abs = Math.abs(offset), sign = Math.sign(offset);
  const vertical = axis !== 'horizontal';
  const cardWidth = clamp((vertical ? width : width / 5.6) * 0.78, 172, 230);
  const cardHeight = clamp(cardWidth * 0.43, 74, 94);
  const scale = Math.max(0.44, 1 - abs * 0.14);
  const mainLength = vertical ? height : width;
  const step = Math.min(vertical ? cardHeight + 20 : cardWidth * 0.86, (mainLength - (vertical ? cardHeight : cardWidth)) / 6.4);
  let along = offset * Math.max(38, step);
  let cross = -abs * (animation === 'fan' ? 15 : 7);
  const z = -abs * (animation === 'coverflow' ? 45 : 32);
  let tilt = -sign * Math.min(58, abs * (animation === 'coverflow' ? 35 : 14));
  if (animation === 'orbit') {
    along = Math.sin(offset * 0.32) * Math.max(0, mainLength / 2 - 24);
    cross = -Math.abs(Math.sin(offset * 0.32)) * 28;
  }
  if (animation === 'flip') tilt = -sign * Math.min(55, 20 + abs * 10);
  return {
    x: vertical ? cross * (axis === 'right' ? -1 : 1) : along,
    y: vertical ? along : cross, z,
    rotateX: vertical ? -tilt : animation === 'flip' ? Math.min(24, abs * 8) : 0,
    rotateY: vertical ? 0 : tilt,
    rotateZ: animation === 'fan' ? sign * Math.min(18, abs * 4) * (axis === 'right' ? -1 : 1) : 0,
    scale, opacity: clamp(1 - abs * 0.14, 0, 1),
    width: cardWidth, height: cardHeight, visible: abs < 4.7,
  };
}

/** Sahne (ring) modu: 'orbit' elips yörüngesini, diğer animasyonlar 3B akış pozlarını kullanır. */
export function getStagePose(offset: number, animation: CarouselAnimation, slots: number, width: number, height: number): CarouselPose {
  return animation === 'orbit'
    ? getRingPose(offset, slots, width, height)
    : getFlowPose(offset, animation, width, height, 'horizontal');
}

export function poseStyle(pose: CarouselPose) {
  return {
    width: pose.width, height: pose.height,
    transform: `translate(-50%, -50%) translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, ${pose.z.toFixed(2)}px) rotateX(${pose.rotateX.toFixed(2)}deg) rotateY(${pose.rotateY.toFixed(2)}deg) rotateZ(${pose.rotateZ.toFixed(2)}deg) scale(${pose.scale.toFixed(4)})`,
    opacity: pose.visible ? pose.opacity : 0,
    zIndex: Math.round(1000 + pose.z),
  };
}
