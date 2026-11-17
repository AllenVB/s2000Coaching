# Tasarım geliştirme planı

Bu dosya, sitenin tasarımının hangi sırayla ve neye bakılarak iyileştirildiğini tutar. Her faz kendi PR'ında,
önce/sonra ölçümüyle yapılır; bitenlerin yanındaki not, neyin ölçüldüğünü söyler.

## İlkeler

1. **Önce okunabilirlik, sonra süs.** Kalabalık hissinin büyük kısmı bölüm sayısından değil küçük ve soluk yazıdan geliyordu.
2. **Her ekranın tek ana işi olsun.** Üyede "bugünü kaydet", yönetimde "bugün ne bekliyor".
3. **Telefonda başla**, masaüstüne büyüt.
4. **Her adım ölçülebilir ve geri alınabilir.**

## Başlangıçta ölçülenler

| Alan | Bulgu |
| --- | --- |
| Performans | Tek paket: 936 kB (250 kB sıkıştırılmış); ziyaretçi yönetim kodunu da indiriyor |
| Yazı | 203 yerde 9–11px yazı; soluk metin birkaç zeminde WCAG 4,5:1'in altında; açık "kağıt" bantta turuncu yazı 2,55:1 |
| Odak | Özel odak halkası yok |
| Geçişler | Sayfalar arası animasyon yok |
| Ana sayfa | 10 bölüm, 390px'te 14,3 ekran |
| Üye profili | Tek sayfa 2.033px |
| Yönetim | Panelde benzer uyarı listeleri, üye detayında 11 sekme, uzun Ayarlar |
| Dil | Ana sayfa "sen", üye alanı "siz" |

## Fazlar

- [x] **Faz 0 · Okunabilirlik temeli.** Soluk metin kontrastı (koyu: `#938379`, kağıt bandı: `#6c5b53`); kağıt bandında turuncu
  `#ae3400` (hem yazı hem dolu düğme, tüm zeminlerde ≥4,5:1); 12px altı yazı yok (203 yer); tek görünür odak halkası;
  dar ekranda sekme çubuğu için kısa adlar. Kurallar `src/designRules.test.ts` ile CI'da korunuyor.
- [x] **Faz 1 · Akıcılık ve hız.** Üye ve yönetim alanı ayrı indirmelere bölündü (`routes/areas.ts`): ana paket 913 → 541 kB
  (sıkıştırılmış 244 → 162 kB), ziyaretçi 40 sayfanın kodunu indirmiyor. "Giriş Yap" üzerine gelince ve giriş sayfası boştayken iki
  paket önceden iniyor, tıklama beklemiyor. Sayfa değişiminde 180 ms'lik kısa bir yükselme ve solma var; sistemde "hareketi azalt"
  açıksa kapalı. Paket yüklenirken iskelet 150 ms sonra görünüyor, hızlı yüklemede hiç görünmüyor. Güncelleme sonrası eski sekmenin
  kaybolmuş paket adını istemesi bir kez otomatik yenilemeyle çözülüyor (iki kez başarısız olursa döngüye girmeden hata ekranı), son
  güvenlik ağı olarak `ErrorBoundary` var. *Yapılmayanlar:* resimlerde yapılacak bir şey çıkmadı (ana sayfadaki tek dış resim zaten
  gecikmeli yükleniyor ve boyutu sabit; diğerleri kimlik doğrulamalı `fetch` ile gelen blob'lar, `loading="lazy"` bir şey
  kazandırmaz). Sayfa *içindeki* 46 iskeletin içeriğe yumuşak geçişi yapılmadı; Faz 2'de o sayfalara zaten dokunulacak.
  Mobil Lighthouse ölçülmedi (bu ortamda yok); ölçü olarak paket boyutu kullanıldı.
- [ ] **Faz 2 · Üye alanı.** *Yapıldı:* Günlük Kayıt'ın antrenman tablosu yana kaydırmayan hareket listesine döndü (390px'te tablo 324px'lik
  kutuda 610px'ti: 2 set görünüyordu, 320–360px'te yalnızca 1); kutular 32 → 44px, tekrar ve kilo aynı boyutta, birim kutunun içinde;
  üye ve yönetim başlığı telefonda iki satıra sarıyordu (125px), artık tek satır (73px). Profil üç bölüme ayrıldı (Genel, Bildirimler, Güvenlik; adreste `?bolum=`): tek sayfa 2.036px'ten bölüm başına ~1.050px'e indi;
  Hesabı Sil kartı Güvenlik'te. Kalan "size" biçimleri "sana"ya çevrildi ve testle korunuyor. "Bugün" kartı (`TodayCard`) zaten vardı.
  *Kalan:* yönlendiren boş durumlar (`EmptyState`/`ErrorState`); etiketler için adlandırma sözlüğü; sayfa içi iskeletlerin içeriğe geçişi.
- [ ] **Faz 3 · Yönetim.** *Yapıldı:* panelde üst üste üç bekleyen listesi tek "Bekleyenler" kartında üç sekme oldu; üye detayının 12 sekmesi
  4 gruba (Üye, Program, Takip, Gelişim) indi, adresler aynı. Üye listesinde arama ve süzgeç zaten vardı. Ayarlar tek uzun kaydırma yerine dört sekme (Hesap, E-posta, İndirim kodları, Site; adreste `?bolum=`). Ölçüm geçmişi tablosu telefonda tarih başına karta döndü (masaüstünde tablo). Günlük alım tablosu da telefonda kart. Aylık veri
  ay başına iki sütunlu bir kart; yana kaydırmıyor.
- [ ] **Faz 4 · Ana sayfa.** *Yapıldı:* "Doğal yoldan" bandı ikinci sıraya alındı, ilk dört bölüm koyu/açık/koyu/açık; "Dijital Altyapı"
  bölümü kaldırıldı; fiyat kartları telefonda yana kaydırmalı; telefonda sabit "Başla" düğmesi. *Kalan:* ekran sayısı hâlâ ~13 (hedef ~10);
  bölüm birleştirme/silme içerik kararıdır, onay olmadan yapılmaz.
- [ ] **Faz 5 · Mobil uygulamaya hazırlık (tasarım tarafı).** *Yapıldı:* çentik ve ana çubuk için güvenli alanlar (`safe-*`);
  yükseklikler `dvh` (iOS'un 100vh sorunu yok); uygulamada klavye açılınca sayfa klavyenin üstüne sığar ve alt sekme çubuğu
  çekilir (`@capacitor/keyboard`). *Kalan:* iOS'ta kenardan kaydırarak geri gitme (sayfalarda geri bağlantıları var; hareket
  için Xcode tarafında küçük bir değişiklik gerekir, cihazda denenmeli).
- [x] **Faz 6 · Arama görünürlüğü, hız ve erişilebilirlik taraması.** Başlık, açıklama, anahtar sözcükler, canonical, Open Graph/Twitter,
  JSON-LD, `robots.txt`, `sitemap.xml`, paylaşım görseli; üye/yönetim/giriş `X-Robots-Tag: noindex` (Caddy) ve sayfa başına sekme başlığı.
  Başlangıç JS+CSS ~174 → ~126 kB (gzip): giriş, hesaplayıcılar, yasal sayfalar ve ödeme penceresi ayrı indirme; Google Fonts yerine
  kendi sunucumuzdan yazı tipi (dış istek 0). 188 sayfa/genişlik taraması (yatay kayma, konsol hatası, etiket, h1, 40px altı hedef):
  küçük hedefler, adsız düğme, sepet/ödeme penceresinde klavye (Esc, `inert`, `role=dialog`) düzeltildi. Gerçek hesapla görülmedi.

- [x] **Marka adı.** Sitedeki ad "S2000 Coaching" yerine "Süleyman Emre ARLI" (üst bilgi, alt bilgi, sekme başlıkları, arama etiketleri, paylaşım görseli,
  uygulama simgesi "SA", e-posta konuları ve imzaları, plan çıktısı). Alan adı (s2000coaching.me) ve teknik adlar (oturum anahtarları, önbellek,
  veritabanı, Docker) bilerek aynı kaldı: değişirse herkes oturumdan düşer. Veritabanında koçun yazdığı metinler (yasal metinler, Site ayarları)
  koçun Ayarlar → Site ekranından elle güncellenmelidir.
- [x] **Sadeleştirme · Planlar, sürükle bırak, PDF.** Yönetim 6 sayfa: Panel, Öğrenciler (liste + toplu veriler), Planlar (antrenman, beslenme,
  kardiyo şablonları + hareket kataloğu), Mesajlar, Satış (başvurular, siparişler, kuponlar), Site (ziyaretçiler, içerik, hesap). Öğrenci
  dosyası: Özet (dikkat, aktif planlar, son 30 gün, ölçümler, haftalık takip, mesaj ve not kısa yolları, üyelik, anket), Planlar, Takip,
  İletişim, Bilgiler. Üye 5 sayfa: Planlarım (Antrenman / Beslenme / Kardiyo), Ölçümlerim, Günlük, Mesajlar, Profil. Eski adresler yeni yerlere
  yönleniyor (`/yonetim/uyeler/...`, `/uye/programlarim`, çıktı sayfaları). Planlar sürükle bırakla kuruluyor: gün/öğün ve hareket/besin
  tutma yerinden taşınıyor, günler arasında da; klavyeyle (Boşluk, oklar) ve telefonda çalışıyor, sıra sunucuya tek parça gidiyor. Kardiyo
  planı yeni (şablon, öğrenciye kopya, aktif plan). Basılı çıktı sayfaları yerine PDF: tarayıcıda üretiliyor (Inter, Türkçe harfler),
  telefonda paylaşım menüsüyle, masaüstünde indirme olarak; jsPDF yalnızca indirirken yükleniyor. Menü geçişlerinde kısa çapraz solma
  (View Transitions, destekleyen tarayıcıda), öğrenci dosyasında sekme içeriği soluyor; "hareketi azalt" açıksa ikisi de kapalı.
- [x] **Koçun zamanı.** Haftalık değerlendirme kartında haftanın sayıları (plana göre antrenman, kilo ve değişimi, yemek kaydı,
  adım, kardiyo) ve "Özeti yanıta ekle" ile yanıtın ilk taslağı. Plan geçmişi: her plan değiştiği her günün sonundaki hâliyle
  saklanıyor (plan başına son 90 gün), "Geçmiş" düğmesi o günleri gösteriyor ve "Bu hâlini geri yükle" o günü yeni bir plan olarak
  ekliyor (öğrencinin aktif planı değişmez). Hızlı revize: antrenmanda tüm
  ağırlıklar ±2,5 kg, +%5 ya da deload için −%10 (yarım kiloya yuvarlanır); beslenmede ±100/200 kcal (fark karbonhidrattan).
- [x] **Üyeyi tutma.** Antrenman gününde her hareketin altında üyenin kendi ilerlemesi: son antrenmanlardaki en yüksek
  ağırlığın küçük çizgisi ve "40 kg → 45 kg (+5 kg)". Dinlenme sayacı bitince sesli uyarı; uygulamada telefon kilitliyken de
  bildirim ("Dinlenme bitti · Sıradaki set: …"). Hatırlatmalar (haftalık takip, ölçüm, aylık veri, üyelik) zaten vardı;
  uygulamanın bildirimleriyle artık telefona da gidiyor.
- [x] **Boş ekranlar.** "Henüz yok" diyen ekranlar artık bir sonraki adımı söylüyor: plan yokken anket ve yemek kaydı,
  ölçüm yokken nasıl tartılacağı, koç tarafında öğrenci listesi, haftalık takip, antrenman kayıtları ve notlar. Ana sayfa
  8 bölüm (Giriş, Doğal yoldan, Birebir ilgi, Nasıl çalışır, Paketler, Ücretsiz değerlendirme, SSS, Son çağrı); daha
  kısaltmak içerik kararı, koçun onayını bekliyor.

## Yapılmayacaklar

Yeniden markalama, tasarımı baştan yazma, onay olmadan içerik/bölüm silme.

## Açık kararlar

1. ~~Ses tonu~~ Karar verildi: tek ses, "sen" (Faz 2, merge edildi).
2. Koyu tema ve açık "kağıt" bantlar marka olarak kalıyor; tek tema. (Varsayım, itiraz edilmedi.)
3. Ana sayfada birleşebilecek bölümler. Faz 4'te sorulacak.
