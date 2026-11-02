import { SectionHeading } from '@/components/ui/SectionHeading'
import { CheckIcon, CloseIcon } from '@/components/ui/icons'

const pillars = [
  {
    title: 'Kür ve doping yok',
    text: 'Programlar yalnızca antrenman, beslenme, uyku ve düzenli takip üzerine kurulur.',
  },
  {
    title: 'Gerçekçi hedef',
    text: 'Doğal sınırlarını bilen, ölçülebilir ve haftalık takip edilen bir ilerleme planı. Hızlı vaat yok.',
  },
  {
    title: 'Bırakmayacağın düzen',
    text: 'Paket bittiğinde de sürdürebileceğin bir antrenman, yemek ve dinlenme alışkanlığı.',
  },
]

const without = ['Hazır PDF ya da otomatik program', 'Kür veya doping planlaması', 'Kestirme ve mucize vaadi']
const withUs = [
  'Boyuna, ekipmanına ve programına göre yazılmış antrenman',
  'Gramajlı kalori ve makro beslenme planı',
  'Seni tanıyan bir koçla birebir takip',
]

/**
 * The positioning in one place: natural bodybuilding, said as three rules and as a short list of what
 * the member will and will not find. It sits on the paper band so the page changes register here.
 */
export function NaturalPromise() {
  return (
    <section id="dogal-vucut-gelistirme" className="section-light scroll-mt-24 border-b border-border py-20 sm:py-24">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <div className="flex flex-col gap-10 lg:col-span-7">
          <SectionHeading
            align="left"
            eyebrow="Doğal vücut geliştirme"
            title="Doğal yoldan. Kestirmesiz. Senin için."
            description="Hızlı sonuç vaadi yerine ölçülebilir, sürdürülebilir bir ilerleme. Kas yapmak da yağ yakmak da sağlığından ödün vermeden."
          />
          <div className="flex flex-col gap-4">
            {pillars.map((pillar) => (
              <div key={pillar.title} className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-6">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <CheckIcon className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-lg font-bold uppercase text-text-primary">{pillar.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-text-secondary">{pillar.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5 lg:pt-6">
          <div className="rounded-3xl border border-border bg-surface p-7">
            <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.2em] text-text-muted">Bulamazsın</p>
            <ul className="space-y-3">
              {without.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-text-secondary">
                  <CloseIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-primary via-primary-deep to-accent-orange p-[2px]">
            <div className="rounded-[22px] bg-surface p-7">
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Bulursun</p>
              <ul className="space-y-3">
                {withUs.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm font-medium text-text-primary">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
