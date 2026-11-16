# Mobil uygulama fizibilitesi

Bu rapor, sitenin ileride mağazalarda (App Store, Google Play) bir uygulama olarak yayınlanabilmesi için
**bugün neyin hazır, neyin eksik olduğunu** kodun gerçek durumuna bakarak söyler. Kod yazılmadan önceki
karar dosyasıdır; her bulgunun yanında nereden öğrenildiği yazılı.

> Mağaza kuralları ve ücretleri sık değişir. "Doğrulanmalı" işaretli yerleri karar vermeden önce Apple ve
> Google'ın güncel metinlerinden kontrol edin; buradaki bilgi bu yazının yazıldığı zamandaki bilgidir.

## Kısa cevap

**Evet, uygun, ve yeniden yazmak gerekmiyor.** Site zaten bir PWA; kimlik doğrulama çerezsiz, başlıkla
yapılıyor; arayüz tek bir React kod tabanı. En düşük riskli yol, mevcut siteyi bir **Capacitor** kabuğuna
sarıp mağazalara göndermek. Ondan önce üç eksik giderilmeli (aşağıda "Mağaza öncesi zorunlular"); biri
(hesap silme) mağaza şartı olmasının yanında KVKK gereği de.

## Bugün hazır olanlar

| Konu | Durum | Kanıt |
| --- | --- | --- |
| Kurulabilir uygulama (PWA) | Hazır | `manifest.webmanifest`: `standalone`, `start_url: /uye`, 192/512 ikon, maskable; `index.html`'de `apple-touch-icon` ve `theme-color` |
| Çevrimdışı | Kısmen hazır | `sw.js` ana sayfayı ve dosyaları önbelleğe alıyor; plan çevrimdışı gösteriliyor, kaydedilen antrenman bağlantı gelince gönderiliyor (`lib/offline`, `useFlushPendingWorkouts`) |
| Telefon bildirimi | Web'de hazır | `sw.js` `push` ve `notificationclick` dinliyor; sunucuda VAPID ile Web Push (`PushService`, `WebPushGateway`) |
| Kimlik doğrulama | Mobil için uygun | Opak token `Authorization: Bearer` başlığıyla gidiyor, **çerez hiç yok** (backend'de `Cookie` kullanımı sıfır). Çerezsiz API, WebView'de ve yerel istemcilerde sorunsuz çalışır |
| Hata biçimi | Tutarlı | Tüm hatalar `{ messages: [...] }`; istemci tek yerden çözüyor (`lib/api.ts`) |
| Tek kod tabanı | Evet | React + TypeScript, tek paket; ayrı bir mobil arayüz yazılmaz |

## Seçenekler

| Yol | Ne demek | Emek | Mağazada | Risk |
| --- | --- | --- | --- | --- |
| **A. Yalnızca PWA** (bugün) | Ana ekrana ekleme, mağaza yok | Sıfır | Yok | Android'de iyi; iPhone'da bildirim yalnızca ana ekrana eklenmişse çalışır (doğrulanmalı) |
| **B. Capacitor kabuğu** (önerilen) | Mevcut site, yerel bir kabuğun içinde; yerel bildirim ve kamera eklentileri | Küçük-orta | Var | Düşük: arayüz aynı, yalnızca kabuk ve eklentiler yeni |
| C. React Native / Expo | Arayüzü yerel bileşenlerle yeniden yazmak | Büyük | Var | Orta: iki arayüz, iki bakım yükü |
| D. Flutter | Sıfırdan yeniden yazmak | Çok büyük | Var | Yüksek: mevcut her ekran bir daha yazılır |

**Öneri: A'dan B'ye.** Kullanıcılar önce PWA'yı kullanır, mağaza ihtiyacı doğunca aynı kod B ile sarılır.
C ve D, yalnızca "yerel hissi" PWA'nın veremediği bir ihtiyaç doğarsa düşünülmeli; antrenman kaydı ve
ölçüm girişi bu sınıfta değil.

## Mağaza öncesi zorunlular (B için)

> **Durum (Kasım 2026):** Capacitor iOS kabuğu, uygulama içinden hesap silme talebi, APNs bildirimleri ve uygulamada
> satışın gizlenmesi yapıldı. Kurulum ve TestFlight adımları: [mobil-uygulama.md](mobil-uygulama.md). Android kabuğu
> henüz eklenmedi (`npx cap add android` ve FCM bildirimleri gerekir).

Sıra önem sırasıdır. Hepsi aynı anda değil, kararla tek tek yapılabilir.

1. **Üye kendi hesabını silebilmeli.** *Şu an yok:* hesap silme yalnızca yönetici ucunda
   (`AdminMemberController.deleteMember`); üyenin tarafında karşılığı yok. Hesap oluşturmaya izin veren
   uygulamalarda uygulama içinden silme Apple'ın şartı (doğrulanmalı: App Review 5.1.1(v)) ve Google Play
   için de politika. Ayrıca KVKK'daki silme hakkının doğal karşılığı. **Emek: orta** (uç + onay ekranı +
   silinecek her şeyin dökümü; `MemberDataEraser` kancası zaten her tablo için var).
2. **CORS: kabuğun kaynağı.** *(Kısmen yapıldı: `deploy/docker-compose.yml` artık `CORS_ALLOWED_ORIGINS` değerini `.env`'den alıyor, örnek `.env.example`'da; kabuğun gerçek adresleri kesinleşince yazılır.)* `app.cors.allowed-origins` bir virgüllü liste ve yalnızca `PUBLIC_URL`'e
   ayarlı. Capacitor kabuğu kendi kaynağından (`https://localhost`, `capacitor://localhost`) istek atar;
   bunlar eklenmezse tüm istekler tarayıcı tarafında reddedilir. **Emek: küçük** (yalnızca yapılandırma).
3. **Yerel bildirim.** Web Push yalnızca tarayıcıda çalışır; kabuk içinde Android'de FCM, iOS'ta APNs
   gerekir. `PushGateway` arayüzü zaten gönderimi soyutluyor, ama abonelik tablosu Web Push'a özgü
   (`endpoint`, `p256dh`, `auth`). Yerel cihaz jetonu için ikinci bir tür ve ikinci bir `PushGateway`
   gerçeklemesi gerekir. **Emek: orta.**
4. **API sürüm politikası.** *(Yapıldı: mağaza sürümü `VITE_CLIENT_VERSION` ile `X-Client-Version` gönderir; sunucu `MIN_CLIENT_VERSION` altını 426 ile geri çevirir, başlık yoksa web'dir ve geçer. Varsayılan 0: hiçbir şey yapmaz.)* Tüm uçlar sürümsüz (`/api/...`). Web siteyi anında güncellersiniz; mağazadaki
   uygulama ise kullanıcıda haftalarca eski kalabilir. Eski bir uygulamayı kıran bir API değişikliği,
   düzeltilene kadar kullanıcıyı bozuk bir uygulamayla bırakır. Yol değiştirmek (`/api/v1`) şart değil;
   istemci sürümünü bildiren bir başlık ve "çok eski, güncelleyin" diyen bir cevap yeterli. **Emek: küçük**,
   ama **ilk mağaza sürümünden önce** yapılmalı, sonradan eklenemez (eski sürümler başlığı hiç göndermez).

## Mağaza politikası soruları (kod değil, karar)

- **Ödeme.** Kart ödemesi iyzico'nun sayfasına yönlendirerek yapılıyor. Apple, uygulama içinde dijital
  içerik satışında kendi ödeme sistemini şart koşuyor; birebir insan hizmeti ise ayrı bir istisna
  (doğrulanmalı: App Review 3.1.3(d)). Bu sitenin ürünü birebir koçluk, ama sınır yoruma açık;
  **gönderimden önce Apple'ın güncel metniyle netleştirin**, gerekirse ödemeyi uygulamada hiç
  göstermeyip yalnızca web'de bırakmak güvenli yoldur.
- **Sağlık verisi.** Kilo, ölçü ve fotoğraf KVKK'da özel nitelikli veri. Mağazalar bir gizlilik politikası
  adresi ve "hangi veri toplanıyor" beyanı ister; ikisi de metin işi, avukatla yazılmalı.
- **Hesap maliyeti.** Apple geliştirici programı yıllık, Google Play tek seferlik bir ücretle açılıyor
  (tutarlar doğrulanmalı).

## Sorun çıkarmayacak olanlar

- **Fotoğraf yükleme:** dosya seçici Capacitor WebView'inde çalışır, ek eklenti gerekmez; kameradan doğrudan
  çekmek istenirse bir eklenti eklenir.
- **Form videosu:** video yüklenmiyor, bağlantı gönderiliyor; yükleme sorunu yok.
- **Çevrimdışı antrenman kaydı:** mantık istemci tarafında, kabukta da aynen çalışır.
- **Derin bağlantılar:** `/uye/mesajlar`, `/uye/gunluk` gibi adresler zaten kararlı ve eski adresler
  yönlendiriyor; bildirimden doğru sayfaya düşmek için hazır.

## Önerilen sıra

1. Hesap silme ucu ve ekranı (mağazadan bağımsız olarak da gerekli).
2. İstemci sürüm başlığı ve "güncelleyin" cevabı (ilk mağaza sürümünden önce).
3. Bildirim kanalını (`member_notification`) yerel jetonlara bağlamak; kanal zaten teslimat türünden
   bağımsız yazıldı, yalnızca gönderimi eklenecek.
4. Capacitor kabuğu: yapılandırma, ikon/açılış ekranı, CORS kaynakları.
5. Mağaza metinleri, gizlilik politikası, ödeme kararı.
6. İç test (TestFlight / dahili test kanalı), sonra yayın.

İlk iki madde mağaza kararı verilmeden de yapılabilir ve değer taşır; üçüncüsünden itibaren karar gerekir.
