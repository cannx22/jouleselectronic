# Coolify Kurulum Rehberi — Joules Elektronik

Bu rehber, siteyi GitHub deposundan (`cannx22/jouleselectronic`) Coolify'a kurmayı adım adım anlatır.
Kurulum yaklaşık 10 dakika sürer.

## Başlamadan önce

- Coolify'a giriş yapabiliyor olmalısınız.
- Alan adı gerekmez: site Coolify'ın otomatik verdiği `sslip.io` adresinde yayınlanır.
- Depo **özel (private)** ise Coolify'a GitHub erişimi verilmiş olmalı (aşağıda 2. adım).

> **Önemli:** Site; panelden yapılan değişiklikleri, yüklenen görselleri ve gelen mesajları diske yazar.
> 4. adımdaki **kalıcı disk** eklenmezse her güncellemede (Deploy) bu bilgiler silinir.

---

## 1. Yeni kaynak oluşturun

1. Coolify'da ilgili **Project**'e girin (yoksa **+ New Project** ile oluşturun), ardından ortamı seçin (genelde `production`).
2. **+ New Resource** düğmesine basın.

## 2. Depoyu bağlayın

Depo durumuna göre birini seçin:

- **Açık (public) depo:** **Public Repository** seçin ve adresi yapıştırın:
  `https://github.com/cannx22/jouleselectronic`
- **Özel (private) depo:** **Private Repository (with GitHub App)** seçin. GitHub App daha önce kurulmadıysa
  Coolify sizi GitHub'a yönlendirir; `jouleselectronic` deposuna erişim izni verin.

Ardından:

- **Branch:** `master`
- **Build Pack:** **Dockerfile** seçin (depoda hazır `Dockerfile` var).
- **Continue** deyin.

## 3. Genel ayarlar

Uygulamanın **Configuration → General** sayfasında:

| Alan | Değer |
|---|---|
| Name | `joules-elektronik` |
| Domains | Coolify'ın otomatik verdiği adres (örn. `http://xxxxxxxx.193.33.29.193.sslip.io`) |
| Ports Exposes | `3080` |

**Domains** alanındaki adresin başındaki `http://` kısmını **`https://`** yapın; Coolify bu adres için
HTTPS sertifikasını otomatik alır. Ek bir DNS ayarı gerekmez (`sslip.io` adresleri sunucu IP'sine kendiliğinden
yönlenir). **Save** deyin.

> İleride kendi alan adınıza (örn. `joules.com.tr`) geçmek isterseniz: alan adının DNS'inde `@` ve `www` için
> Coolify sunucusunun IP adresine bir **A kaydı** açın, sonra **Domains** alanına
> `https://joules.com.tr,https://www.joules.com.tr` yazıp **Save** ve **Redeploy** yapın.

## 4. Kalıcı disk (zorunlu)

**Configuration → Persistent Storage → + Add → Volume Mount**:

| Alan | Değer |
|---|---|
| Name | `joules-storage` |
| Destination Path | `/app/storage` |

**Save** deyin.

Bu klasörde şunlar saklanır:

- `data/content.json`: panelden düzenlenen site içeriği
- `data/auth.json`: admin kullanıcı adı ve şifre (şifrelenmiş)
- `data/messages.json`: iletişim formundan gelen mesajlar
- `uploads/`: yüklenen görsel ve videolar (ilk açılışta depodaki varsayılan görseller buraya kopyalanır)

## 5. Ortam değişkenleri

**Configuration → Environment Variables** bölümüne ekleyin:

| Değişken | Değer | Açıklama |
|---|---|---|
| `ADMIN_USER` | `admin` | İlk kurulumdaki panel kullanıcı adı |
| `ADMIN_PASSWORD` | *(güçlü bir şifre)* | İlk kurulumdaki panel şifresi |

`PORT=3080` ve `STORAGE_DIR=/app/storage` Dockerfile içinde tanımlı; eklemenize gerek yok.

> `ADMIN_USER` ve `ADMIN_PASSWORD` yalnızca **ilk açılışta** kullanılır. Sonradan şifreyi panelde
> **Hesap & Güvenlik** sayfasından değiştirin; bu değişkenleri değiştirmek mevcut şifreyi değiştirmez.

## 6. Yayına alın

1. Sağ üstteki **Deploy** düğmesine basın.
2. **Logs** sekmesinde derlemeyi izleyin. Sonunda şu satırları görmelisiniz:
   ```
   İlk kurulum: admin paneli kullanıcı adı "admin" (şifre ADMIN_PASSWORD değişkeninden)
   Joules Elektronik  →  http://localhost:3080
   ```
3. Sitenizi açın: **Domains** alanındaki adres (örn. `https://xxxxxxxx.193.33.29.193.sslip.io`).
   Coolify'da uygulama sayfasının üstündeki **Links** düğmesinden de açabilirsiniz.
4. Panele girin: aynı adresin sonuna `/admin` ekleyin.

## 7. İlk kontroller

- [ ] Ana sayfa açılıyor, slaytlar geçiyor.
- [ ] `/admin` adresinden giriş yapılıyor.
- [ ] Panelde küçük bir değişiklik yapıp **Kaydet**'e basın, ardından Coolify'da **Restart** yapın;
      değişiklik kaybolmamalı. (Kaybolursa 4. adımı kontrol edin.)
- [ ] İletişim formundan deneme mesajı gönderin; panelde **Gelen Mesajlar**'da görünmeli.
- [ ] **Firma Bilgileri**'nden telefon, e-posta ve adresi gerçek bilgilerle güncelleyin.

---

## Güncelleme nasıl yapılır?

1. Kod değişiklikleri GitHub'daki `master` dalına gönderilir (`git push`).
2. Coolify'da uygulamaya girip **Deploy** düğmesine basın.

Panel içeriği, şifre, mesajlar ve yüklenen görseller kalıcı diskte olduğu için güncellemeden etkilenmez.

> Her push'ta otomatik yayın isterseniz: **Configuration → General → Auto Deploy** açın
> (GitHub App ile bağlı depolarda çalışır).

## Yedekleme

Kalıcı diskteki `/app/storage` klasörü sitenin tüm verisidir. Yedek almak için Coolify sunucusunda:

```bash
docker ps | grep joules          # konteyner adını bulun
docker cp <konteyner-adi>:/app/storage ./joules-yedek-$(date +%F)
```

Panelin içeriğini tek dosya olarak saklamak için `/app/storage/data/content.json` yeterlidir.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Panelde yapılan değişiklikler deploy sonrası kayboluyor | Kalıcı disk eklenmemiş ya da yolu yanlış. Destination Path tam olarak `/app/storage` olmalı. |
| Logda `EACCES: permission denied` | Disk **Bind Mount** olarak eklenmişse sunucuda klasöre izin verin: `chown -R 1000:1000 <klasör>`. Ya da **Volume Mount** kullanın. |
| Site açılmıyor, "Bad Gateway" / "no available server" | **Ports Exposes** değeri `3080` olmalı. Logda `Joules Elektronik → http://localhost:3080` satırı görünüyor mu, bakın. |
| HTTPS sertifikası alınamıyor / tarayıcı "güvenli değil" diyor | Domains alanının `https://` ile başladığından emin olun, Save + Redeploy yapın. Sertifika ilk açılışta 1–2 dakika sürebilir. Kendi alan adınızı kullanıyorsanız DNS A kaydının sunucu IP'sini gösterdiğini kontrol edin. |
| Admin şifresini unuttum | Coolify'da **Terminal** sekmesinden `rm /app/storage/data/auth.json` çalıştırıp **Restart** yapın; şifre `ADMIN_PASSWORD` değerine döner. |
| Büyük video yüklenmiyor | Video sınırı 60 MB'tır. Videoyu 1080p, 10–20 saniye ve sessiz olacak şekilde sıkıştırın. |
