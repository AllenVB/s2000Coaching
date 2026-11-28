# Mağaza başvurusu: App Store ve Google Play

Uygulamayı mağazalara gönderirken formlara yazılacak her şey bu sayfada. Derleme ve imzalama adımları
`docs/mobil-uygulama.md` dosyasında.

## Sıra

1. **Deploy** tamamlanmış olmalı. Uygulama canlı sunucuyla konuşur; sunucu eskiyse uygulama yanlış çalışır.
2. **Yasal metinler yayında** olmalı: Yönetim → Site → Yasal Sayfalar.
   - Önce adını, e-postanı ve adresini yaz.
   - Sonra "Hazır metni kullan" ile **KVKK Aydınlatma Metni**, **Sağlık Verisi Açık Rıza Metni** ve **Kullanım Koşulları**'nı doldur.
   - Okuyup kaydet.
3. **Firebase** kurulmuş olmalı. Yoksa Android'de bildirim gelmez. Adımlar `docs/mobil-uygulama.md` dosyasındaki "Bildirimler (Firebase)" bölümünde.
4. **İnceleme hesabı** hazır olmalı (aşağıda).
   Uygulamaları Mac'siz derleyip mağazalara yüklemek için: `docs/mobil-uygulama.md` → "Codemagic ile derleme".
5. **Google Play** kapalı testi: en az 12 kişi, 14 gün kesintisiz. Bu sırada gerçek telefonlarda dene.
6. **Apple**: TestFlight ile dene, sonra incelemeye gönder.

## İnceleme hesabı (Apple ve Google için)

Uygulama girişsiz açılmaz. İnceleyen kişinin giriş yapıp içini görebileceği bir öğrenci hesabı gerekir; yoksa
başvuru reddedilir.

1. Senin kontrol ettiğin bir e-posta kullan. Gmail'de `adin+inceleme@gmail.com` gibi bir adres aynı kutuna gelir.
2. **Sitede** (uygulamada "Üye Ol" yok) **Üye Ol** ile bu e-posta ve güçlü bir şifreyle hesap aç. Doğrulama kodu e-postana gelir.
3. Yönetim → Planlar'dan bu hesaba bir antrenman, beslenme ve kardiyo planı ver ("Öğrencilere ver").
4. Bu hesapla bir kez gir:
   - sağlık verisi açık rızasını ver;
   - bir aylık ölçü gir;
   - bir antrenman kaydet;
   - sana bir mesaj yaz.

   Böylece inceleyen kişi boş ekranlar görmez.
5. E-posta ve şifreyi aşağıdaki "İnceleme notu" ile birlikte forma yaz. Hesabı mağazada yayında kaldığı sürece silme.

## Ekran görüntüleri

`ekran-goruntuleri/` klasöründe hazır (örnek öğrenci verisiyle):

| Dosya | Ne gösteriyor |
|---|---|
| 01-antrenman-gunu | Bir antrenman günü: set türleri, açıklama balonu, dinlenme sayacı, kilo grafiği |
| 02-antrenman-girisi | Antrenman girişi: geçen sefer, kiloları aktar, alttaki Kaydet |
| 03-gecmis-verilerim | Geçmiş Verilerim: son 3 ay, her setin tekrar ve kilosu |
| 04-olcumlerim | Aylık ölçüler ve otomatik hesaplanan değerler |
| 05-mesajlar | Koçla mesajlaşma |

- **App Store:** `ios/` klasöründeki dosyalar. Boyut 1320×2868 (6,9" iPhone). Apple bunları küçük ekranlar için kendisi ölçekliyor.
- **Google Play:** `android/` klasöründeki dosyalar. Boyut 1080×2400. Play en az 2, en fazla 8 görüntü istiyor.

## Mağaza sayfası metinleri

**Uygulama adı** (en fazla 30 karakter): `S. Emre Arlı Online Koçluk`

**Alt başlık / kısa açıklama** (Apple 30, Google 80 karakter):
- Apple: `Antrenman, beslenme ve takip`
- Google: `Koçunun hazırladığı antrenman ve beslenme planın, kayıtların ve ilerlemen tek yerde.`

**Açıklama:**

```
Süleyman Emre Arlı'nın online koçluk öğrencileri için uygulama.

Koçunun sana özel hazırladığı antrenman, beslenme ve kardiyo planların her an elinin altında. Antrenmanını yaparken setlerini, tekrarlarını ve kilolarını gir; geçen sefer ne yaptığını gör, ilerlemeni takip et.

• Antrenman planın: her hareketin setleri, tekrar aralıkları ve set türleri (ısınma, kası hissetme, tükeniş, backoff). Her set türünün ne demek olduğu tek dokunuşla açıklanır.
• Antrenman Verilerim: tarihi seç, o günün hareketlerine tekrar ve kilonu yaz. Geçen seferki kilolar hazır gelir.
• Geçmiş Verilerim: son 3 ayın tüm antrenmanları, her setiyle.
• Ölçümlerim: aylık vücut ölçüleri, haftalık takip ve ilerleme fotoğrafları. Vücut yağ oranı, yağsız kütle ve FFMI otomatik hesaplanır.
• Beslenme planın: öğünler, miktarlar ve günlük hedefler.
• Öğün fotoğrafları: yediğin öğünün fotoğrafını çek, koçun tabağını görsün.
• Koçunla mesajlaşma: soru sor, fotoğraf veya sesli mesaj gönder, hareket formun için geri bildirim al.
• Bildirimler: koçundan mesaj geldiğinde ve hatırlatmalarda haberin olur.
• İnternet yokken de son planın açılır; kaydettiğin antrenman bağlantı gelince gönderilir.
• Planını PDF olarak indirebilirsin.

Uygulamayı kullanmak için koçluk üyeliğin olması gerekir.

Bu uygulama bir sağlık hizmeti değildir; tanı veya tedavi amacı taşımaz. Bir sağlık sorunun varsa programa başlamadan önce hekimine danış.
```

**Anahtar kelimeler** (Apple, en fazla 100 karakter, virgülle):
`koçluk,fitness,antrenman,beslenme,diyet,vücut geliştirme,program,spor,kilo,ölçü,takip`

**Kategori:** Sağlık ve Fitness (Health & Fitness)

**Bağlantılar:**
- Gizlilik politikası: `https://s2000coaching.me/yasal/kvkk`
- Destek: `https://s2000coaching.me`
- Hesap silme (Google Play istiyor): `https://s2000coaching.me/yasal/kvkk`. Metnin 7. maddesi silme talebinin nasıl yapılacağını anlatıyor.

## İnceleme notu (App Review Information / App access)

```
This app is for the online coaching clients of Süleyman Emre Arlı, a personal fitness coach. Clients see the
training, nutrition and cardio plans the coach writes for them, log their workouts and measurements, and message
the coach.

There are no purchases in the app. Coaching memberships are arranged directly with the coach; the app neither sells
nor links to a purchase.

Demo account (a client with sample plans and records):
E-mail: <e-posta>
Password: <şifre>

Account deletion: Profile (Profil) → Security (Güvenlik) → "Hesabımı sil".
Health data (measurements, photos) is only collected after the separate explicit consent shown in Measurements.
Apple Health: optional and off by default. Profile (Profil) → Notifications (Bildirimler) → "Adımlarımı telefondan
al" reads the daily step count only (nothing else) and writes it to the client's step log, which their coach sees.
The app never writes to Apple Health.
```

## Apple "App Privacy" (Uygulama Gizliliği) cevapları

- **Veri topluyor musun?** Evet.
- **İzleme (tracking) yapıyor musun?** Hayır.
- Aşağıdaki türlerin hepsi için:
  - Amaç: **App Functionality** (Uygulama İşlevi);
  - **Linked to user** (kullanıcıyla ilişkili): Evet;
  - **Used for tracking**: Hayır.

| Tür | Alt tür |
|---|---|
| Contact Info | Name, Email Address, Phone Number |
| Health & Fitness | Health, Fitness (Apple Sağlık'tan okunan günlük adım sayısı dahil; öğrenci açarsa) |
| User Content | Photos or Videos, Audio Data, Other User Content (mesajlar) |
| Identifiers | User ID |
| Purchases | Purchase History (üyelik durumu) |

Usage Data, Diagnostics, Location, Financial Info, Browsing History: **toplanmıyor**.
- Face ID / parmak izi verisi uygulamaya hiç gelmez (telefon doğrular); "toplanan veri" sayılmaz.
- **HealthKit:** Apple, HealthKit kullanan uygulamalardan sağlık özelliğinin arayüzde açıkça görünmesini ve gizlilik
  politikasında anlatılmasını ister. Profil → Bildirimler → Bu Telefonda → "Adımlarımı telefondan al" bu özelliktir;
  İnceleme notuna da aşağıdaki satır eklendi.
- Uygulamada ziyaretçi sayacı çalışmaz.
- Kart bilgisi uygulamaya hiç gelmez.

## Google Play "Veri güvenliği" (Data safety) cevapları

- **Veri toplanıyor mu?** Evet.
- **Paylaşılıyor mu?** Hayır. Hizmet sağlayıcılara (barındırma, bildirim) aktarım "paylaşım" sayılmaz.
- **Aktarımda şifreli mi?** Evet (HTTPS).
- **Kullanıcı silme isteyebiliyor mu?** Evet. Uygulama içinden ve yukarıdaki web bağlantısından.

| Kategori | Tür | Zorunlu mu | Amaç |
|---|---|---|---|
| Kişisel bilgiler | Ad, E-posta adresi, Telefon numarası | Zorunlu | Uygulama işlevi, Hesap yönetimi |
| Sağlık ve fitness | Sağlık bilgisi, Fitness bilgisi (Health Connect'ten günlük adım dahil) | İsteğe bağlı (açık rıza) | Uygulama işlevi |
| Fotoğraflar ve videolar | Fotoğraflar | İsteğe bağlı | Uygulama işlevi |
| Ses dosyaları | Ses kayıtları | İsteğe bağlı | Uygulama işlevi |
| Mesajlar | Diğer uygulama içi mesajlar | İsteğe bağlı | Uygulama işlevi |
| Cihaz veya diğer kimlikler | Bildirim için cihaz kimliği | İsteğe bağlı | Uygulama işlevi |

## Yaş derecelendirmesi

- **Apple:** soruların hepsine "Yok/None" cevabı verilir → **4+**.
- **Google:** İçerik derecelendirme anketinde kategori olarak **"Yardımcı Program, Üretkenlik, İletişim veya Diğer"** seçilir. Şiddet, cinsellik, kumar ve benzeri soruların hepsine "Hayır" denir. "Kullanıcılar birbiriyle etkileşim kurabiliyor mu?" sorusuna **Evet** denir: öğrenci koçla mesajlaşıyor. Sonuç genelde **Herkes / PEGI 3** çıkar.

## KVKK tarafında senin yapman gerekenler

Hazır metinler bir başlangıçtır, hukuki danışmanlık değildir. Bilmen gereken iki konu var:

- **Yurt dışına aktarım.** Sunucular İrlanda'da (Azure). Kanun buna standart sözleşme gibi bir güvence istiyor; bu sözleşme imzalanınca 5 iş günü içinde Kurula bildirilmesi gerekiyor.
  - Microsoft'un Türkiye için bu konuda bir sözleşme sunup sunmadığını Azure hesabından öğren.
  - Sunmuyorsa metinlerdeki açık rıza bu boşluğu kısmen kapatıyor. Kesin çözüm için bir avukata danış.
- **VERBİS.** Küçük işletmeler genelde kayıttan muaftır. Ancak "ana faaliyeti özel nitelikli veri işlemek" olanlar muaf değildir. Senin durumunu kesinleştirmek için VERBİS sayfasındaki muafiyet kararlarına bak ya da bir avukata sor.
