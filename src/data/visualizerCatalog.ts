import type { VisualizerStyle } from '../types/theme';

export interface VisualizerCatalogItem {
  id: VisualizerStyle;
  label: string;
  category: '2d' | '3d' | 'off';
  desc: string;
}

export const VISUALIZER_CATALOG: VisualizerCatalogItem[] = [
  { id: 'bars', label: 'Spektrum', category: '2d', desc: 'Çift tonlu 32 bant çubuklar' },
  { id: 'halo', label: 'Halo', category: '2d', desc: 'Dairesel ritim halkası' },
  { id: 'wave', label: 'Dalga', category: '2d', desc: 'Çift katmanlı sinüs dalgası' },
  { id: 'orbitRings', label: 'Ritim Halkası', category: '2d', desc: 'Eşmerkezli dönen arklar' },
  { id: 'ditherOled', label: 'Dither OLED', category: '2d', desc: 'Bayer noktalı retro ekran' },
  { id: 'kineticRibbon', label: 'Möbius Şeridi', category: '3d', desc: 'Parametrik 180° burkulmuş şerit' },
  { id: 'sculpture3d', label: '3D Ses Heykeli', category: '3d', desc: 'Deforme olan ikozahedron' },
  { id: 'gyroscope3d', label: 'Jiroskop', category: '3d', desc: '3 eksenli iç içe halkalar' },
  { id: 'kineticIris3d', label: 'Kinetik İris', category: '3d', desc: 'Açılıp kapanan metal diyafram' },
  { id: 'doubleHelix3d', label: 'Çift Sarmal', category: '3d', desc: 'Dolanmış DNA helisi & bağlar' },
  { id: 'crystalCluster3d', label: 'Kristal Kümesi', category: '3d', desc: 'Ayrılıp birleşen prizmalar' },
  { id: 'origamiFlower3d', label: 'Origami Çiçeği', category: '3d', desc: 'Katlanıp açılan keskin yapraklar' },
  { id: 'tensegrity3d', label: 'Tensegrity Heykeli', category: '3d', desc: 'Gergin çubuk & halat dengesi' },
  { id: 'lissajous3d', label: 'Lissajous Düğümü', category: '3d', desc: 'Parametrik uzay eğrisi borusu' },
  { id: 'helicoid3d', label: 'Helikoid Yelpaze', category: '3d', desc: 'Yükselen spiral yüzey' },
  { id: 'metaball3d', label: 'Metaball Organizması', category: '3d', desc: 'Birleşip ayrılan organik hacimler' },
  { id: 'waveDisc3d', label: 'Kinetik Dalga Diski', category: '3d', desc: 'Radyal hareketli dilim diski' },
  { id: 'off', label: 'Kapalı', category: 'off', desc: 'Görselleştirici kapalı' },
];

export const VIZ_CYCLE_LIST: VisualizerStyle[] = VISUALIZER_CATALOG.map((v) => v.id);

export const VIZ_LABELS_MAP: Record<VisualizerStyle, string> = Object.fromEntries(
  VISUALIZER_CATALOG.map((v) => [v.id, v.label])
) as Record<VisualizerStyle, string>;
