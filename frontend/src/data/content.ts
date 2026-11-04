import type { PackageCategory } from '@/types/package'

export interface NavLink {
  label: string
  href: string
  targetId: string
  category?: PackageCategory
}

export const navLinks: NavLink[] = [
  { label: 'Ana Sayfa', href: '#ana-sayfa', targetId: 'ana-sayfa' },
  { label: 'Online Koçluk', href: '#paketler', targetId: 'paketler', category: 'KOCLUK' },
  { label: 'Beslenme', href: '#paketler-beslenme', targetId: 'paketler', category: 'BESLENME' },
  { label: 'Nasıl Çalışır?', href: '#nasil-calisir', targetId: 'nasil-calisir' },
  { label: 'SSS', href: '#sss', targetId: 'sss' },
]

export const howItWorksSteps = [
  {
    step: '01',
    title: 'Paketi Seç',
    description: 'Hedefine, bütçene ve koçluk sürene en uygun protokolü seçip kaydını güvenle başlat.',
    meta: ['Süre: 1 Dakika', 'Anında Onay'],
  },
  {
    step: '02',
    title: 'Bilgilerini Paylaş',
    description: 'Vücut ölçülerin, spor geçmişin, sakatlık durumun ve besin tercihlerini içeren analiz formunu doldur.',
    meta: ['Süreç: Dijital Form', 'Detaylı Analiz'],
  },
  {
    step: '03',
    title: 'Programın Hazırlansın',
    description: 'Baş antrenör verilerini inceler. 48 saat içerisinde kişisel antrenman ve makro beslenme planın iletilir.',
    meta: ['Teslimat: 48 Saat', 'Özel Kodlama'],
  },
  {
    step: '04',
    title: 'Takip Et & Gelİş',
    description: "Haftalık form fotoğrafları ve kilo check-in'leri yap. Antrenman yüklerini koçunla sürekli optimize et.",
    meta: ['Frekans: Haftalık', 'Sürekli Revizyon'],
  },
]

export const ecosystemFeatures = [
  {
    title: 'Kişiye özel antrenman',
    description: 'Biyomekanik yapına uygun hareket seçimi ve periyodizasyon.',
  },
  {
    title: 'Haftalık takip',
    description: 'Kilo, ölçüm ve form fotoğrafları üzerinden periyodik check-in.',
  },
  {
    title: 'Performans analizi',
    description: 'Ağırlık artışları, RPE değerleri ve hipertrofi hacim telemetrisi.',
  },
  {
    title: 'Program güncellemeleri',
    description: 'Plato dönemlerini aşmak için gerektiğinde dinamik revizyon.',
  },
  {
    title: 'Koç desteği',
    description: 'Soruların ve form video analizlerin için doğrudan koç iletişimi.',
  },
]

export const faqs = [
  {
    question: 'Programlar gerçekten kişiye özel mi hazırlanıyor?',
    answer:
      'Evet, kesinlikle. Satın alım sonrası dolduracağın kapsamlı analiz formundaki boy, kilo, yağ oranı, kas dengesizlikleri, sakatlık geçmişi ve spor salonundaki ekipman listesi tek tek incelenir. Hazır şablon veya otomatik program asla kullanılmaz.',
  },
  {
    question: 'Koçluk paketlerinde beslenme planı dahil mi?',
    answer:
      'Evet. "Online Koçluk" paketlerimizin tamamında hem kişiye özel antrenman programı hem de gramajlı kalori ve makro beslenme planlaması birlikte eksiksiz olarak sunulur. Yalnızca beslenmesini düzenlemek isteyenler için ayrıca bağımsız beslenme paketlerimiz de vardır.',
  },
  {
    question: 'Sınırsız WhatsApp desteği nasıl işliyor?',
    answer:
      "3 ve 6 aylık koçluk paketlerinde koçuna WhatsApp'tan yazabileceğin mesaj sayısında sınır yoktur. Antrenman, beslenme ya da programınla ilgili aklına takılan her şeyi yazabilirsin. Mesajlar koçun müsait olduğunda yanıtlanır. Acil bir sağlık sorunun varsa lütfen önce bir sağlık kuruluşuna başvur.",
  },
  {
    question: 'Aylık koç görüşmesi nedir?',
    answer:
      'Yine 3 ve 6 aylık koçluk paketlerinde her ay koçunla birebir görüşürsün. Bu görüşmede ölçülerine, fotoğraflarına ve programına birlikte bakılır, bir sonraki ay planlanır. Görüşme zamanı karşılıklı belirlenir.',
  },
  {
    question: 'Doğal vücut geliştirme ne demek, kür planlıyor musun?',
    answer:
      'Programlarımız doğal vücut geliştirme anlayışıyla hazırlanır: antrenman, beslenme, uyku ve düzenli takip. Kür veya doping içeren bir plan hazırlamıyoruz. Hedef, sağlığından ödün vermeden sürdürebileceğin bir ilerlemedir.',
  },
  {
    question: 'Programım ne kadar sürede teslim edilir?',
    answer:
      'Formunu doldurup sistemimize ilettiğin andan itibaren en geç 24 ila 48 saat içerisinde baş koçumuz tarafından hazırlanan protokolün onaylanır ve dijital kokpitine yüklenir.',
  },
  {
    question: 'Evde antrenman yapıyorum, sisteme katılabilir miyim?',
    answer:
      'Elbette. Evindeki dambıl, direnç lastiği veya barfiks barı gibi mevcut ekipmanlarına göre özel bir ev hipertrofi & kondisyon planı tasarlayabiliriz. Spor salonuna gitme zorunluluğu yoktur.',
  },
  {
    question: 'Süreç boyunca programım revize ediliyor mu?',
    answer:
      "Kesinlikle. Gelişim hızına, kilo değişimine ve ağırlık platosuna göre periyodik check-in'lerde antrenman hacimlerin ve makroların düzenli olarak güncellenir.",
  },
]
