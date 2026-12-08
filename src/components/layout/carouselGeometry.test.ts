import { describe, it, expect } from 'vitest';
import { getRingPose, getStagePose, poseStyle } from './carouselGeometry';

describe('getStagePose', () => {
  it('uses the ring ellipse for orbit', () => {
    expect(getStagePose(1, 'orbit', 8, 1200, 320)).toEqual(getRingPose(1, 8, 1200, 320));
  });

  it('gives coverflow, fan and orbit distinct transforms off-center', () => {
    const t = (a: 'coverflow' | 'fan' | 'orbit') => poseStyle(getStagePose(1, a, 8, 1200, 320)).transform;
    expect(t('coverflow')).not.toBe(t('fan'));
    expect(t('coverflow')).not.toBe(t('orbit'));
    expect(t('fan')).not.toBe(t('orbit'));
  });
});
