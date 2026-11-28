/**
 * Ready-made legal texts the coach can start from (Site → Yasal Sayfalar → "Hazır metni kullan"). They are drafted
 * from the law and the Authority's guidance, for what this site and app actually do, and are filled with the coach's
 * own details; the coach reads them and publishes. They are not legal advice, and the screen says so.
 *
 * Sources followed:
 * - 6698 sayılı KVKK, m. 5, 6 (7499 sayılı Kanunla değişik, yürürlük 01.06.2024), 9, 10, 11, 13;
 * - Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ (RG 10.03.2018);
 * - Kurulun 18.02.2026 tarihli, 2026/347 sayılı İlke Kararı: aydınlatma metni ile açık rıza metni ayrı düzenlenir,
 *   iç içe ya da tek onayla sunulmaz (so the health-data consent is a page of its own, "acik-riza").
 *
 * What they describe has to stay true: if the hosting, the payment provider or what is collected changes, the text
 * changes with it.
 */

export interface LegalTemplateDetails {
  /** The data controller: the coach, a natural person. */
  name: string
  /** Where requests under KVKK m. 11 are sent. */
  email: string
  /** The postal address, for written requests. */
  address: string
  /** The site, e.g. s2000coaching.me. */
  site: string
}

/** Which legal pages have a ready-made text. */
export const TEMPLATE_SLUGS = ['kvkk', 'acik-riza', 'kullanim-kosullari'] as const

export function hasTemplate(slug: string): boolean {
  return (TEMPLATE_SLUGS as readonly string[]).includes(slug)
}

function today(): string {
  return new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function legalTemplate(slug: string, d: LegalTemplateDetails): string | null {
  if (slug === 'kvkk') return privacyNotice(d)
  if (slug === 'acik-riza') return healthConsent(d)
  if (slug === 'kullanim-kosullari') return terms(d)
  return null
}

function privacyNotice({ name, email, address, site }: LegalTemplateDetails): string {
  return `KİŞİSEL VERİLERİN İŞLENMESİNE İLİŞKİN AYDINLATMA METNİ VE GİZLİLİK POLİTİKASI

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ uyarınca, ${site} internet sitesi ve mobil uygulaması (birlikte "Platform") üzerinden sunulan online koçluk hizmeti kapsamında kişisel verilerinizin nasıl işlendiğini açıklamak için hazırlanmıştır. Bu metin bir bilgilendirmedir; sizden onay istemez. Sağlık verileriniz için açık rızanız ayrıca ve ayrı bir metinle ("Sağlık Verisi Açık Rıza Metni") istenir.

1. VERİ SORUMLUSU
Veri sorumlusu: ${name}
Adres: ${address}
E-posta: ${email}
Web: https://${site}

2. İŞLENEN KİŞİSEL VERİLER
Platformu nasıl kullandığınıza göre aşağıdaki veriler işlenir:
- Kimlik: ad, soyad, yaş, cinsiyet.
- İletişim: e-posta adresi, telefon numarası.
- Müşteri işlem: satın alınan paket, sipariş ve ödeme durumu, üyelik başlangıç ve bitiş tarihleri, koçla yazışmalar. Kart bilgileriniz Platformda tutulmaz; kartla ödemede bilgileri doğrudan lisanslı ödeme kuruluşu alır.
- Spor ve yaşam tarzı: hedefleriniz, antrenman geçmişiniz, ekipman bilgisi, antrenman programınız ve girdiğiniz antrenman kayıtları (tekrar, kilo), adım ve kardiyo kayıtları (mobil uygulamada isterseniz telefonunuzun sağlık uygulamasından — Apple Sağlık ya da Health Connect — yalnızca günlük adım sayınız okunur; başka hiçbir sağlık verisi okunmaz ve sağlık uygulamasına veri yazılmaz), beslenme kayıtları ve öğün fotoğrafları.
- Sağlık (özel nitelikli kişisel veri): boy, kilo, vücut çevre ölçüleri, bunlardan hesaplanan vücut yağ oranı tahmini, başlangıç anketindeki sağlık soruları (ör. hastalık, sakatlık, ilaç kullanımı), haftalık ve günlük durum bildirimleri (enerji, uyku, motivasyon, stres), ilerleme fotoğrafları ve mesajlarda paylaştığınız fotoğraf ve ses kayıtları. Bu veriler yalnızca açık rızanız bulunduğunda işlenir.
- Görsel ve işitsel: ilerleme ve öğün fotoğrafları, mesajlarda gönderdiğiniz fotoğraf ve ses kayıtları.
- İşlem güvenliği: oturum bilgisi, giriş kodları, uygulama bildirimleri için cihazınıza ait bildirim anahtarı. Mobil uygulamada yüz tanıma ya da parmak iziyle girişi açarsanız biyometrik veriniz Platforma hiç gelmez; doğrulamayı telefonunuz yapar ve giriş bilgileriniz yalnızca telefonunuzun güvenli kasasında saklanır.
- Ziyaret istatistiği: sitenin herkese açık sayfalarını ziyaretiniz çerezsiz ve kimliğinizi belirlemeden sayılır; IP adresiniz kaydedilmez, yalnızca yaklaşık ülke ve şehir bilgisi tutulur. Ön değerlendirme formunu doldurduğunuzda veya hesap açtığınızda hangi bağlantıdan geldiğiniz ve yaklaşık şehriniz kaydınızla birlikte saklanır.

3. İŞLEME AMAÇLARI VE HUKUKİ SEBEPLER
- Üyeliğinizin kurulması, paketin satışı, size özel antrenman ve beslenme planının hazırlanması, koçla iletişim, hatırlatma ve bildirimlerin gönderilmesi: sözleşmenin kurulması ve ifası (KVKK m. 5/2-c).
- Fatura, muhasebe ve vergi kayıtlarının tutulması, yetkili makamların taleplerinin karşılanması: hukuki yükümlülüğün yerine getirilmesi (KVKK m. 5/2-ç).
- Hesap ve sistem güvenliği, kötüye kullanımın önlenmesi, hizmetin iyileştirilmesi için kimliksiz ziyaret istatistikleri: meşru menfaat (KVKK m. 5/2-f), temel hak ve özgürlüklerinize zarar vermemek kaydıyla.
- Bir hakkın tesisi, kullanılması veya korunması (ör. uyuşmazlık hâlinde): KVKK m. 5/2-e.
- Sağlık verilerinizin ilerleme takibi ve programın size göre ayarlanması amacıyla işlenmesi: açık rızanız (KVKK m. 6). Rıza vermezseniz Platformun ölçüm, fotoğraf ve sağlık bildirimi bölümleri kapalı kalır; üyeliğin diğer kısımları çalışmaya devam eder.

4. TOPLAMA YÖNTEMİ
Veriler; Platformdaki formlar, başlangıç anketi, ölçüm, antrenman ve beslenme ekranları, mesajlaşma, ödeme adımı ve uygulama bildirim izni aracılığıyla, elektronik ortamda ve kısmen otomatik yollarla, doğrudan sizden toplanır.

5. AKTARIM
Kişisel verileriniz satılmaz ve reklam amacıyla kullanılmaz. Yalnızca hizmetin yürütülmesi için gerekli olduğu kadarıyla şu alıcı gruplarına aktarılır:
- Barındırma ve yedekleme hizmeti sağlayıcısı (Microsoft Azure; sunucular Avrupa Birliği'nde, İrlanda'da): Platformun ve yedeklerinin çalıştığı altyapı.
- E-posta gönderim hizmeti sağlayıcısı: giriş kodları ve hatırlatmaların iletilmesi.
- Bildirim hizmetleri (Apple Push Notification Service ve Google Firebase Cloud Messaging): mobil uygulamaya bildirim gönderilmesi. Bildirimlerde sağlık verisi yer almaz; yalnızca ne yapmanız gerektiği yazar.
- Lisanslı ödeme kuruluşu ve bankalar: ödemenin alınması.
- Yetkili kamu kurum ve kuruluşları ile yargı mercileri: kanunen zorunlu hâllerde.
Barındırma, yedekleme ve bildirim hizmetleri yurt dışında bulunduğundan verileriniz yurt dışına aktarılmaktadır. Bu aktarım KVKK m. 9'da öngörülen güvencelere (Kurulca ilan edilen standart sözleşme gibi) dayanılarak; bunun mümkün olmadığı hâllerde açık rızanıza dayanılarak yapılır.

6. SAKLAMA SÜRELERİ
- Hesap ve hizmet verileri: üyeliğiniz devam ettiği sürece. Hesabınızın silinmesini istediğinizde, kanunen saklanması gerekenler dışındaki tüm verileriniz (ölçümler, fotoğraflar, mesajlar, kayıtlar dâhil) en geç 30 gün içinde silinir.
- Öğün fotoğrafları: fotoğrafın ait olduğu günden itibaren 90 gün; bu süre sonunda kendiliğinden silinir.
- Fatura ve ödeme kayıtları: ilgili vergi ve ticaret mevzuatında öngörülen süre boyunca (genel olarak 10 yıl).
- Ziyaret istatistikleri: 400 gün.
- Yedekler: en fazla 14 gün; bu süre sonunda kendiliğinden silinir.

7. HESABINIZI VE VERİLERİNİZİ SİLME
Uygulamada Profil → Güvenlik bölümünden "Hesabımı sil" talebi gönderebilirsiniz. Uygulamaya erişemiyorsanız, kayıtlı e-posta adresinizden ${email} adresine "Hesap silme talebi" konulu bir e-posta göndermeniz yeterlidir. Talebiniz en geç 30 gün içinde sonuçlandırılır. Verilerinizin bir kopyasını Profil bölümündeki "Verilerimi indir" ile her zaman alabilirsiniz.

8. HAKLARINIZ (KVKK m. 11)
Veri sorumlusuna başvurarak şu haklarınızı kullanabilirsiniz:
a) Kişisel verilerinizin işlenip işlenmediğini öğrenme,
b) İşlenmişse buna ilişkin bilgi talep etme,
c) İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,
ç) Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,
d) Eksik veya yanlış işlenmişse düzeltilmesini isteme,
e) KVKK m. 7'deki şartlar çerçevesinde silinmesini veya yok edilmesini isteme,
f) (d) ve (e) bentlerine göre yapılan işlemlerin, verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,
g) İşlenen verilerin münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,
ğ) Kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme.

9. BAŞVURU
Başvurularınızı Türkçe olarak; yazılı şekilde ${address} adresine, kayıtlı elektronik posta (KEP) ile ya da Platformda kayıtlı e-posta adresinizden ${email} adresine iletebilirsiniz. Başvurunuz en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. İşlemin ayrıca bir maliyet gerektirmesi hâlinde Kişisel Verileri Koruma Kurulunca belirlenen tarife uygulanabilir.

10. ÇEREZLER VE CİHAZDA SAKLANAN BİLGİLER
Platform reklam veya izleme çerezi kullanmaz. Oturumunuzun açık kalması, uygulamanın internetsiz açılabilmesi ve titreşim gibi tercihleriniz için tarayıcınızda veya cihazınızda zorunlu bilgiler saklanır.

11. 18 YAŞINDAN KÜÇÜKLER
Hizmet 18 yaşından büyükler içindir. 18 yaşından küçükler hizmetten yalnızca veli veya vasisinin onayıyla yararlanabilir.

12. DEĞİŞİKLİKLER
Bu metin, işleme faaliyetlerinde değişiklik olduğunda güncellenir; güncel hâli her zaman https://${site}/yasal/kvkk adresindedir.

Son güncelleme: ${today()}`
}

function healthConsent({ name, email, site }: LegalTemplateDetails): string {
  return `SAĞLIK VERİLERİNİN İŞLENMESİNE İLİŞKİN AÇIK RIZA METNİ

Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 6. maddesi uyarınca özel nitelikli kişisel verilerinizin işlenmesi için açık rızanızı almak amacıyla, Aydınlatma Metni'nden ayrı olarak hazırlanmıştır. Verilerinizin nasıl işlendiğine dair ayrıntılı bilgi https://${site}/yasal/kvkk adresindeki Aydınlatma Metni'nde yer alır.

1. HANGİ VERİLER
Platformda kendi girdiğiniz veya paylaştığınız:
- boy, kilo ve vücut çevre ölçüleriniz ile bunlardan hesaplanan vücut yağ oranı tahmini,
- başlangıç anketindeki sağlık soruları (hastalık, sakatlık, ilaç kullanımı ve benzerleri) ve cevaplarınız,
- haftalık ve günlük durum bildirimleriniz (enerji, uyku, motivasyon, stres),
- ilerleme fotoğraflarınız,
- mesajlarda paylaştığınız fotoğraf ve ses kayıtları.

2. AMAÇ
Bu veriler yalnızca;
- size özel antrenman ve beslenme programının hazırlanması ve gerektiğinde güncellenmesi,
- ilerlemenizin sizin ve koçunuz tarafından takip edilmesi,
- programın sağlık durumunuza uygun ve güvenli olup olmadığının değerlendirilmesi
amacıyla işlenir. Reklam, profil satışı veya başka bir amaçla kullanılmaz.

3. KİMLER ERİŞEBİLİR
Verilerinize yalnızca siz ve veri sorumlusu koçunuz ${name} erişebilir. Platformun barındırıldığı altyapı sağlayıcısı (Microsoft Azure, Avrupa Birliği'nde, İrlanda'da) verilerin teknik olarak saklandığı yerdir; verileri kendi amaçları için kullanamaz.

4. YURT DIŞINDA SAKLANMA
Platformun sunucuları ve yedekleri Avrupa Birliği'nde (İrlanda) bulunduğundan, sağlık verileriniz yurt dışında saklanır.

5. RIZA VERMEMEK VE RIZAYI GERİ ALMAK
Açık rıza vermek zorunda değilsiniz. Rıza vermezseniz ölçüm, fotoğraf ve sağlık bildirimi bölümleri kapalı kalır; antrenman programınız, mesajlaşma ve üyeliğin diğer kısımları çalışmaya devam eder.
Rızanızı dilediğiniz zaman, gerekçe göstermeden geri alabilirsiniz. Bunun için koçunuza Platform üzerinden yazmanız ya da kayıtlı e-posta adresinizden ${email} adresine e-posta göndermeniz yeterlidir. Geri alma, o tarihten sonrası için geçerlidir; talep etmeniz hâlinde o güne kadar girilen sağlık verileriniz de silinir.

6. ÖNEMLİ NOT
Bu hizmet bir sağlık veya tıbbi hizmet değildir; tanı ve tedavi amacı taşımaz. Sağlık sorununuz varsa programa başlamadan önce hekiminize danışınız.

ONAY
"Onaylıyorum" düğmesine basarak; yukarıda sayılan sağlık verilerimin, belirtilen amaçlarla ${name} tarafından işlenmesine ve yurt dışında (Avrupa Birliği) bulunan sunucularda saklanmasına özgür irademle açık rıza verdiğimi beyan ederim.

Son güncelleme: ${today()}`
}

function terms({ name, email, site }: LegalTemplateDetails): string {
  return `KULLANIM KOŞULLARI

Bu koşullar, ${site} internet sitesi ve mobil uygulaması ("Platform") ile ${name} ("Koç") tarafından sunulan online koçluk hizmetinin kullanımına ilişkindir. Platformu kullanarak bu koşulları kabul etmiş olursunuz.

1. HİZMET
Koç; size özel antrenman, beslenme ve kardiyo programı hazırlar, Platform üzerinden ilerlemenizi takip eder ve mesajlaşma yoluyla destek verir. Paketlerin kapsamı ve süresi satın alma sırasında gösterilir.

2. SAĞLIK UYARISI
- Hizmet bir sağlık veya tıbbi hizmet değildir; tanı, tedavi veya tıbbi tavsiye yerine geçmez.
- Bilinen bir hastalığınız, sakatlığınız, hamileliğiniz varsa ya da düzenli ilaç kullanıyorsanız programa başlamadan önce hekiminizin onayını almanız gerekir.
- Başlangıç anketindeki sağlık sorularını doğru ve eksiksiz cevaplamanız, programın güvenli hazırlanması için şarttır.
- Egzersiz sırasında ağrı, baş dönmesi, nefes darlığı veya olağan dışı bir durum hissederseniz egzersizi hemen bırakın ve bir sağlık profesyoneline başvurun.
- Programı kendi sorumluluğunuzda, uygun teknik ve güvenli bir ortamda uygularsınız.

3. HESAP
- Hesap bilgilerinizin doğru olmasından ve giriş bilgilerinizin gizliliğinden siz sorumlusunuz.
- Hesabınız kişiseldir; başkasıyla paylaşılamaz.
- Hesabınızın ve verilerinizin silinmesini Profil → Güvenlik bölümünden dilediğiniz zaman talep edebilirsiniz; talep en geç 30 gün içinde sonuçlandırılır.

4. İÇERİK VE FİKRİ HAKLAR
Size hazırlanan programlar, Platformdaki metinler, görseller ve videolar Koç'a aittir; yalnızca kişisel kullanımınız içindir, çoğaltılamaz, satılamaz ve başkalarıyla paylaşılamaz. Sizin yüklediğiniz fotoğraf ve kayıtlar size aittir; Koç bunları yalnızca size hizmet vermek için kullanır.

5. KULLANIM KURALLARI
Platform hukuka aykırı, başkalarının haklarını ihlal eden veya Platformun çalışmasını bozan şekilde kullanılamaz. Bu kurallara aykırılık hâlinde hesap askıya alınabilir veya kapatılabilir.

6. ÜCRET, İPTAL VE İADE
Paket ücretleri, ödeme yöntemleri, cayma hakkı ve iade koşulları Mesafeli Satış Sözleşmesi ile İptal ve İade Koşulları sayfalarında yer alır.

7. SORUMLULUĞUN SINIRI
Koç, programın özenle ve size göre hazırlanması için azami çabayı gösterir; ancak sonuçlar kişiden kişiye değişir ve belirli bir sonuç garanti edilmez. Sağlık uyarılarına uyulmaması veya bilgilerin eksik ya da yanlış verilmesinden doğan sonuçlardan Koç sorumlu tutulamaz. Bu sınırlama, kanunen sınırlandırılamayan sorumlulukları etkilemez.

8. KİŞİSEL VERİLER
Kişisel verileriniz Aydınlatma Metni ve Gizlilik Politikası'na (https://${site}/yasal/kvkk) uygun olarak işlenir.

9. DEĞİŞİKLİKLER
Koşullar güncellenebilir; güncel hâli her zaman bu sayfadadır. Önemli değişiklikler Platform üzerinden duyurulur.

10. UYGULANACAK HUKUK VE İLETİŞİM
Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır. Tüketici uyuşmazlıklarında Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir. Sorularınız için: ${email}

Son güncelleme: ${today()}`
}
