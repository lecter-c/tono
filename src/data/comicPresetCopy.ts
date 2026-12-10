import type { ShellDesign } from '../types/theme';

/** Eski hazır temaların çizgi roman karşılığı: yeni ad (tanınır kalır), kabuk ve kısa açıklama. */
export interface ComicPresetCopy {
  name: string;
  shell: ShellDesign;
  tagline: string;
}

/** Anahtar = eski preset kimliği (korunur: favoriler, son kullanılanlar ve otomatik tema bunlara bağlı). */
export const COMIC_PRESET_COPY: Readonly<Record<string, ComicPresetCopy>> = {
  'tono-graphite': { name: 'Grafit Fanzin', shell: 'hardware', tagline: 'Kurşun kalemle taranmış gece sayfası.' },
  'tono-oled': { name: 'OLED Siyah Baskı', shell: 'tactical', tagline: 'Mürekkep kadar siyah, kenarlar krem çizgili.' },
  'tono-paper': { name: 'Kâğıt Fanzin', shell: 'editorial', tagline: 'Ham gazete kâğıdı, tek renk kırmızı mürekkep.' },
  'tono-contrast': { name: 'Yüksek Kontrast Afiş', shell: 'hardware', tagline: 'Kalın çerçeve, düz renk: uzaktan okunan afiş.' },
  'tono-amber': { name: 'Kehribar Baskı', shell: 'spatial', tagline: 'Sarı mürekkeple basılmış sıcak gece sayfası.' },

  'hyprland-void': { name: 'Kara Sayfa Zini', shell: 'tactical', tagline: 'Kapkara sayfada mavi mürekkep ve sert kenarlar.' },
  'hyprland-glass': { name: 'Şeffaf Asetat', shell: 'spatial', tagline: 'Asetat üstüne mavi tramlı ofset baskı.' },
  'catppuccin-mocha': { name: 'Mocha Fanzin', shell: 'editorial', tagline: 'Kahve lekeli gece sayfası, mavi mürekkep, pembe balon.' },
  'phosphor-mono': { name: 'Yeşil Tarama Baskısı', shell: 'tactical', tagline: 'Yeşil mürekkep, satır satır dizilmiş terminal fanzini.' },
  'tokyo-night-grid': { name: 'Gece Şehri Mangası', shell: 'tactical', tagline: 'Gece şehri: ızgara paneller, tek çizgi mavi.' },
  'alabaster-clean': { name: 'Alabaster Gazete', shell: 'editorial', tagline: 'Beyaza yakın kâğıt, kırmızı başlık, boş yer bol.' },
  'cyber-neon': { name: 'Fosforlu Afiş', shell: 'spatial', tagline: 'Floresan mürekkep: sokak afişi pembesi bağırıyor.' },
  'minimal-brutalist': { name: 'Obsidyen Kesim Baskı', shell: 'hardware', tagline: 'Siyah sayfa, sarı vurgu, kesme kenarlar.' },
  'abyssal-water': { name: 'Abyssal Water Baskı', shell: 'spatial', tagline: 'Derin mavi mürekkep, dalga dalga tram.' },
  'velvet-smoke': { name: 'Velvet Smoke Zine', shell: 'editorial', tagline: 'Duman gri sayfa, mavi mürekkep, sarı kenar notu.' },
  'nimbus-cloud': { name: 'Nimbus Cloud Gazete', shell: 'editorial', tagline: 'Soluk mavi kâğıt, mavi başlıklar.' },
  'sumi-ink': { name: 'Sumi-e Mürekkep', shell: 'tactical', tagline: 'Fırça siyahı, mühür gibi tek pembe vurgu.' },
  'yuzu-jelly': { name: 'Yuzu Jelly Pano', shell: 'spatial', tagline: 'Limon sarısı çıkartma, gece mavisi arka sayfa.' },
  'braun-studio': { name: 'Braun Atelier Matbaa', shell: 'hardware', tagline: 'Atölye kömürü, kırmızı işaret mürekkebi.' },
  'brass-monolith': { name: 'Brass Monolith Baskı', shell: 'hardware', tagline: 'Pirinç sarısı çerçeve, kara blok sayfa.' },
  'chrome-mirage': { name: 'Chrome Mirage Afiş', shell: 'tactical', tagline: 'Gri tonlar, tek sarı şerit: kontrast afişi.' },
  'nordic-carbon': { name: 'Nordic Carbon Fanzin', shell: 'editorial', tagline: 'Kömür sayfa, yeşil mürekkep, soğuk baskı.' },
  'rose-arcade': { name: 'Sakura Arcade Zine', shell: 'spatial', tagline: 'Pembe çıkartmalar, salon makinesi tadında.' },
  'petrol-copper': { name: 'Petrol Copper Baskı', shell: 'hardware', tagline: 'Petrol rengi zemin, bakır kırmızısı vurgu.' },
  'porcelain-signal': { name: 'Porcelain Signal Pano', shell: 'editorial', tagline: 'Porselen beyazı kâğıt, mavi baskı işareti.' },
  'graphite-pearl': { name: 'Graphite Pearl Zine', shell: 'tactical', tagline: 'Grafit sayfa, inci rengi çizgi; tek sarı nokta.' },
  'opal-nocturne': { name: 'Opal Nocturne Baskı', shell: 'spatial', tagline: 'Gece yarısı sayfası, mavi ve yeşil kenar şeritleri.' },
  'glacial-prism': { name: 'Buz Mavisi Afiş', shell: 'tactical', tagline: 'Buz mavisi kâğıt, siyah kalın çerçeve.' },
  'champagne-haze': { name: 'Champagne Haze Zine', shell: 'editorial', tagline: 'Şampanya lekeli gece sayfası, sarı vurgu.' },
  'matcha-mist': { name: 'Matcha Mist Fanzin', shell: 'spatial', tagline: 'Çay yeşili kâğıt, elle kesilmiş kenarlar.' },
  'lotus-milk': { name: 'Lotus Milk Zine', shell: 'editorial', tagline: 'Süt pembesi kâğıt, koyu pembe mürekkep.' },
  'deep-reef': { name: 'Deep Reef Baskı', shell: 'hardware', tagline: 'Mercan kayalığı gecesi, yeşil mürekkep, pembe not.' },
  'ultraviolet-ink': { name: 'Ultraviolet Ink Zine', shell: 'tactical', tagline: 'Mor mürekkep pembeye dönüştü; sayfa kara kaldı.' },
  'solar-clay': { name: 'Solar Clay Baskı', shell: 'hardware', tagline: 'Kil rengi gece, sarı mürekkep, pembe not.' },
  'binary-lime': { name: 'Binary Lime Afiş', shell: 'tactical', tagline: 'Siyah sayfa, limon sarısı: ikili kod afişi.' },
};

/** Ton tablosunun vermediği, adı gereği farklı olması gereken zeminler (yalnızca renk üç değeri). */
export const COMIC_PRESET_PAPER_OVERRIDES: Readonly<
  Record<string, { bg: string; surface: string; surfaceElevated: string }>
> = {
  // Kahve zemin: lacivert değil, adına uygun koyu kahve (krem metinle yüksek kontrast).
  'catppuccin-mocha': { bg: '#2A1F1A', surface: '#382B24', surfaceElevated: '#45362D' },
};
