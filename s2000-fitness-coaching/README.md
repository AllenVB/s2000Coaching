# S2000 Fitness Coaching — mobil uygulama (React Native / Expo)

Öğrencilerin ve koçun telefondan kullandığı uygulama. Site (`frontend/`) satış ve tanıtım için kalır; öğrenciler
programlarına bu uygulamadan girer. Koç hem sitedeki yönetim panelinden hem bu uygulamadan girebilir.

Uygulama sitenin kullandığı **aynı sunucuyu** (`backend/`, `https://s2000coaching.me`) kullanır: veriler ortaktır,
birinde yapılan değişiklik ötekinde görünür.

## Şu an neler var

- **Giriş:** Öğrenci / Koç seçimi; öğrenci için "Şifremi unuttum" (e-postaya gelen kodla şifre belirleme). Uygulamada
  üye olma yok: öğrencinin hesabını koç açar.
- **Öğrenci → Planlarım:** antrenman günleri, gün ayrıntısı (her set: tekrar, ağırlık yüzdesi, set türü, drop, küme,
  süper set, not), beslenme (antrenman/dinlenme günü, hedefler, öğünler), kardiyo. Aşağı çekince yenilenir.
- **Koç → Öğrenciler:** liste ve Türkçe harf duyarlı arama.
- Oturum telefonun güvenli kasasında (iOS Keychain / Android Keystore) tutulur.

Sırada: antrenman kaydı, ölçümler ve fotoğraflar, mesajlar, bildirimler, Face ID; koç için öğrenci dosyası ve mesajlar.

## Çalıştırma (geliştirme)

```bash
cd s2000-fitness-coaching
npm ci
npm start
```

Telefona **Expo Go** uygulamasını kur, terminaldeki QR kodu okut. Varsayılan olarak canlı sunucuya bağlanır. Kendi
bilgisayarındaki sunucuyla denemek için:

```bash
EXPO_PUBLIC_API_BASE_URL=http://BILGISAYARIN-IP:7001 npm start
```

## Kontroller

```bash
npm run lint
npm run typecheck
npm test
```

## Yapı

- `src/app/` — ekranlar (expo-router: dosya adı = adres). `giris`, `uye/` (öğrenci), `koc/` (koç), `antrenman/[dayId]`.
- `src/lib/` — API istemcisi, oturum, veri sorguları, plan okuma yardımcıları (testleri yanında).
- `src/components/` — ortak arayüz parçaları.
- Veri tipleri ve yardımcılar **siteyle ortaktır**: `@/types/...` doğrudan `frontend/src/types` klasörünü okur (kopya
  yok). Bu yüzden uygulama bu depoda, `frontend/` ile yan yana durur.

Klasör adında boşluk yok, çünkü iOS/Android derleme araçları boşluklu yolları sevmiyor. Uygulamanın görünen adı
"S2000 Fitness Coaching".

## Mağaza

Uygulama kimliği `me.s2000coaching.app`, yani mağazadaki mevcut uygulamanın yerine **güncelleme** olarak çıkacak;
öğrenciler yeniden indirmez. Sürüm bu uygulamaya geçene kadar mağaza derlemeleri `frontend/` içindeki mevcut uygulamadan
yapılmaya devam eder (`codemagic.yaml`). Paket sürümleri en az iki haftalık ve sabittir (`.npmrc`: `legacy-peer-deps`,
vitest'in eş bağımlılıkları yüzünden).
