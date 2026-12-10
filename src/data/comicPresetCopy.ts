import type { FontPairId, PaperBackgroundMode, ShellDesign } from '../types/theme';
import type { PrintFamily } from './comicPresetConvert';

/**
 * Eski hazır temaların çizgi roman karşılığı: yeni ad (tanınır kalır), baskı ailesi ve kısa açıklama.
 * Kabuk (`shell`) yalnız GECE ailesinde kullanılır; diğer aileler kabuğu kendileri belirler.
 */
export interface ComicPresetCopy {
  name: string;
  shell: ShellDesign;
  tagline: string;
  /** Baskı ailesi (bkz. PRINT_FAMILIES): ton, zemin, doku, köşe, çizgi, yoğunluk, yazı, ilerleme çubuğu, rulo animasyonu. */
  family: PrintFamily;
  /** Temaya özel zemin; yüzeyler verilmezse türetilir (kâğıtta beyaza %60/%30, gecede kreme %8/%14). */
  bg?: { bg: string; surface?: string; surfaceElevated?: string };
  /** Temaya özel çizgi/metin/muted renkleri (ailenin değerlerini ezer). */
  lines?: { border: string; text: string; muted: string };
  backgroundMode?: PaperBackgroundMode;
  fontPair?: FontPairId;
}

/** Anahtar = eski preset kimliği (korunur: favoriler, son kullanılanlar ve otomatik tema bunlara bağlı). */
export const COMIC_PRESET_COPY: Readonly<Record<string, ComicPresetCopy>> = {
  'tono-graphite': {
    name: 'Grafit Fanzin',
    shell: 'hardware',
    family: 'GECE',
    bg: { bg: '#1C1B19' },
    backgroundMode: 'halftoneDrift',
    tagline: 'Kurşun kalemle taranmış gece sayfası.',
  },
  'tono-oled': {
    name: 'OLED Siyah Baskı',
    shell: 'tactical',
    family: 'NEGATIF',
    tagline: 'Mürekkep kadar siyah, kenarlar krem çizgili.',
  },
  'tono-paper': {
    name: 'Kâğıt Fanzin',
    shell: 'editorial',
    family: 'GAZETE',
    tagline: 'Ham gazete kâğıdı, tek renk kırmızı mürekkep.',
  },
  'tono-contrast': {
    name: 'Yüksek Kontrast Afiş',
    shell: 'hardware',
    family: 'AFIS',
    bg: { bg: '#FFD23F' },
    tagline: 'Kalın çerçeve, düz renk: uzaktan okunan afiş.',
  },
  'tono-amber': {
    name: 'Kehribar Baskı',
    shell: 'spatial',
    family: 'KARA_KRAFT',
    tagline: 'Koyu kraft karton, sıcak mürekkep, kesik köşeler.',
  },
  'hyprland-void': {
    name: 'Kara Sayfa Zini',
    shell: 'tactical',
    family: 'GECE',
    bg: { bg: '#141B2B' },
    backgroundMode: 'speedLines',
    tagline: 'Lacivert sayfada hız çizgileri, sert kenarlar.',
  },
  'hyprland-glass': {
    name: 'Şeffaf Asetat',
    shell: 'spatial',
    family: 'RISO',
    bg: { bg: '#CFE3F5' },
    tagline: 'Asetat üstüne mavi tramlı ofset baskı.',
  },
  'catppuccin-mocha': {
    name: 'Mocha Fanzin',
    shell: 'editorial',
    family: 'GECE',
    bg: { bg: '#2A1F1A' },
    tagline: 'Kahve lekeli gece sayfası, mavi mürekkep, pembe balon.',
  },
  'phosphor-mono': {
    name: 'Yeşil Tarama Baskısı',
    shell: 'tactical',
    family: 'SIYANOTIP',
    bg: { bg: '#0F2A1C', surface: '#15382A', surfaceElevated: '#1C4535' },
    lines: { border: '#DDF3E6', text: '#DDF3E6', muted: '#9CC3AE' },
    tagline: 'Yeşil mürekkep, satır satır dizilmiş terminal fanzini.',
  },
  'tokyo-night-grid': {
    name: 'Gece Şehri Mangası',
    shell: 'tactical',
    family: 'GECE_MANGA',
    tagline: 'Gece şehri: ızgara paneller, tek çizgi mavi.',
  },
  'alabaster-clean': {
    name: 'Alabaster Gazete',
    shell: 'editorial',
    family: 'GAZETE',
    bg: { bg: '#F1EEE6' },
    backgroundMode: 'paper',
    tagline: 'Beyaza yakın kâğıt, kırmızı başlık, boş yer bol.',
  },
  'cyber-neon': {
    name: 'Fosforlu Afiş',
    shell: 'spatial',
    family: 'AFIS',
    bg: { bg: '#F68AAD' },
    tagline: 'Floresan mürekkep: sokak afişi pembesi bağırıyor.',
  },
  'minimal-brutalist': {
    name: 'Obsidyen Kesim Baskı',
    shell: 'hardware',
    family: 'FOTOKOPI',
    tagline: 'Fotokopiden çıkmış siyah-beyaz sayfa, sert kenarlar.',
  },
  'abyssal-water': {
    name: 'Abyssal Water Baskı',
    shell: 'spatial',
    family: 'SIYANOTIP',
    tagline: 'Mavi kopya kâğıdı, beyaz teknik çizgi.',
  },
  'velvet-smoke': {
    name: 'Velvet Smoke Zine',
    shell: 'editorial',
    family: 'GECE_MANGA',
    bg: { bg: '#2E2C2A' },
    tagline: 'Duman gri sayfa, mavi mürekkep, sarı kenar notu.',
  },
  'nimbus-cloud': {
    name: 'Nimbus Cloud Gazete',
    shell: 'editorial',
    family: 'GAZETE',
    bg: { bg: '#DDE5EA' },
    tagline: 'Soluk mavi kâğıt, mavi başlıklar.',
  },
  'sumi-ink': {
    name: 'Sumi-e Mürekkep',
    shell: 'tactical',
    family: 'MANGA',
    tagline: 'Fırça siyahı, mühür gibi tek pembe vurgu.',
  },
  'yuzu-jelly': {
    name: 'Yuzu Jelly Pano',
    shell: 'spatial',
    family: 'SERIGRAF',
    bg: { bg: '#1B2A4A' },
    tagline: 'Limon sarısı çıkartma, gece mavisi arka sayfa.',
  },
  'braun-studio': {
    name: 'Braun Atelier Matbaa',
    shell: 'hardware',
    family: 'KRAFT',
    tagline: 'Kraft ambalaj kâğıdı, kesik köşeler, işaret mürekkebi.',
  },
  'brass-monolith': {
    name: 'Brass Monolith Baskı',
    shell: 'hardware',
    family: 'SERIGRAF',
    bg: { bg: '#3B2A12' },
    tagline: 'Koyu bronz sayfada pirinç tonlu ekran baskısı.',
  },
  'chrome-mirage': {
    name: 'Chrome Mirage Afiş',
    shell: 'tactical',
    family: 'MANGA',
    bg: { bg: '#D9D9D4' },
    tagline: 'Gri kâğıt, hız çizgileri, tek renk mürekkep.',
  },
  'nordic-carbon': {
    name: 'Nordic Carbon Fanzin',
    shell: 'editorial',
    family: 'GECE',
    bg: { bg: '#13221A' },
    tagline: 'Koyu yeşil sayfa, soğuk baskı, krem çizgi.',
  },
  'rose-arcade': {
    name: 'Sakura Arcade Zine',
    shell: 'spatial',
    family: 'RISO',
    bg: { bg: '#E2D6EE' },
    tagline: 'Lavanta kâğıda risograf mürekkebi, salon makinesi tadında.',
  },
  'petrol-copper': {
    name: 'Petrol Copper Baskı',
    shell: 'hardware',
    family: 'SERIGRAF',
    bg: { bg: '#0F2629' },
    tagline: 'Petrol rengi zemin, bakır kırmızısı vurgu.',
  },
  'porcelain-signal': {
    name: 'Porcelain Signal Pano',
    shell: 'editorial',
    family: 'MANGA',
    bg: { bg: '#EEF1F2' },
    tagline: 'Porselen beyazı kâğıt, mavi baskı işareti.',
  },
  'graphite-pearl': {
    name: 'Graphite Pearl Zine',
    shell: 'tactical',
    family: 'NEGATIF',
    bg: { bg: '#121212' },
    tagline: 'Grafit sayfa, inci rengi çizgi; tek sarı nokta.',
  },
  'opal-nocturne': {
    name: 'Opal Nocturne Baskı',
    shell: 'spatial',
    family: 'GECE',
    bg: { bg: '#191A33' },
    tagline: 'Gece yarısı sayfası, mavi ve yeşil kenar şeritleri.',
  },
  'glacial-prism': {
    name: 'Buz Mavisi Afiş',
    shell: 'tactical',
    family: 'FOTOKOPI',
    bg: { bg: '#DCEAF3' },
    tagline: 'Buz mavisi kâğıt, siyah kalın çerçeve.',
  },
  'champagne-haze': {
    name: 'Champagne Haze Zine',
    shell: 'editorial',
    family: 'KRAFT',
    bg: { bg: '#E3CFA4' },
    tagline: 'Şampanya rengi kraft kâğıt, kesik köşeler.',
  },
  'matcha-mist': {
    name: 'Matcha Mist Fanzin',
    shell: 'spatial',
    family: 'RISO',
    bg: { bg: '#CDEBD9' },
    tagline: 'Çay yeşili kâğıt, yumuşak risograf baskı.',
  },
  'lotus-milk': {
    name: 'Lotus Milk Zine',
    shell: 'editorial',
    family: 'RISO',
    bg: { bg: '#F6CFDA' },
    tagline: 'Süt pembesi kâğıt, yumuşak risograf baskı.',
  },
  'deep-reef': {
    name: 'Deep Reef Baskı',
    shell: 'hardware',
    family: 'SIYANOTIP',
    bg: { bg: '#0F3B3A' },
    tagline: 'Koyu deniz yeşili mavi kopya, beyaz çizgi.',
  },
  'ultraviolet-ink': {
    name: 'Ultraviolet Ink Zine',
    shell: 'tactical',
    family: 'SERIGRAF',
    bg: { bg: '#2A1840' },
    tagline: 'Koyu mor sayfada ekran baskısı, canlı mürekkep.',
  },
  'solar-clay': {
    name: 'Solar Clay Baskı',
    shell: 'hardware',
    family: 'KARA_KRAFT',
    bg: { bg: '#4A2419' },
    tagline: 'Kil rengi gece, sarı mürekkep, pembe not.',
  },
  'binary-lime': {
    name: 'Binary Lime Afiş',
    shell: 'tactical',
    family: 'GECE_MANGA',
    bg: { bg: '#161616' },
    fontPair: 'terminal',
    tagline: 'Siyah sayfa, limon sarısı: ikili kod afişi.',
  },
};
