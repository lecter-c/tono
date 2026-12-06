# Tono netlik, ses ve liste yerleşimleri uygulama planı

**Onay:** Kullanıcı Plan modundaki tasarımı onaylayıp Act moduna geçti.
**Amaç:** Düşük ses kontrolünü düzeltmek, DPI değişimlerinde net çizim sağlamak ve Spotify/yerel kaynaklar için ortak liste gezgini sunmak.
**Teknoloji:** Mevcut React 19, TypeScript, Zustand, Three/R3F, Radix, Vitest/Testing Library. Yeni bağımlılık yok.

## Tasarım ve sınırlar
- Fotoğraf/kapak yok; tüm arayüz metinleri Türkçe. Sıcak animasyon döngülerinde React güncellemesi yok.
- SDK UI ses seviyesi 0..1 alır, çıkışa seviye² uygular. Sıfır tam sessizlik, bir tam ses. Yerel motorda aynı eğri; uzak Spotify cihazında mevcut tam yüzde ölçeği korunur.
- SDK sabit %75 ile başlamaz; güncel/sessiz değerle kurulur ve hazır olduğunda tekrar eşitlenir. Hızlı komutlar seri ve son değer kazanır.
- Yerel gezgin activeView=local ile etkinleşir; çalma kaynağı gezinmeyi zorlamaz. Kaynakların odakları ayrı tutulur.
- Yerleşimler: mevcut üst vitrin, kompakt raf, sol dikey akış, sağ dikey akış, solda parça listesi/ortada sekiz kartlık halka/altta oynatıcı.
- Renk teması ve beş mevcut çark animasyonu ayrı kalır. Yeni tercihler tema uygulamasında silinmez, eski kayıtlar varsayılanlarla yüklenir.
- Dar/kısa alanlarda kompakt raf; yerleşim tercihi kayıtta korunur.
- Kalite: otomatik, net, performans; DPR ekran boyutundan ayrı yönetilir. Canvas boyutları container ve DPR değişiminde güncellenir. Metin animasyonları normal, filtresiz/dönüşümsüz son durumuna döner.

## Görevler
1. [x] Ses: volume yardımcı fonksiyonu; SDK başlangıç/hazır/seri son-değer; yerel eğri; uzak mute; %1 knob adımı. Önce regresyon testleri, sonra uygulama.
2. [x] Netlik: ortak DPR politikası ve izleme, canvas entegrasyonları; kalıcı compositing kaldırma; stüdyo kalite kontrolü. DPR/resize testleri.
3. [x] Liste: ortak kaynak modeli, odak ve geometri; yerel all/liked/playlist kartları; boş/arama/kaynak değişimi. Bileşen ve matematik testleri.
4. [x] Yerleşimler: çalışma alanı grid düzeni, sol/sağ akış ve halka; stüdyo ve hızlı seçim; ölçülen panel boyutları ve responsive fallback. Kalıcılık, App ve etkileşim testleri.
5. [x] Son kontrol: tüm testler, tsc, build, diff kontrolü; mümkünse gerçek tarayıcıda çözünürlük/DPR matrisi ve yerel HTTP kontrolü. Canlı Spotify dinlemesi yapılamıyorsa açıkça belirt.

## İnceleme odağı
- SDK hazır olmadan ses değiştirme, yeniden bağlanma ve uçuşta mute komutları.
- Filtreyle boşalan/silinen liste ve kaynaklar arası odak izolasyonu.
- Az kartla halka, çok kartla sanallaştırılmış görünür çevre, uzun Türkçe adlar.
- Küçük pencere, açık stüdyo, %125/%150 DPR ve monitör geçişi.
- Eski kayıtlarda eksik/geçersiz tercih değerleri.

## İlerleme
- Başlangıç: temiz çalışma ağacı; 24 dosya / 75 test geçti. Mevcut jsdom canvas, React act ve Three çoklu import uyarıları var.
- Karar: canlı preview ve node_modules mevcut proje kökünde olduğu için ayrı worktree yerine feature branch üzerinde çalışılıyor; commit/push/release yapılmayacak.
- İnceleme: bağımsız ajan aracı yok; son inceleme ayrı öz-inceleme olarak yapıldı. SDK hata sırasında son sessiz komutu kaybetme, sekizli halkada karşı kartın kaybolması, küçük oynatıcıda alt kontrol taşması ve Zen dönüşünde observer yeniden bağlanması düzeltildi.
- Ses testleri: başlangıç/hazır/sessiz/seri komut, başarısız eski komut, bağlantı kesilmesi, son microtask'ta gelen ses komutunun kaybolmaması, uzak mute ve yerelden Spotify'a düşük sesle dönüş testleri RED→GREEN.
- Netlik: gerçek Chrome'da metin panellerinin dinlenme filtresi `none`; Net modunda oynatıcı backing-store/CSS oranı 2. DPR değişimi ve kalıcılık doğrulandı.
- Yerleşim: Chrome headless'ta 30 çözünürlük/DPR/yerleşim kombinasyonunda dış/iç taşma, kötü metin filtresi ve runtime exception sayıları sıfır. Matris: 1920×1080@1, 1366×768@1, 1280×720@1, 1536×864@1.25, 1280×720@1.5, 800×600@1.
- Etkileşim: yerel çark, Stüdyo açılınca halka→kompakt ve kapanınca halka geri dönüşü, kalite değişimi ve yeniden yükleme sonrası tercih koruma gerçek Chrome'da doğrulandı.
- Karar: çok kısa çalışma alanlarında (<560 CSS px) üst vitrin de kompakt olur; asıl tercih korunur. Yerleşimleri temalardan ayrı tutmak için uiPreferencesStore kullanıldı.
- Son doğrulama: 30 test dosyası / 104 test geçti; `tsc --noEmit`, `npm run build`, `git diff --check` başarılı. `dist/` güncellendi. Sürüm etiketi, GitHub push/release veya kurulu exe değişimi yapılmadı.
- Sınır: Spotify hesabıyla canlı dinleme ve fiziksel monitör/Windows ölçek değişimi yapılamadı; SDK sınırı testlerde taklit edildi, DPI matrisi tarayıcı emülasyonudur. Başlangıçtaki jsdom canvas/Three/Node storage uyarıları ve Vite büyük paket uyarısı ayrı mevcut sınırlardır.
