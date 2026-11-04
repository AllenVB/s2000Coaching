import { Button } from '@/components/ui/Button'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { CameraIcon, ChatIcon, ClipboardIcon, UsersIcon } from '@/components/ui/icons'
import { navigateToSection } from '@/lib/scroll'

// Each card is something the member can do on the platform today, so the section never promises
// a service the app cannot carry: the weekly answer, the form check and the message thread are
// all existing features; the monthly call and unlimited WhatsApp are the package lines.
const touchpoints = [
  {
    cadence: 'Her gün',
    title: 'Sınırsız WhatsApp',
    text: 'Aklına takılanı yaz. Mesaj sayısında sınır yok, cevabı doğrudan koçundan alırsın.',
    tier: true,
    Icon: ChatIcon,
  },
  {
    cadence: 'Her hafta',
    title: 'Check-in yanıtı',
    text: 'Kilonu, uykunu, enerjini ve beslenmeye uyumunu yazarsın. Yanıtı koçun kendisi yazar.',
    tier: false,
    Icon: ClipboardIcon,
  },
  {
    cadence: 'Her ay',
    title: 'Birebir görüşme',
    text: 'Ölçülerine, fotoğraflarına ve programına birlikte bakıp bir sonraki ayı planlarız.',
    tier: true,
    Icon: UsersIcon,
  },
  {
    cadence: 'Her hareket',
    title: 'Form kontrolü',
    text: 'Hareketini videoya çek, bağlantıyı gönder. Yazılı geri bildirimi koçundan al.',
    tier: false,
    Icon: CameraIcon,
  },
]

export function PersonalAttention() {
  return (
    <section id="birebir-ilgi" className="ember-wash scroll-mt-24 border-b border-border py-14 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 sm:mb-12">
          <SectionHeading
            align="left"
            eyebrow="Birebir ilgi"
            title={
              <>
                Numara değil,
                <br />
                ismin olacak.
              </>
            }
            description="Seni tanıyan bir koçla çalışırsın. Sorduğun soru kaybolmaz, gönderdiğin ölçü cevapsız kalmaz."
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {touchpoints.map(({ cadence, title, text, tier, Icon }) => (
            <article
              key={title}
              className="flex flex-col rounded-3xl border border-border bg-surface p-5 transition-colors hover:border-primary/40 sm:p-7"
            >
              <div className="mb-4 flex items-center justify-between sm:mb-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">{cadence}</span>
              </div>
              <h3 className="mb-2 font-display text-xl font-bold uppercase text-text-primary">{title}</h3>
              <p className="flex-1 text-sm leading-relaxed text-text-secondary">{text}</p>
              {tier ? (
                <span className="mt-4 w-fit rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                  3 ve 6 aylık paketlerde
                </span>
              ) : null}
            </article>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-5 rounded-3xl border border-primary/30 bg-primary/10 p-6 sm:mt-12 sm:gap-6 sm:p-9 md:flex-row md:items-center">
          <p className="max-w-2xl text-balance font-display text-xl font-bold leading-snug text-text-primary sm:text-2xl">
            Programı yazan koç, mesajına cevap veren koç ve ayda bir seninle konuşan koç aynı kişi.
          </p>
          <Button size="lg" className="shrink-0" onClick={() => navigateToSection('#paketler', 'paketler')}>
            Paketleri Gör
          </Button>
        </div>
      </div>
    </section>
  )
}
