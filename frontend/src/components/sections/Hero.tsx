import { AppDownloadLine } from '@/components/layout/AppDownload'
import { Button } from '@/components/ui/Button'
import { navigateToSection } from '@/lib/scroll'

// Commitments rather than counters: each one is a rule the coach keeps, not a figure that has to be
// measured, so the strip stays true without anyone updating it.
const commitments = [
  { value: '1-1', label: 'Birebir ilgi' },
  { value: 'Doğal', label: 'Kür / doping yok', accent: true },
  { value: '48 saat', label: 'Program teslimi' },
  { value: 'Sınırsız', label: 'WhatsApp desteği*' },
]

export function Hero() {
  return (
    <section
      id="ana-sayfa"
      className="ember-wash relative scroll-mt-24 overflow-hidden border-b border-border py-12 sm:py-20"
    >
      {/* A faint ruled grid under the wash. It gives the oversized type something to sit on,
          so the headline reads as set on a page rather than floating on black. */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,var(--color-text-primary)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-text-primary)_1px,transparent_1px)] [background-size:76px_76px] [mask-image:radial-gradient(70%_60%_at_30%_20%,#000,transparent)]"
        aria-hidden
      />

      <div className="relative mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <div className="flex flex-col items-start lg:col-span-7">
          <div className="mb-7 flex flex-wrap items-center gap-3">
            <span className="h-px w-10 bg-primary" aria-hidden />
            <span className="text-xs font-bold uppercase tracking-[0.28em] text-primary">
              Birebir online koçluk
            </span>
            <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.1em] text-primary">
              Doğal vücut geliştirme
            </span>
          </div>

          {/* Two voices in one headline: what this is not, set quietly, then the promise shouted
              in the first person. The size jump is the argument, so it is a scale step rather
              than a colour change. */}
          <h1 className="mb-7 max-w-[760px] font-display font-extrabold uppercase leading-[0.92] text-text-primary">
            <span className="block text-[clamp(1.5rem,4.2vw,2.5rem)] font-semibold tracking-[0.01em] text-text-secondary">
              Hazır program değil, kalabalık da değil.
            </span>
            <span className="block text-[clamp(2.7rem,8.4vw,5.2rem)]">
              Seninle{' '}
              <span className="relative mr-3 inline-block text-primary">
                birebir
                <span
                  className="absolute -bottom-1 left-0 h-[6px] w-full rounded-full bg-primary/35"
                  aria-hidden
                />
              </span>
              ilgileniyorum.
            </span>
          </h1>

          <p className="mb-9 max-w-[580px] text-base leading-relaxed text-text-secondary sm:text-lg">
            Doğal vücut geliştirme anlayışıyla çalışırım: kür yok, doping yok, kestirme yok. Programını ben
            yazarım, mesajlarına ben cevap veririm, her ay seninle birebir konuşurum.
          </p>

          <div className="mb-10 flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => navigateToSection('#paketler', 'paketler')}
            >
              Birebir Koçluğa Başla
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => navigateToSection('#on-degerlendirme', 'on-degerlendirme')}
            >
              Ücretsiz Ön Değerlendirme
            </Button>
          </div>

          <AppDownloadLine />

          <div className="w-full max-w-[620px]">
            <div className="grid w-full grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4">
              {commitments.map((item) => (
                <Commitment key={item.label} {...item} />
              ))}
            </div>
            <p className="mt-2 text-xs text-text-muted">* 3 ve 6 aylık koçluk paketlerinde.</p>
          </div>
        </div>

        <div className="relative lg:col-span-5">
          <CoachChatCard />
        </div>
      </div>
    </section>
  )
}

function Commitment({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="flex flex-col bg-canvas px-4 py-4">
      <span className={`font-display text-xl font-extrabold ${accent ? 'text-primary' : 'text-text-primary'}`}>
        {value}
      </span>
      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{label}</span>
    </div>
  )
}

/**
 * A sample conversation, labelled as one. It shows what "I look after you" means in practice (a
 * check-in answered by name, a schedule moved without a fuss) instead of stating it. The people and
 * numbers in it are invented for the picture and the card says so.
 */
function CoachChatCard() {
  return (
    <div className="relative mx-auto w-full max-w-[440px]">
      {/* Offset frame, same device as the rest of the page: a plate pinned to the sheet. */}
      <div className="absolute -left-3 -top-3 h-full w-full rounded-[28px] border border-primary/40" aria-hidden />
      <figure
        className="relative m-0 overflow-hidden rounded-[28px] border border-border-strong bg-surface shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95)]"
        aria-label="Örnek koç konuşması"
      >
        <figcaption className="flex items-center gap-3 border-b border-border bg-surface-elevated px-5 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-extrabold text-canvas">
            S2
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-base font-bold text-text-primary">Koçun</span>
            <span className="flex items-center gap-1.5 text-xs text-text-secondary">
              <span className="h-2 w-2 animate-pulse-slow rounded-full bg-success motion-reduce:animate-none" aria-hidden />
              Seninle ilgileniyor
            </span>
          </span>
          <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.14em] text-text-muted">
            Örnek konuşma
          </span>
        </figcaption>

        <div className="flex flex-col gap-3 px-5 py-6">
          <Bubble from="coach">
            Bu haftaki check-in&apos;ini inceledim. Belin 1 cm inmiş, uykun da düzelmiş. Böyle devam, sana
            güveniyorum.
          </Bubble>
          <Bubble from="member">Hocam çarşamba akşamı antrenmana yetişemeyeceğim.</Bubble>
          <Bubble from="coach">
            Sorun değil, programı perşembeye kaydırdım. Haftalık hacmin aynı kalıyor.
          </Bubble>
          <div
            className="flex w-fit items-center gap-1 rounded-2xl rounded-tl-md bg-surface-high px-4 py-3"
            aria-hidden
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-2 w-2 animate-pulse rounded-full bg-text-muted motion-reduce:animate-none"
                style={{ animationDelay: `${i * 220}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px border-t border-border bg-border text-center">
          <div className="bg-surface-elevated px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-muted">Her hafta</p>
            <p className="text-sm font-semibold text-text-primary">Check-in yanıtı</p>
          </div>
          <div className="bg-surface-elevated px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-muted">Her ay</p>
            <p className="text-sm font-semibold text-text-primary">Birebir görüşme</p>
          </div>
        </div>
      </figure>
    </div>
  )
}

function Bubble({ from, children }: { from: 'coach' | 'member'; children: React.ReactNode }) {
  const own = from === 'member'
  return (
    <p
      className={`m-0 max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
        own
          ? 'ml-auto rounded-tr-md bg-primary font-medium text-canvas'
          : 'rounded-tl-md bg-surface-high text-text-primary'
      }`}
    >
      {children}
    </p>
  )
}
