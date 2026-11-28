# Mobil uygulama: iOS (TestFlight) ve Android (Google Play)

Uygulama, sitenin kendisi: aynı React sayfaları [Capacitor](https://capacitorjs.com) ile bir iOS ve bir Android
uygulamasının içine konuyor. Ayrı bir kod tabanı yok; sitede yapılan her düzeltme bir sonraki uygulama sürümüne de girer.
Kararların gerekçesi [mobil-uygulama-fizibilite.md](mobil-uygulama-fizibilite.md) dosyasında.

## Uygulamada site ile farklı olanlar

- **Üyeler içindir, yalnızca giriş.** Uygulama ana sayfa yerine üye alanında açılır; giriş yoksa giriş ekranı
  gelir. Uygulamada "Üye Ol" yoktur: hesap sitede (paket alınırken) ya da koç tarafından açılır, uygulama mevcut
  üyenin kullandığı yerdir.
- **Satış yok, ödemeye yönlendirme yok.** Paketler, sepet, IBAN/kart ödemesi ve "Paketi Yenile" yalnızca sitede.
  Uygulamada üyelik kartı sadece tarihleri ve kalan günü gösterir. Apple ve Google, uygulama içinde satılan dijital
  hizmeti kendi ödeme sistemine bağlıyor; uygulama hiçbir şey satmadığı ve ödemeye işaret etmediği için bu kurala
  girmiyor.
- **Bildirimler Apple üzerinden.** Profil → Bildirimler'deki düğme uygulamada Apple'ın bildirim iznini ister.
  Tarayıcıdaki Web Push aynen çalışmaya devam eder; sunucu bir mesajı üyenin bütün cihazlarına gönderir.
- **Hesap silme talebi.** Profil → Güvenlik → "Hesabımı sil", bir silme talebi oluşturur (Apple, hesap açılabilen
  uygulamalarda bunu şart koşuyor). Talep, panelin "Dikkat" listesinin en üstüne ve öğrencinin sayfasına düşer;
  silme işlemini koç yapar. Öğrenci talebini geri alabilir.
- **Klavye.** Bir alana dokununca sayfa klavyenin üstüne sığar, alt sekme çubuğu yazarken gizlenir.
- **Dinlenme sayacı.** Süre bitince telefon kilitli olsa da bildirim gelir (ilk kullanımda bildirim izni sorulur).
- **Ziyaretçi sayacı ve çevrimdışı önbellek (service worker) uygulamada çalışmaz.**
- **Bu Telefonda (Profil → Bildirimler).** Yalnızca uygulamada görünen, hepsi isteğe bağlı ayarlar. Her biri o
  telefona özeldir:
  - **Face ID / parmak iziyle giriş:** Şifreyle girişten sonra bir kez sorulur ("Şimdi değil" denirse bir daha
    sorulmaz; Profil'den açılabilir). E-posta ve şifre telefonun güvenli kasasında (iOS Keychain, Android Keystore)
    biyometrik kilitle saklanır; giriş, şifre yazılmış gibi sunucuya gider. Sitede şifre değişirse kayıtlı giriş
    silinir ve şifreyle girmek gerekir. Giriş ekranı açılınca yüz/parmak kendiliğinden istenir; elle "Çıkış Yap"
    denmişse istenmez.
  - **İkonda okunmamış sayısı:** Zildeki okunmamış bildirim sayısı. Uygulama kapalıyken sayıyı bildirimin kendisi
    taşır (sunucu her bildirimde gönderir); kapatan telefona sayı gönderilmez. Açık.
  - **İkonda hızlı eylemler:** İkona basılı tutunca "Bugünkü antrenman", "Öğün fotoğrafı ekle", "Koçuna yaz". Açık.
  - **Adımlarımı telefondan al:** Apple Sağlık / Health Connect'ten **yalnızca günlük adım sayısı** okunur; uygulama
    her açıldığında (en fazla yarım saatte bir) son 7 gün Kardiyo & Adım kaydına yazılır. Elle yazılmış kardiyo
    dakikalarına dokunulmaz. Kapalı; açılınca telefon izin ister.
  - **Hatırlatmalar:** Antrenman (seçilen günler ve saat), öğün/beslenme kaydı ve su (her gün, seçilen saatte).
    Bunları sunucu değil telefon kendisi verir; dokununca ilgili sayfa açılır. Kapalı.
  - Çıkış yapınca bu telefondaki hatırlatmalar, adım aktarımı ve ikon sayısı temizlenir; Face ID kaydı kalır.

## Bir kez yapılacaklar

### 1. Apple Developer hesabı

[developer.apple.com](https://developer.apple.com/programs/) üzerinden Apple Developer Program'a katılın (yıllık
ücretli; güncel tutarı oradan kontrol edin). Onay birkaç gün sürebilir.

### 2. Uygulama kimliği (Bundle ID)

Certificates, Identifiers & Profiles → Identifiers → **+** → App IDs → App:

- Bundle ID: `me.s2000coaching.app` (Explicit). Başka bir kimlik isterseniz `frontend/capacitor.config.ts`
  içindeki `appId`'yi ve Xcode'daki Bundle Identifier'ı aynı değere çevirin.
- Capabilities listesinde **Push Notifications** ve **HealthKit** işaretli olsun. HealthKit, isteğe bağlı adım
  aktarımı içindir; işaretli değilse imzalama (Codemagic dahil) "entitlement" hatası verir.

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

## Android (Google Play)

Android uygulaması `frontend/android` klasöründe. Sayfalar, ayarlar ve "uygulamada satış yok" kuralı iOS ile aynı;
farkları:

- **Geri tuşu.** Açık bir pencere varsa onu kapatır, yoksa bir önceki sayfaya döner; ilk sayfada uygulamayı arka
  plana alır (kapatmaz).
- **İzinler.** Mikrofon (sesli mesaj), kamera (fotoğraf çekerek ekleme) ve bildirimler; her biri ilk kullanıldığında
  Android'in kendi penceresiyle sorulur. Ek açıklama metni gerekmez.
- **Yedekleme kapalı.** Android uygulama verisini (oturum, son plan) Google Drive'a yedeklemez; telefon değişince
  üye tekrar giriş yapar.
- **En düşük sürüm Android 8.0.** Health Connect (adım aktarımı) Android 8.0 ve üstünü istediği için `minSdk` 26.
  Android 8 öncesi telefonlar (bugün çok azınlık) uygulamayı kuramaz.
- **Health Connect izinleri.** Adım aktarımı için yalnızca `READ_STEPS` istenir; eklentinin getirdiği diğer sağlık
  izinleri (`AndroidManifest.xml` içinde `tools:node="remove"`) çıkarılmıştır. Play Console → Uygulama içeriği →
  **Sağlık uygulamaları / Health Connect** beyanında yalnızca "Adımlar (okuma)" seçilir ve gerekçe olarak "Koçun
  günlük adım hedefini takip edebilmesi için öğrencinin adım sayısı, öğrenci açarsa okunur" yazılır. Android 13 ve
  öncesinde Health Connect Play Store'dan ayrıca yüklenmelidir; uygulama bunu söyler.
- **Bildirimler.** Android'de Firebase (FCM) ile gelir (aşağıda "Bildirimler (Firebase)"). Sunucuda Firebase
  anahtarı yokken Profil → Bildirimler uygulamada "kapalı" görünür ve uygulama kendini kaydetmeye çalışmaz:
  Firebase dosyası olmayan bir uygulamada kayıt denemesi uygulamayı kapatırdı.

### Bir kez yapılacaklar

1. **Google Play Console hesabı:** [play.google.com/console](https://play.google.com/console) üzerinden bir kerelik
   ücretle açılır. Kişisel hesaplarda Google, yayından önce **en az 12 kişiyle 14 gün kapalı test** ister; ilk
   sürümü bunun için "Kapalı test"e yükleyin, birkaç öğrencinizi ekleyin.
2. **Uygulama kaydı:** Play Console → Uygulama oluştur. Paket adı `me.s2000coaching.app` (iOS ile aynı; sonradan
   değiştirilemez).
3. **Yükleme anahtarı (upload key):** Android Studio → Build → Generate Signed App Bundle → "Create new" ile bir
   anahtar dosyası (`.jks`) oluşturun. Dosyayı ve şifresini **güvenli bir yerde saklayın**; depoya koymayın.
   Play App Signing açık kalsın: asıl imza anahtarını Google tutar, siz yalnızca yükleme anahtarını kullanırsınız
   (kaybederseniz Play Console'dan sıfırlatılabilir).

### Bildirimler (Firebase)

Bir kez, Google hesabınızla (ücretsiz):

1. [console.firebase.google.com](https://console.firebase.google.com) → **Proje ekle** (Google Analytics'i
   kapatabilirsiniz).
2. Projede **Android uygulaması ekle**: paket adı `me.s2000coaching.app`. İndirilen **`google-services.json`**
   dosyasını `frontend/android/app/` klasörüne koyun. Bu dosya gizli değildir (uygulamanın içine girer); depoya
   konabilir.
3. **Proje ayarları → Hizmet hesapları → Yeni özel anahtar oluştur** → bir JSON dosyası iner. Bu dosya **gizlidir**
   (bildirim göndermeye yetki verir): kimseye göndermeyin, depoya koymayın.
4. Anahtarı sunucuya koyun. Azure Cloud Shell'de dosyayı yükleyin (üst menüde "Dosyaları yönet → Yükle"), sonra:

   ```bash
   B=$(base64 -w0 indirilen-dosya.json)
   az vm run-command invoke -g s2000-rg -n s2000-vm --command-id RunShellScript --scripts "cd /opt/s2000/deploy && sed -i '/^FCM_SERVICE_ACCOUNT=/d' .env && echo FCM_SERVICE_ACCOUNT=$B >> .env && ./update.sh > /var/log/s2000-update.log 2>&1; echo EXIT=\$?; tail -5 /var/log/s2000-update.log"
   rm indirilen-dosya.json
   ```

   Backend kaydında `Firebase hizmet hesabı anahtarı okunamadı` görürseniz dosya bozuk ya da eksik demektir.
5. `google-services.json` eklenmiş hâliyle uygulamanın yeni bir sürümünü derleyin (aşağıda "Her sürümde").

Deneme: uygulamada Profil → Bildirimler → aç (Android izin sorar), sonra panelden o öğrenciye bir mesaj yazın;
telefona "Koçundan yeni mesaj" gelmeli, dokununca Mesajlar açılmalı. Bildirimler telefonun Ayarlar → Uygulamalar →
S. Emre ARLI → Bildirimler altında "Bildirimler" kanalında görünür.

### Her sürümde

Android Studio yüklü bir bilgisayarda (Windows, Mac veya Linux):

```bash
cd frontend
npm ci
npm run build:app
```

Sonra Android Studio ile `frontend/android` klasörünü açın:

1. `android/app/build.gradle` içinde **versionCode**'u bir artırın (her yüklemede), **versionName**'i (ör. `1.0.1`)
   güncelleyin. `frontend/.env.app` içindeki `VITE_CLIENT_VERSION` ile versionCode'u aynı tutun (iOS'taki build
   numarasıyla da aynı sayı olabilir; sunucu ikisine aynı kuralı uygular).
2. **Build → Generate Signed App Bundle → Android App Bundle (.aab)**, yükleme anahtarınızla imzalayın, "release".
3. Play Console → Test → Kapalı test (ya da Üretim) → Yeni sürüm → `.aab` dosyasını yükleyin.

Telefonda hızlı deneme için: telefonu USB ile bağlayıp (Ayarlar → Geliştirici seçenekleri → USB hata ayıklama)
Android Studio'da ▶ Run. Ya da `npm run build:android` ile üretilen
`android/app/build/outputs/apk/debug/app-debug.apk` dosyasını telefona atıp kurun (bilinmeyen kaynaklara izin
gerekir).

### Denerken bakılacaklar

- Giriş, Planlarım, antrenman kaydı (bağlantı yokken de), fotoğraf ekleme (galeri ve kamera), sesli mesaj
  (mikrofon izni sorulmalı), mesajlar, randevu, Verilerimi indir (paylaşım menüsü açılmalı).
- Geri tuşu: açık bir pencereyi kapatmalı, sayfalar arasında geri gitmeli, ilk sayfada uygulamayı arka plana almalı.
- Ekranın üstü (saat, pil) ve altı (gezinme çubuğu) içeriğin üstüne binmemeli.
- Profil → Güvenlik → Hesabımı sil: panelin Dikkat listesinde görünmeli.

### Mağazaya göndermeden önce (kod dışı)

- **Gizlilik politikası adresi** ve Play Console'daki **Veri güvenliği** formu: uygulama sağlık verisi (kilo,
  ölçü, fotoğraf, günlük durum), ses kaydı ve fotoğraf işliyor; hepsi şifreli bağlantıyla gidiyor, üye silme
  talebinde bulunabiliyor ve verilerini indirebiliyor. Metni avukatla birlikte doldurun.
- **Ödeme.** Uygulamada satış gösterilmiyor; inceleme notunda "ödemeler web sitesinden, birebir koçluk hizmeti için
  alınıyor" yazın.
- **İnceleme için deneme hesabı:** Play Console → Uygulama içeriği → Uygulama erişimi'ne örnek verili bir üye
  hesabının e-posta ve şifresini yazın.
- **Görseller:** 512×512 simge, 1024×500 tanıtım görseli ve en az iki telefon ekran görüntüsü.

### Bu ortamda denenenler, denenmeyenler

Denenen: Android projesinin üretilmesi, `assembleDebug` ile APK derlenmesi (Firebase dosyasıyla ve dosyasız);
APK'nın paket adı, hedef sürüm (API 36), izinleri, simgeleri ve içine konan sayfalar kontrol edildi. Sunucu
tarafında Firebase'e gönderim (imzalı belirteç, mesaj biçimi, silinmiş telefonun unutulması) birim testleriyle
denendi.

Denenmeyen: gerçek bir telefonda ya da emülatörde çalıştırma (bu ortamda donanım sanallaştırma yok), Play Console'a
yükleme ve gerçek bir Firebase projesine gönderim. İlk kapalı testte yukarıdaki listeye bakın.


## Codemagic ile derleme (Mac gerekmez)

`codemagic.yaml` iki iş tanımlar:
- **iPhone → TestFlight:** uygulamayı derler ve App Store Connect'e yükler.
- **Android → Google Play:** `.aab` dosyasını derler ve Play'in dahili test kanalına yükler.

Codemagic kişisel hesaplara ayda 500 dakika ücretsiz Mac derlemesi veriyor; bir derleme 10–15 dakika sürer. Derleme
numarasını Codemagic kendisi bulur: mağazadaki en yeni sürüm + 1. Yukarıdaki "Her sürümde" adımlarındaki elle numara
artırma işi bu yolda gerekmez.

### Bir kez yapılacaklar

1. **Hesap:** [codemagic.io](https://codemagic.io)'ya GitHub ile gir, `s2000Coaching` deposunu ekle. Yapılandırma
   olarak "codemagic.yaml" seçilir.
2. **Apple anahtarı.** Bunun için App Store Connect'te uygulama kaydı yapılmış olmalı (yukarıda 4. adım).
   1. App Store Connect → **Kullanıcılar ve Erişim → Entegrasyonlar → App Store Connect API** → yeni anahtar
      oluştur, rolü **App Manager** olsun.
   2. İnen **.p8** dosyası gizlidir; kimseyle paylaşma.
   3. Codemagic → **Team settings → Team integrations → Developer Portal → Manage keys** → anahtarı
      **`s2000 App Store Connect`** adıyla ekle: Issuer ID, Key ID ve .p8 dosyası.
3. **Uygulamanın Apple ID'si.** App Store Connect → uygulama → Uygulama Bilgileri → **Apple Kimliği** (bir sayı).
   Bunu `codemagic.yaml` içindeki `APP_STORE_APPLE_ID` satırına yaz. Gizli değil; istersen bana söyle, ben yazayım.
4. **Android yükleme anahtarı (bir kez, hiç kaybetme).**
   1. Kendi bilgisayarında oluştur:

      ```bash
      keytool -genkeypair -v -keystore s2000-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
      ```

   2. Codemagic → **Code signing identities → Android keystores** → dosyayı **`s2000 upload key`** adıyla yükle;
      şifreleri ve `upload` takma adını gir.
   3. Dosyanın ve şifrenin bir yedeğini güvenli bir yerde sakla. Play "App Signing" açık olduğu için kaybedersen
      Google'dan yenisini isteyebilirsin ama bu günler sürer.
5. **Google Play hizmet hesabı.**
   1. Google Cloud Console'da bir **hizmet hesabı** oluştur ve **JSON anahtarını** indir. Bu dosya gizlidir.
   2. Play Console → **Kullanıcılar ve izinler** → hizmet hesabının e-postasını davet et; uygulamaya "sürüm
      yayınlama" izni ver.
   3. Codemagic → **Environment variables** → **`google_play`** adlı bir grup aç, içine iki değişken ekle:
      - `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS`: hizmet hesabının JSON içeriği; **Secure** işaretli.
      - `GOOGLE_SERVICES_JSON`: Firebase'in `google-services.json` dosyasının base64 hâli. Bunu
        `base64 -w0 google-services.json` komutuyla çıkarırsın. Android bildirimleri için gerekli.
6. **İlk Android yüklemesi elle yapılır.** Google, yeni bir uygulamanın ilk sürümünü yalnızca Play Console'dan kabul
   ediyor.
   1. "Android → Google Play" işini bir kez çalıştır.
   2. Codemagic'te çıkan `.aab` dosyasını indir.
   3. Play Console → Test → Dahili test → Yeni sürüm ile yükle.
   4. Sonraki sürümler otomatik gider.

### Her sürümde

Codemagic → **Start new build** → işi seç ("iPhone → TestFlight" ya da "Android → Google Play") → Start.
- **iPhone:** derleme 10–20 dakika sonra TestFlight'ta görünür.
- **Android:** derleme dahili test kanalına taslak olarak düşer; Play Console'da "Yayınla" demek yeterli.

Sürüm adını (ör. 1.0.1) değiştirmek için `codemagic.yaml` içindeki `MARKETING_VERSION` (iPhone) ve `VERSION_NAME`
(Android) satırlarını değiştir.

## Telefon özelliklerinde denenenler, denenmeyenler

Denenen:
- Sunucu: ikondaki sayının bildirime eklenmesi (APNs `aps.badge`, FCM `notification_count`), telefonun "sayı kapalı"
  seçiminin saklanması, adım aktarımının yalnızca adımı yazıp kardiyoyu koruması (birim testleri ve gerçek API).
- Uygulama: ayarların saklanması, hatırlatma zamanlarının hesaplanması (birim testleri); Android derlemesi
  (`assembleDebug`) ve birleştirilmiş manifestte sağlık izinlerinden yalnızca `READ_STEPS` kalması; "Bu Telefonda"
  kartının 390 px ekranda görünümü.

Denenmeyen (gerçek telefon gerekir): Face ID / parmak izi penceresi, Apple Sağlık / Health Connect izni ve okuma,
ikondaki sayı, hızlı eylemler ve yerel hatırlatmaların gerçekten çalması. İlk TestFlight / dahili test sürümünde
Profil → Bildirimler → Bu Telefonda'daki her ayarı bir kez açıp deneyin.
