import { Link } from 'react-router-dom'

import { useGrantHealthDataConsent } from '@/api/measurementsApi'
import { Button } from '@/components/ui/Button'
import { ShieldIcon } from '@/components/ui/icons'

/**
 * KVKK gate for the measurement flow. Measurements, progress photos and the health questions are special-category
 * (health) data, so they need their own explicit consent (KVKK m. 6) — the checkout box does not cover them. The
 * consent is given on its own, apart from the privacy notice: the Board's principle decision of 18.02.2026 (2026/347)
 * says the two must not be one text or one approval. The full texts are the coach's published legal pages
 * (/yasal/acik-riza and /yasal/kvkk); this card says the essentials and links to both.
 */
export function HealthDataConsent() {
  const grantConsent = useGrantHealthDataConsent()

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-start gap-3">
        <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Sağlık Verisi Açık Rızası</h2>
          <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-text-secondary">
            <p>
              Ölçülerin (boy, kilo, çevre ölçüleri ve yağ oranı tahmini), ilerleme fotoğrafların, başlangıç anketindeki
              sağlık cevapların, günlük ve haftalık durum bildirimlerin ile mesajlarda paylaştığın fotoğraf ve ses
              kayıtları KVKK'ya göre <strong className="text-text-primary">özel nitelikli kişisel veri</strong> (sağlık
              verisi) sayılır.
            </p>
            <p>
              Bu veriler yalnızca sana özel antrenman ve beslenme programının hazırlanması ve ilerlemenin takibi için
              işlenir; yalnızca sen ve koçun görürsün, reklam için kullanılmaz. Sunucular Avrupa Birliği'nde (İrlanda)
              olduğu için veriler orada saklanır.
            </p>
            <p>
              Rıza vermek zorunda değilsin: vermezsen yalnızca ölçüm, fotoğraf ve durum bildirimi bölümleri kapalı kalır.
              Rızanı istediğin zaman Profil → Sağlık verisi rızası bölümünden tek dokunuşla geri alabilirsin.
            </p>
            <p>
              Tam metin:{' '}
              <Link to="/yasal/acik-riza" target="_blank" className="font-semibold text-primary hover:underline">
                Sağlık Verisi Açık Rıza Metni
              </Link>
              . Verilerinin nasıl işlendiği:{' '}
              <Link to="/yasal/kvkk" target="_blank" className="font-semibold text-primary hover:underline">
                Aydınlatma Metni
              </Link>
              .
            </p>
          </div>

          {grantConsent.isError ? (
            <p className="mt-3 text-xs text-error">Onay kaydedilemedi: {grantConsent.error.message}</p>
          ) : null}

          <Button
            type="button"
            className="mt-5"
            onClick={() => grantConsent.mutate()}
            disabled={grantConsent.isPending}
          >
            {grantConsent.isPending ? 'Kaydediliyor…' : 'Okudum, açık rıza veriyorum'}
          </Button>
        </div>
      </div>
    </section>
  )
}
