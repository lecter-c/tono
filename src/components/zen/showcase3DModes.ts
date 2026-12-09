import type { VisualizerStyle } from '../../types/theme';

export type Showcase3DMode =
  | 'gyroscope3d'
  | 'kineticIris3d'
  | 'doubleHelix3d'
  | 'crystalCluster3d'
  | 'origamiFlower3d'
  | 'tensegrity3d'
  | 'lissajous3d'
  | 'helicoid3d'
  | 'metaball3d'
  | 'waveDisc3d';

export const SHOWCASE_3D_MODES = new Set<VisualizerStyle>([
  'gyroscope3d',
  'kineticIris3d',
  'doubleHelix3d',
  'crystalCluster3d',
  'origamiFlower3d',
  'tensegrity3d',
  'lissajous3d',
  'helicoid3d',
  'metaball3d',
  'waveDisc3d',
]);
