# iOS uygulaması: derleme, imzalama, TestFlight

Uygulama, sitenin kendisi: aynı React sayfaları [Capacitor](https://capacitorjs.com) ile bir iOS uygulamasının
içine konuyor. Ayrı bir kod tabanı yok; sitede yapılan her düzeltme bir sonraki uygulama sürümüne de girer.
Kararların gerekçesi [mobil-uygulama-fizibilite.md](mobil-uygulama-fizibilite.md) dosyasında.

## Uygulamada site ile farklı olanlar

- **Üyeler içindir.** Uygulama ana sayfa yerine üye alanında açılır; giriş yoksa giriş ekranı gelir.
- **Satış yok.** Paket satın alma ve "Paketi Yenile" uygulamada görünmez. Yerine "Yenilemek için koçuna yaz"
  çıkar. Apple, uygulama içi satışı kendi ödeme sistemine bağlıyor; ödeme yalnızca sitede kalıyor.
- **Bildirimler Apple üzerinden.** Profil → Bildirimler'deki düğme uygulamada Apple'ın bildirim iznini ister.
  Tarayıcıdaki Web Push aynen çalışmaya devam eder; sunucu bir mesajı üyenin bütün cihazlarına gönderir.
- **Hesap silme talebi.** Profil → Güvenlik → "Hesabımı sil", bir silme talebi oluşturur (Apple, hesap açılabilen
  uygulamalarda bunu şart koşuyor). Talep, panelin "Dikkat" listesinin en üstüne ve öğrencinin sayfasına düşer;
  silme işlemini koç yapar. Öğrenci talebini geri alabilir.
- **Klavye.** Bir alana dokununca sayfa klavyenin üstüne sığar, alt sekme çubuğu yazarken gizlenir.
- **Dinlenme sayacı.** Süre bitince telefon kilitli olsa da bildirim gelir (ilk kullanımda bildirim izni sorulur).
- **Ziyaretçi sayacı ve çevrimdışı önbellek (service worker) uygulamada çalışmaz.**

## Bir kez yapılacaklar

### 1. Apple Developer hesabı

[developer.apple.com](https://developer.apple.com/programs/) üzerinden Apple Developer Program'a katılın (yıllık
ücretli; güncel tutarı oradan kontrol edin). Onay birkaç gün sürebilir.

### 2. Uygulama kimliği (Bundle ID)

Certificates, Identifiers & Profiles → Identifiers → **+** → App IDs → App:

- Bundle ID: `me.s2000coaching.app` (Explicit). Başka bir kimlik isterseniz `frontend/capacitor.config.ts`
  içindeki `appId`'yi ve Xcode'daki Bundle Identifier'ı aynı değere çevirin.
- Capabilities listesinde **Push Notifications** işaretli olsun.

### 3. Bildirim anahtarı (.p8)

Keys → **+** → bir ad verin, **Apple Push Notifications service (APNs)** işaretleyin → Continue → Register →
**Download**. Dosya **yalnızca bir kez** indirilebilir; güvenli bir yerde saklayın. Aynı sayfada **Key ID**,
sağ üstte de **Team ID** yazar.

Sunucuda `deploy/.env` dosyasına şunları ekleyin:

```
APNS_KEY_ID=ABC123DEFG
APNS_TEAM_ID=XYZ987TEAM
APNS_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIGT...satırlar...\n-----END PRIVATE KEY-----
```

`APNS_PRIVATE_KEY` için .p8 dosyasının içeriğini tek satıra yazın, satır sonlarının yerine `\n` koyun.
Mac'te dosyadan bu satırı şöyle üretebilirsiniz:

```bash
awk 'NR>1{printf "\\n"} {printf "%s",$0}' AuthKey_ABC123DEFG.p8; echo
```

Sonra `deploy/update.sh` ile sunucuyu yeniden başlatın. Anahtar eksik ya da okunamazsa uygulama bildirimleri
kapalı kalır, site etkilenmez. Backend kaydında `APNs anahtarı okunamadı` görürseniz satırı kontrol edin.

### 4. App Store Connect'te uygulama kaydı

[App Store Connect](https://appstoreconnect.apple.com) → Apps → **+** → New App: platform iOS, ad (mağazada
görünen, en fazla 30 karakter), dil Türkçe, Bundle ID `me.s2000coaching.app`, SKU (ör. `s2000-ios`).

## Her sürümde

Mac'te (Xcode yüklü, depoyu klonlamış olarak):

```bash
cd frontend
npm ci
npm run build:app
open ios/App/App.xcodeproj
```

`npm run build:app` siteyi uygulama ayarlarıyla derler (API adresi `https://s2000coaching.me`, `.env.app`) ve
sayfaları Xcode projesine kopyalar.

Xcode'da:

1. Soldaki **App** projesi → **App** hedefi → **Signing & Capabilities**: Team olarak Apple Developer
   hesabınızı seçin. "Automatically manage signing" açık kalsın.
2. Aynı ekranda **Push Notifications** görünmüyorsa **+ Capability** → Push Notifications ekleyin.
   (`App.entitlements` dosyası projede hazır.)
3. **General** sekmesinde **Version** (ör. 1.0.1) ve **Build** (her yüklemede bir artan sayı) değerlerini artırın.
   Build numarasını `frontend/.env.app` içindeki `VITE_CLIENT_VERSION` ile aynı tutun.
4. Üstteki cihaz seçicide **Any iOS Device (arm64)** seçin → **Product → Archive**.
5. Açılan Organizer'da **Distribute App → App Store Connect → Upload**.

Yükleme işlendikten sonra (genelde 10–30 dakika) App Store Connect → TestFlight'ta görünür. Kendinizi ve
denemek isteyen üyeleri **Internal Testing**'e ekleyin; telefonlarına TestFlight uygulamasından kurarlar.

### Denerken bakılacaklar

- Giriş, Planlarım, antrenman kaydı (bağlantı yokken de), fotoğraf yükleme (kamera ve galeri izin metinleri
  Türkçe), mesajlar.
- Profil → Bildirimler → aç: izin sorusu gelir. Panelden o üyeye mesaj yazın; telefona bildirim gelmeli,
  dokununca ilgili sayfa açılmalı.
- Çıkış yapıp başka bir üyeyle girin: önceki üyenin bildirimleri bu telefona artık gelmemeli.
- Profil → Güvenlik → Hesabımı sil: panelin Dikkat listesinde en üstte görünmeli.

### Eski sürümleri kapatmak

Uygulama her istekte `X-Client-Version` başlığıyla kendi build numarasını gönderir. API'de eski uygulamaları
bozan bir değişiklik yapıldığında sunucuda `MIN_CLIENT_VERSION` değeri yükseltilir; daha eski build'ler
"uygulamayı güncelle" uyarısı alır. Tarayıcı bu başlığı göndermez ve etkilenmez.

## Mağazaya göndermeden önce (kod dışı)

- **Gizlilik politikası adresi** ve App Store Connect'teki **App Privacy** beyanı. Uygulama sağlık verisi (kilo,
  ölçü, fotoğraf) topluyor: KVKK'daki özel nitelikli veri. Metni avukatla yazın.
- **Ödeme.** Uygulamada satış gösterilmiyor. İnceleme notunda "ödemeler web sitesinden, birebir koçluk hizmeti için
  alınıyor" diye belirtin.
- **İnceleme için deneme hesabı.** Apple inceleyicisi giriş yapabilmeli: App Store Connect → App Review
  Information'a örnek verili bir üye hesabının e-posta ve şifresini yazın.
- **Ekran görüntüleri.** 6,9" iPhone boyutu yeterli (uygulama yalnızca iPhone'u hedefliyor).

## Bu ortamda denenenler, denenmeyenler

Denenen:
- Sunucu tarafı birim testleri: bildirim imzası (ES256 JWT), Apple'ın cevaplarının yorumlanması, cihaz kaydı,
  silinen hesabın cihazlarının da silinmesi, silme talebinin Dikkat listesine düşmesi.
- Web derlemesi, uygulama derlemesi (`build:app`) ve Xcode projesinin üretilmesi.

Denenmeyen: Xcode'da derleme, gerçek bir iPhone, TestFlight ve gerçek APNs gönderimi. Bunlar macOS ve Apple
hesabı gerektiriyor; ilk TestFlight denemesinde yukarıdaki listeyi kontrol edin.
