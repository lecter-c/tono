import type {
  OrganicFamilyKey,
  OrganicShapeVariant,
  OrganicSurfaceVariant,
  RimStyle,
} from '../../types/theme';

export const FAMILY_LABELS: Record<
  OrganicFamilyKey,
  {
    shapes: Array<{ value: OrganicShapeVariant; label: string }>;
    surfaces: Array<{ value: OrganicSurfaceVariant; label: string }>;
  }
> = {
  water: {
    shapes: [
      { value: 'primary', label: 'Açık Çanak' },
      { value: 'alt1', label: 'Derin Damla' },
      { value: 'alt2', label: 'Kare Havuz' },
    ],
    surfaces: [
      { value: 'pure', label: 'Berrak Su' },
      { value: 'tinted', label: 'Renkli Sıvı' },
      { value: 'frosted', label: 'Sütlü Sıvı' },
    ],
  },
  smoke: {
    shapes: [
      { value: 'primary', label: 'Açık Girdap' },
      { value: 'alt1', label: 'Duman Sütunu' },
      { value: 'alt2', label: 'Sis Kapsülü' },
    ],
    surfaces: [
      { value: 'pure', label: 'İnce Buhar' },
      { value: 'tinted', label: 'Yoğun Duman' },
      { value: 'frosted', label: 'Közlü Duman' },
    ],
  },
  cloud: {
    shapes: [
      { value: 'primary', label: 'Bulut Yastığı' },
      { value: 'alt1', label: 'Kabarık Kümülüs' },
      { value: 'alt2', label: 'Uzun Kapsül' },
    ],
    surfaces: [
      { value: 'pure', label: 'Pamuksu Mat' },
      { value: 'tinted', label: 'Yarı Saydam Sis' },
      { value: 'frosted', label: 'Sedefli Bulut' },
    ],
  },
  ink: {
    shapes: [
      { value: 'primary', label: 'Eğik Damla' },
      { value: 'alt1', label: 'Yayılan Leke' },
      { value: 'alt2', label: 'Kuyruklu Kapsül' },
    ],
    surfaces: [
      { value: 'pure', label: 'Siyah Lake' },
      { value: 'tinted', label: 'Renkli Mürekkep' },
      { value: 'frosted', label: 'Metalik Mürekkep' },
    ],
  },
  jelly: {
    shapes: [
      { value: 'primary', label: 'Kalın Jel Küp' },
      { value: 'alt1', label: 'Yuvarlak Puding' },
      { value: 'alt2', label: 'Jel Kapsül' },
    ],
    surfaces: [
      { value: 'pure', label: 'Şeffaf Jel' },
      { value: 'tinted', label: 'Opak Silikon' },
      { value: 'frosted', label: 'Buzlu Jel' },
    ],
  },
  liquidGlass: {
    shapes: [
      { value: 'primary', label: 'Pahlı Prizma' },
      { value: 'alt1', label: 'Bombeli Mercek' },
      { value: 'alt2', label: 'Kesimli Kristal' },
    ],
    surfaces: [
      { value: 'pure', label: 'Berrak Cam' },
      { value: 'tinted', label: 'Füme Cam' },
      { value: 'frosted', label: 'Buzlu Cam' },
    ],
  },
};

export const ORGANIC_RIM_OPTIONS: Array<{ value: RimStyle; label: string }> = [
  { value: 'none', label: 'Sade' },
  { value: 'thin', label: 'İnce Hat' },
  { value: 'underlight', label: 'Alt Işık' },
  { value: 'dualGlow', label: 'Çift Ton' },
];
