# Tono — Arayüz & İşlev Geliştirme Araştırması

Tarih: 2026-12-08 · Sürüm: v1.3.0 · Kaynak: kod incelemesi (`src/`, `launcher/`)

Öncelik: **P0** = eksik/bozuk hissettiren temel işlev · **P1** = belirgin değer katar · **P2** = cila / uzun vade
Efor: S (≤½ gün) · M (1–2 gün) · L (3+ gün)

---

## A. İşlev — tespit edilen boşluklar

### A1. Uzak cihaz durumu senkronize olmuyor — P0 · M
`spotify-api.ts` içinde `GET /me/player` yok. Durum yalnızca Web Playback SDK'nın `player_state_changed` olayından geliyor; bu da sadece Tono'nun kendi cihazı çalarken tetikleniyor. Telefonda/başka cihazda çalarken (kumanda modu) parça, ilerleme, shuffle/repeat Tono'da güncellenmiyor.
**Öneri:** `getPlaybackState()` ekle; aktif cihaz Tono değilse ~3 sn aralıkla (pencere görünürken) yokla, gizliyken durdur. İlerleme çubuğu araları yerelde enterpolasyonla doldursun.

### A2. Yerel dosyalarda etiket (ID3/FLAC/MP4) okunmuyor — P0 · M
`localAudioEngine.ts:177-183`: başlık = dosya adı, sanatçı her zaman `"Yerel Ses Dosyası"`, süre başta 0. Sıralama, arama ve filtreleme yerel kütüphanede bu yüzden işe yaramıyor.
**Öneri:** Hafif bir etiket okuyucu (`music-metadata` tarayıcı sürümü ya da elle yazılmış ID3v2/Vorbis comment ayrıştırıcı) ile başlık/sanatçı/albüm/yıl/parça no/süre çıkar, `localCatalogDb` içindeki `LocalTrackMeta`'ya yaz. Dosya adı "Sanatçı - Başlık" ise yedek olarak böl. *(Kapak resmi okunmaz — fotoğrafsız kural.)*

### A3. "Son çalınanlar / Geçmiş" yok — P1 · S–M
Hem Spotify (`/me/player/recently-played`, ek scope: `user-read-recently-played`) hem yerel çalma için yerel bir geçmiş kaydı (IndexedDB, `playCount` zaten `LocalTrackMeta`'da var). Gezgine "Geçmiş" sekmesi + Komut Paleti'nde "son çalınana dön".

### A4. Komut Paleti'nde parça araması yok — P1 · S
Palet şu an sabit komutlar + çalma listelerini içeriyor. Yazılan metni Spotify aramasına ve yerel kataloğa da gönderip sonuçları "Çal / Sıraya ekle / Listeye ekle" eylemleriyle gösterirsen palet ana gezinme aracına dönüşür (Raycast tarzı).

### A5. Global kısayol + sistem tepsisi (launcher) — P1 · M–L
Rust launcher tarayıcıyı `--app` ile açıp `tiny_http` sunuyor; tepsi ikonu ve global kısayol yok. Media Session sayesinde klavye medya tuşları çalışıyor ama pencere küçültülmüşken özel kısayollar (ör. `Ctrl+Alt+→`, ses ±) çalışmıyor.
**Öneri:** Launcher'a tepsi ikonu (oynat/duraklat/sonraki/çık) + `RegisterHotKey` ile global kısayollar; komutları sayfaya mevcut HTTP sunucusu üzerinden SSE (`/events`) ile ilet.

### A6. Parça değişiminde yerel bildirim — P2 · S
`Notification` API ile (izinli ve pencere arka plandayken) "Şimdi çalıyor" bildirimi; Stüdyo'dan aç/kapa.

### A7. Akıllı sıra / "radyo" — P2 · M
Spotify öneri uçları (recommendations, related artists) yeni geliştirici uygulamalarına kapalı; bu yüzden Spotify tarafında güvenilir değil. **Yerelde** ise yapılabilir: aynı sanatçı/klasör/etiket + az çalınanlar karışımıyla "bitince devam et" sırası.

### A8. Şarkı sözleri — P2 · M (dikkat)
Spotify Web API söz sunmuyor. LRCLIB gibi açık bir senkron söz servisinden çekip Zen sahnesinde tipografik olarak (fotoğrafsız konsepte çok uygun) gösterilebilir. Dış servise parça adı/sanatçı gönderir → varsayılan kapalı, açıkça etkinleştirilen bir seçenek olmalı.

### A9. Çoklu seçimle toplu işlem — P1 · S
`TrackList.tsx` Ctrl+tık seçimi destekliyor ama Shift+aralık seçimi ve seçime toplu eylem çubuğu (sıraya ekle, listeye ekle, beğen, kaldır) eksik/sınırlı.

### A10. Yedekleme / taşıma — P2 · S
Tema + tercih + yerel liste/klasör/beğeni durumunu tek JSON olarak dışa/içe aktarma (tema JSON'u zaten var; kapsamı genişlet). Yeniden kurulum veya ikinci PC için.

---

## B. Arayüz & deneyim

### B1. Marka tutarlılığı: "Müzik" → "Tono" — P0 · S
Kodda hâlâ 8 yerde "Müzik" geçiyor (ör. PiP başlığı `"Müzik · Mini Deck"`, sekme kilidi toast'ı). README ve exe "Tono". Tek geçişte düzeltilebilir.

### B2. İlk açılış / boş durum akışı — P1 · S–M
Spotify bağlantısı BYO Client ID gerektiriyor (6 adım). Bağlanmamış kullanıcı için ana ekranda yönlendiren bir "başlarken" kartı: (1) Yerel klasör ekle, (2) Spotify bağla — adım adım, Redirect URI kopyala düğmesi, bağlantı testi. Demo modu buradan seçilebilir.

### B3. Ayar yükünü azaltma: "Hazır görünümler" — P1 · M
18 tema × 14 tuş şekli × 10 materyal × 15+ arka plan × 5 liste yerleşimi = çok güçlü ama ezici. Stüdyo'ya en üstte 4–6 **tam görünüm** (tema + tuş + arka plan + yerleşim birlikte) ve "Basit / Gelişmiş" anahtarı. Gelişmiş sekmeler aynen kalır.

### B4. Otomatik performans koruması — P1 · M
`renderQuality` Otomatik/Net/Performans var ama FPS'e tepki vermiyor. Hafif bir kare süresi ölçer: 5 sn boyunca <45 fps → arka planı statik moda al, DPR düşür, toast ile bildir. Pil modunda (`navigator.getBattery`) ve pencere gizliyken WebGL döngülerini durdur.

### B5. Erişilebilirlik — P1 · S–M
`prefers-reduced-motion` yalnızca 3 dosyada dikkate alınıyor. Shader/canvas/karusel/kinetik başlık için genel bir "hareketi azalt" bayrağı; ayrıca odak halkaları ve 3D tuşların klavye/ekran okuyucu eşdeğerleri (gizli gerçek `<button>`'lar) kontrol edilmeli.

### B6. Mini oynatıcı geliştirmesi — P2 · S
Document PiP mini deck (340×164) var. İlerleme çubuğu, beğen düğmesi ve temaya uygun küçük görselleştirici eklenebilir; "her zaman üstte" tercihi hatırlansın.

### B7. Zen modu: tipografik "şimdi çalıyor" sahneleri — P2 · M
Fotoğrafsız kimliğe uygun: büyük kinetik tipografi, sanatçı adının harf harf ritme tepki vermesi, sözler (A8) açıksa satır satır akış.

### B8. Kısayol keşfedilebilirliği — P2 · S
README tablosu eksik (S, R, L, V, /, ?, ↑/↓ kodda var ama tabloda yok). `?` rehberi ile README'yi tek kaynaktan üret.

---

## C. Teknik borç (özelliklerin önünü açar)

### C1. `playerStore.ts` 1883 satır — P1 · L
Spotify, yerel katalog, sıra, zamanlayıcılar, toast tek dosyada. Zustand slice'larına bölmek (spotifySlice, localCatalogSlice, queueSlice, timersSlice) A1/A3/A7'yi güvenle eklemek için ön koşul gibi. Davranış değişmeden, mevcut 159 testle korunarak yapılmalı.

### C2. Spotify istek katmanı dayanıklılığı — P1 · S
429 `Retry-After` ve geçici 5xx için geri çekilmeli tekrar deneme; token yenilemenin eşzamanlı çağrılarda tek seferde yapılması (kontrol edilmeli).

---

## Önerilen yol haritası

| Faz | İçerik | Neden önce |
|---|---|---|
| **Faz 1 — Temel düzeltmeler** | B1 marka, A2 yerel etiketler, A1 uzak cihaz senkronu, C2 istek dayanıklılığı | Kullanıcının "bozuk" algılayacağı yerler; düşük risk |
| **Faz 2 — Gezinme gücü** | A4 palette arama, A9 toplu seçim, A3 geçmiş, B8 kısayollar | Günlük kullanımda en çok hissedilen kazanç |
| **Faz 3 — Deneyim** | B2 ilk açılış, B3 hazır görünümler, B4 performans koruması, B5 erişilebilirlik | Yeni kullanıcı ve düşük donanım |
| **Faz 4 — Masaüstü** | A5 tepsi + global kısayol, A6 bildirim, B6 mini oynatıcı | Rust tarafı, ayrı test gerektirir |
| **Faz 5 — Keşif** | C1 store bölme (Faz 4'ten önce de alınabilir), A7 yerel radyo, A8 sözler, B7 Zen tipografi, A10 yedekleme | Daha büyük / isteğe bağlı |

Her faz kendi başına `npm test -- --run`, `npx tsc -b`, `npm run build` ile doğrulanabilir; orkestrasyonda her faz tek bir executor planı olarak verilebilir.
