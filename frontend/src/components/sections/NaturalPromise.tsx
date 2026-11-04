import { SectionHeading } from '@/components/ui/SectionHeading'
import { CheckIcon } from '@/components/ui/icons'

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

/**
 * The positioning in one place: natural bodybuilding, said as three rules. It used to carry a
 * two-column "what you will not find / what you will" comparison as well, which repeated the rules
 * in other words and, stacked on a phone, cost a screen and a half on its own.
 */
export function NaturalPromise() {
  return (
    <section id="dogal-vucut-gelistirme" className="section-light scroll-mt-24 border-b border-border py-14 sm:py-20">
      <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 sm:gap-8 sm:px-6 lg:px-8">
        <SectionHeading
          align="left"
          eyebrow="Doğal vücut geliştirme"
          title="Doğal yoldan. Kestirmesiz. Senin için."
          description="Hızlı sonuç vaadi yerine ölçülebilir, sürdürülebilir bir ilerleme. Kas yapmak da yağ yakmak da sağlığından ödün vermeden."
        />
        <div className="flex flex-col gap-3 sm:gap-4">
          {pillars.map((pillar) => (
            <div key={pillar.title} className="flex items-start gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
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
    </section>
  )
}
