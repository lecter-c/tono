# Liste çarkları görsel revizyonu

**Onaylanan tasarım:** Kullanıcının görselleri ve Plan yanıtı: Halka Sahne üstte tam geniş parça listesi, ortada yatık perspektif elips, altta geniş oynatıcı. Sol/sağ üst çarkın ekseni değiştirilmiş karşılıkları; yazılar yatay, dış panel yok. Tema uyumlu kaydırma ve boş yan alanları kullanma.
**Yaklaşım:** Mevcut React/DOM kartları ve CSS 3D. Ortak sayısal poz modeli, eksen dönüşümü, RAF ile açı üzerinden animasyon (frame başına React state yok). Ses/DPI/yerel kaynak işleri korunur. Yeni bağımlılık yok.

## İşler
- [x] 1. Geometri testleri: ön-alt büyük odak, arkada küçük/derin kart, genişliğe göre kapasite, ortak yatay/dikey eksen, sonsuz döngü, ara açıda elips hareketi. Geometriyi uygula.
- [x] 2. Gezgin: ortak transform motoruna bağla, açı/faz animasyonu, hızlı tekerlek ve azaltılmış hareket; okunur kart yüzeyi, panelsiz yan sahne.
- [x] 3. Yerleşim: tam genişlik, Halka için üç satır, kısa ekranda makul yükseklikler; üst/sol/sağ davranışları korunur. Standart scrollbar-color + fallback; yüksek kontrast moduna saygı.
- [x] 4. Doğrulama: test/build/tsc/diff; gerçek Chrome'da 11+ kart, koyu/açık temalar, tüm çarklar, 1080p/768p/720p, %125/%150 DPR; ekran görüntülerini gözle incele.

## Bağımlılıklar
1 sayısal pozları 2 tüketir; 2 sahne boyutunu 3 grid ve ResizeObserver'dan alır. Kart/oynatıcı yeniden mount edilmez. Kaynak seçimi activeView ile korunur.

## Kararlar ve sınırlar
- Önceki iş aynı feature branch'te commitlenmemiş; bu değişiklikler korunarak devam ediliyor. Commit/push/release yok.
- Sarı/kırmızı/beyaz çizgiler referans kılavuzudur; uygulamaya taşınmayacak.
- Renkli uygulama arka planı korunur; kaldırılacak olan yan çarkların ek dış panelidir.
- Halka görünür kapasitesi 8'e sabitlenmez; en çok 12 kart, gerçek genişliğe göre. Gizli kartlar gezinmeyle erişilebilir.
- Bağımsız ajan aracı yok; ayrı öz-inceleme yapılacak.

## İlerleme
- Başlangıç: önceki iş 104 test; mevcut kod ve CSS tekrar okundu. Sorunlar: yan modlarda perspective yok, ring 2D left/top, max-width sınırlamaları, scrollbar-width ile vendor renk çakışması.
- Geometri RED→GREEN: ön-alt odak, gerçek derinlik, ara karelerde yörünge, kapasite, eksen dönüşümü, çok turlu odak; arka slotta çift kart hatası ve elips omuzlarında yığılma testle yakalandı/düzeltildi.
- Görsel kontrol: 12 demo ve 13 yerel kartla 35 ekran/DPR/yerleşim kombinasyonu, açık Alabaster ve Tokyo Night renk geçişi. Ekran görüntüleri `.superpowers/carousel-revision/` altında. Beyaz scrollbar yerine tema renkleri, dış yan panel tamamen şeffaf.
- Final review: self-review (no subagent tool). Yeni CSS 3D üst/yan/eşit-mesafeli elips matematiği ve RAF cleanup, kaynak izolasyonu, boş liste, çoklu tur, reduced-motion gözden geçirildi. Kullanılmayan eski 2D geometri ve testleri kaldırıldı; yerlerine yeni model testleri geldi.
- Test ortamı notu: Chrome animasyonları açıkken tam paralel Vitest koşusunda mevcut ThemeGallery ve CustomizationStudio testleri 5 sn zaman aşımına uğradı; assertion hatası yok. Chrome kapatıldıktan sonra aynı tam test komutu 32 dosya / 114 test ile geçti; test timeout'ları değiştirilmedi.
- Son doğrulama: `tsc --noEmit`, `npm run build`, `git diff --check` başarılı. Chrome matrisi: 35 kombinasyon, iki ek tema kontrolü, 0 iç/dış taşma, 0 runtime exception, 0 renkli dış yan panel. Ekran görüntülerinde üst liste–orta elips–alt oynatıcı ve tema scrollbarları gözle kontrol edildi.
- Bilinçli karar: çalışma alanı artık her iki yoğunlukta tam genişlik kullanıyor; Dengeli/Geniş seçimi yan çark alan oranını etkiliyor. Uygulamanın mevcut renkli arka planları korunuyor. Sürüm/kurulu exe/push yapılmadı; yerel `dist/` yenilendi. Vite büyük paket ve jsdom/Node/Three uyarıları mevcut sınırlardır.
