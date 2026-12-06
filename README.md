# Joules Elektronik — Kurumsal Site + Yönetim Paneli

## Çalıştırma
```bash
npm install
npm start          # http://localhost:3080  ·  admin: http://localhost:3080/admin
```
İlk açılışta admin hesabı oluşturulur: **admin / joules2026** → giriş yaptıktan sonra *Hesap & Güvenlik* sayfasından değiştirin.
Port değiştirmek için: `PORT=8080 npm start`

Ortam değişkenleri: `PORT` (varsayılan 3080), `STORAGE_DIR` (verilirse içerik, şifre, mesajlar ve yüklenen dosyalar bu klasörde tutulur), `ADMIN_USER` / `ADMIN_PASSWORD` (ilk kurulumdaki panel hesabı).

**Coolify ile yayına alma:** [COOLIFY-KURULUM.md](COOLIFY-KURULUM.md)

## Yapı
| Yol | Açıklama |
|---|---|
| `server.js` | Express sunucu, oturum, API, görsel yükleme |
| `views/site.js` | Sitenin HTML'i sunucuda üretilir (SEO dostu); tüm içerik escape edilir |
| `public/css/site.css`, `public/js/site.js` | Site tasarımı ve etkileşimleri |
| `public/admin/` | Yönetim paneli (şema tabanlı form editörü + canlı önizleme) |
| `data/defaults.json` | Varsayılan içerik ("İçeriği sıfırla" buna döner) |
| `data/content.json` | Yayındaki içerik (panelden kaydedilir) |
| `data/messages.json` | İletişim formundan gelen mesajlar |
| `public/uploads/` | Yüklenen görseller |

## Panelde düzenlenebilenler
Firma bilgileri, logolar, favicon, harita · renk paleti · menü ve üst bar · SEO · her ana sayfa bölümü
(göster/gizle, metinler, görseller, listeler: ekle/sil/çoğalt/sırala) · footer · gelen mesajlar · medya kütüphanesi · şifre.
