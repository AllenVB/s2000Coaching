import { useState, type FormEvent } from 'react'

import { useAdminSiteSettings, useUpdateAppLinks, useUpdateLegal, useUpdateSocial } from '@/api/siteApi'
import { Button } from '@/components/ui/Button'
import { Field, inputClasses, textareaClasses } from '@/components/ui/FormField'
import { formatDate } from '@/lib/date'
import { hasTemplate, legalTemplate, type LegalTemplateDetails } from '@/lib/legalTemplates'
import type { AdminSiteSettings, LegalDocument } from '@/types/site'

/** What the public site shows, edited without a deployment: social links, the app's store pages, home-page figures, legal pages. */
export function SiteSettingsEditor() {
  const { data, isLoading, error } = useAdminSiteSettings()

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (error || !data) {
    return (
      <p role="alert" className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Site ayarları yüklenemedi: {error?.message}
      </p>
    )
  }

  return (
    <>
      <AppLinksCard settings={data} />
      <SocialCard settings={data} />
      <LegalCard documents={data.legal} />
    </>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{title}</h2>
      {children}
    </section>
  )
}

function Status({ pending, error, saved }: { pending: boolean; error: Error | null; saved: boolean }) {
  if (error) {
    return <p role="alert" className="text-xs text-error">{error.message}</p>
  }
  return saved && !pending ? <span className="text-xs text-success">Kaydedildi</span> : null
}

/* ---------- social links ---------- */

function SocialCard({ settings }: { settings: AdminSiteSettings }) {
  const update = useUpdateSocial()
  const [instagram, setInstagram] = useState(settings.social.instagram ?? '')
  const [youtube, setYoutube] = useState(settings.social.youtube ?? '')
  const [whatsapp, setWhatsapp] = useState(settings.social.whatsapp ?? '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    update.mutate({ instagram, youtube, whatsapp })
  }

  return (
    <Card title="Sosyal Bağlantılar">
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        Sitenin altında yalnızca doldurdukların görünür; boş bıraktığın bağlantı hiç gösterilmez.
      </p>
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="Instagram" hint="Kullanıcı adı (@kullaniciadi) ya da instagram.com adresi">
          <input value={instagram} onChange={(event) => setInstagram(event.target.value)} type="text" autoComplete="off" className={inputClasses} />
        </Field>
        <Field label="YouTube" hint="youtube.com ya da youtu.be adresi">
          <input value={youtube} onChange={(event) => setYoutube(event.target.value)} type="text" autoComplete="off" className={inputClasses} />
        </Field>
        <Field label="WhatsApp" hint="Telefon numarası (+90 555 111 22 33) ya da wa.me adresi">
          <input value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} type="text" autoComplete="off" className={inputClasses} />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={update.isPending}>
            {update.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
          <Status pending={update.isPending} error={update.error} saved={update.isSuccess} />
        </div>
      </form>
    </Card>
  )
}

/* ---------- the app in the stores ---------- */

function AppLinksCard({ settings }: { settings: AdminSiteSettings }) {
  const update = useUpdateAppLinks()
  const [ios, setIos] = useState(settings.app?.ios ?? '')
  const [android, setAndroid] = useState(settings.app?.android ?? '')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    update.mutate({ ios, android })
  }

  return (
    <Card title="Uygulama Bağlantıları">
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        KoçHub mağazada yayına girince bağlantısını buraya yapıştır. Ana sayfada, sitenin altında ve öğrencinin Ana
        Menüsünde "Uygulamayı indir" düğmesi çıkar; boşken hiçbir yerde görünmez.
      </p>
      <form className="mt-4 max-w-xl space-y-4" onSubmit={submit}>
        <Field label="App Store" hint="https://apps.apple.com/… adresi">
          <input value={ios} onChange={(event) => setIos(event.target.value)} type="text" autoComplete="off" className={inputClasses} />
        </Field>
        <Field label="Google Play" hint="https://play.google.com/… adresi">
          <input value={android} onChange={(event) => setAndroid(event.target.value)} type="text" autoComplete="off" className={inputClasses} />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={update.isPending}>
            {update.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
          <Status pending={update.isPending} error={update.error} saved={update.isSuccess} />
        </div>
      </form>
    </Card>
  )
}

/* ---------- legal pages ---------- */

const DETAILS_KEY = 's2000.legal-details'

function loadDetails(): LegalTemplateDetails {
  const blank = { name: 'Süleyman Emre Arlı', email: '', address: '', site: 's2000coaching.me', phone: '', taxInfo: '' }
  try {
    return { ...blank, ...(JSON.parse(window.localStorage.getItem(DETAILS_KEY) ?? '{}') as Partial<LegalTemplateDetails>) }
  } catch {
    return blank
  }
}

function LegalCard({ documents }: { documents: LegalDocument[] }) {
  const [details, setDetails] = useState<LegalTemplateDetails>(loadDetails)
  const change = (patch: Partial<LegalTemplateDetails>) => {
    const next = { ...details, ...patch }
    setDetails(next)
    try {
      window.localStorage.setItem(DETAILS_KEY, JSON.stringify(next))
    } catch {
      // Not remembered; the fields still work.
    }
  }

  return (
    <Card title="Yasal Sayfalar">
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        Sitenin altındaki, ödeme penceresindeki ve uygulamadaki bağlantılar bu metinleri gösterir. Yazılmamış bir sayfa
        ziyaretçiye "henüz yayınlanmadı" der; metni silip kaydetmek sayfayı yayından kaldırır.
      </p>
      <div className="mt-4 rounded-xl border border-border bg-surface-elevated/50 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-text-primary">Hazır metinler için bilgilerin</p>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          Bütün yasal sayfalar için hazır metin var: aydınlatma metni, sağlık verisi açık rıza metni ve kullanım
          koşulları KVKK'ya ve Kurulun 2026 tarihli ilke kararına; mesafeli satış sözleşmesi ve iade koşulları Tüketicinin
          Korunması Hakkında Kanun ile Mesafeli Sözleşmeler Yönetmeliği'ne göre hazırlandı. Adını, başvuruların geleceği
          e-postayı ve adresini yaz; satış metinleri için telefonunu ve varsa vergi bilgini de ekle. "Hazır metni kullan"
          metni bu bilgilerle doldurur. Okuyup kaydet. Bu metinler hukuki danışmanlık değildir; imkânın olduğunda bir
          avukata göstermen iyi olur.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <input value={details.name} onChange={(event) => change({ name: event.target.value })} aria-label="Veri sorumlusu adı soyadı" placeholder="Ad soyad" className={inputClasses} />
          <input value={details.email} onChange={(event) => change({ email: event.target.value })} aria-label="KVKK başvuru e-postası" placeholder="E-posta" type="email" className={inputClasses} />
          <input value={details.address} onChange={(event) => change({ address: event.target.value })} aria-label="Yazışma adresi" placeholder="Adres" className={inputClasses} />
          <input value={details.phone ?? ''} onChange={(event) => change({ phone: event.target.value })} aria-label="Telefon (satış metinleri için)" placeholder="Telefon (satış metinleri için)" type="tel" className={inputClasses} />
          <input value={details.taxInfo ?? ''} onChange={(event) => change({ taxInfo: event.target.value })} aria-label="Vergi dairesi ve numarası (varsa)" placeholder="Vergi dairesi / no (varsa)" className={`${inputClasses} sm:col-span-2`} />
        </div>
      </div>
      <div className="mt-4 space-y-6">
        {documents.map((document) => (
          <LegalEditor key={`${document.slug}-${document.updatedAt ?? 'new'}`} document={document} details={details} />
        ))}
      </div>
    </Card>
  )
}

function LegalEditor({ document, details }: { document: LegalDocument; details: LegalTemplateDetails }) {
  const update = useUpdateLegal()
  const [content, setContent] = useState(document.content ?? '')
  const detailsReady = details.name.trim() !== '' && /\S+@\S+\.\S+/.test(details.email) && details.address.trim() !== ''

  const fillFromTemplate = () => {
    const text = legalTemplate(document.slug, {
      name: details.name.trim(),
      email: details.email.trim(),
      address: details.address.trim(),
      site: details.site,
      phone: details.phone?.trim() ?? '',
      taxInfo: details.taxInfo?.trim() ?? '',
    })
    if (!text) return
    if (content.trim() !== '' && !window.confirm(`${document.title} kutusundaki metin hazır metinle değiştirilsin mi? Kaydetmeden önce yayındaki hali değişmez.`)) {
      return
    }
    setContent(text)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    update.mutate({ slug: document.slug, content })
  }

  return (
    <form onSubmit={submit} className="space-y-2 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">{document.title}</h3>
        <span className={`text-xs ${document.content ? 'text-success' : 'text-text-muted'}`}>
          {document.content
            ? `Yayında${document.updatedAt ? ` · ${formatDate(document.updatedAt)}` : ''}`
            : 'Yayınlanmadı'}
        </span>
      </div>
      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        maxLength={100_000}
        rows={6}
        aria-label={`${document.title} metni`}
        placeholder="Metni buraya yapıştır…"
        className={textareaClasses}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={update.isPending}>
          {update.isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        {hasTemplate(document.slug) ? (
          <Button type="button" size="sm" variant="secondary" onClick={fillFromTemplate} disabled={!detailsReady} title={detailsReady ? undefined : 'Önce yukarıya ad, e-posta ve adres yaz'}>
            Hazır metni kullan
          </Button>
        ) : null}
        <a href={`/yasal/${document.slug}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-primary hover:underline">
          Sayfayı gör
        </a>
        <Status pending={update.isPending} error={update.error} saved={update.isSuccess} />
      </div>
    </form>
  )
}
