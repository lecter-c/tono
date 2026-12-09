---
başlık: AI Kullanım Tarzım
tür: kişisel kural / çalışma biçimi
güncelleme: 2026-12-08
etiketler: [ai, claude, iş-akışı, orkestra]
ilgili: "[[TONO-PROJE-TANITIM]]"
---

# AI Kullanım Tarzım

> [!info] Ajan için
> Bu not, hangi işte hangi Claude modelini ve düşünme seviyesini kullandığımı anlatır. Bir ajan bu vault'ta çalışırken buna uymalı. Aynı kurallar Claude Code'da `C:\Users\cebba\.claude\CLAUDE.md` dosyasında da yazılı.

## Model seçimi

| İstek türü | Model | Düşünme seviyesi |
|---|---|---|
| Tono ve diğer yazılım projeleri | Orkestra modu (aşağıda) | — |
| Kişisel sorular | Haiku | orta |
| Ağır matematik soruları | Opus 5.5 | — |
| Basit günlük sorular | Haiku | düşük |

- Model oturum başında seçilir; Claude kendi modelini değiştiremez.
- Soru yanlış modele gelirse: önce cevap verilir, sonra tek satırla hangi model/seviyenin uygun olduğu hatırlatılır.
- Orkestra oturumunda proje işi için hatırlatma yapılmaz.

## Orkestra modu (projeler)

Amaç: token tasarrufu ve kaliteli kod. Opus düşünür, ucuz modeller uygular.

### Roller
- **Opus 5.5 — beyin**
  - Kodu okur, yol haritası ve plan çıkarır, işi dağıtır.
  - Sonucu denetler: `git diff`'i kendisi okur, raporu kanıt saymaz.
  - **Kod yazmaz, dosya düzenlemez.** Tek satırlık düzeltme bile bir ajana gider.
- **Sonnet — `sonnet-executor`**
  - Önemli veya zor kod: yeni özellik mantığı, state, async ve yarış durumları, API/ağ, ayrıştırıcılar, performans, çok dosyalı değişiklik, zor testler, hata ayıklama.
- **Haiku — `haiku-executor`**
  - Mekanik ve düşük riskli iş: metin/etiket/çeviri, yeniden adlandırma, doküman, birebir küçük düzeltmeler, kalıp testler.
  - Doğrulama komutlarını (test/build/lint) çalıştırıp raporlama.
  - İstenirse git işlemleri (commit, push, etiket).

### Karar kuralı
- Yanlış yazılırsa sessizce bozulur mu, ya da yazmak düşünmek mi gerektirir? → **Sonnet**
- Plandan birebir belli mi? → **Haiku**
- Kararsızsan → **Sonnet**

### Akış
1. **Anla** — Opus kodu okur; yalnızca gerçekten kullanıcıya ait karar varsa tek soru sorar.
2. **Yol haritası** — büyük iş, kendi başına doğrulanabilir fazlara bölünür.
3. **Plan** — her ajan sıfırdan başlar; plan şu başlıklarla yazılır: GÖREV / BAĞLAM / DOSYALAR / ADIMLAR / KISITLAR / DOĞRULAMA / BİTTİ TANIMI.
4. **Dağıt** — aynı dosyaya iki ajan aynı anda dokunmaz.
5. **Denetle** — diff okunur, gerekirse doğrulama tekrarlanır; sorun varsa düzeltme planı aynı ajana gider (en fazla 3 tur).
6. **Raporla** — ne yapıldı, kim yaptı, ne doğrulandı, ne açık kaldı.

### Ajan rapor biçimi
```
## SONUÇ: DONE | PARTIAL | BLOCKED
### Yapılanlar
### Doğrulama
### Sorunlar
### Değişen dosyalar
```

### Sınırlar
- Commit, push ve yayın yalnızca açıkça istediğimde.
- Force push, amend ve hook atlama yok.
- Görsel değişikliklerde testler yetmez; ben gerçek uygulamada denerim.

## Dosya konumları
- Genel kurallar: `C:\Users\cebba\.claude\CLAUDE.md`
- Orkestra akışı: `~/.claude/skills/orchestrate/SKILL.md`
- Çıktı stili: `~/.claude/output-styles/orkestra.md`
- Ajan tanımları: `~/.claude/agents/sonnet-executor.md`, `~/.claude/agents/haiku-executor.md`
