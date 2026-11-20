import { useCoachPush, useSendTestPush } from '@/api/coachPushApi'
import { Button } from '@/components/ui/Button'

/**
 * "Bildirimler": the coach's own notifications in this browser. Shown in the account settings, and on the panel while
 * they are off (`compact`).
 */
export function CoachPushCard({ compact = false }: { compact?: boolean }) {
  const push = useCoachPush()
  const test = useSendTestPush()

  if (push.loading) return null
  if (compact && push.state !== 'disabled') return null

  const text: Record<typeof push.state, string> = {
    enabled: 'Bu tarayıcıda açık. Öğrenci mesaj yazınca, randevu alınca, form videosu ya da haftalık takip gönderince; yeni başvuru ya da sipariş gelince bildirim gelir.',
    disabled:
      'Öğrenci mesaj yazınca, randevu alınca, form videosu ya da haftalık takip gönderince; yeni başvuru ya da sipariş gelince telefonuna ya da bilgisayarına bildirim gelsin. Bildirimde kişinin adı ve ne olduğu yazar, mesajın kendisi yazmaz.',
    denied: 'Bu tarayıcıda bildirim izni kapalı. Tarayıcı ayarlarından bu site için bildirimlere izin verip sayfayı yenile.',
    'off-on-server': 'Bildirimler sunucuda kapalı (bildirim anahtarları tanımlı değil).',
    unsupported:
      "Bu tarayıcı bildirim desteklemiyor. iPhone'da önce Paylaş → Ana Ekrana Ekle ile siteyi ekle, oradan açınca bildirim açılabilir.",
  }

  return (
    <section
      aria-label="Koç bildirimleri"
      className={`rounded-2xl border bg-surface ${compact ? 'flex flex-wrap items-center justify-between gap-3 border-primary/40 p-4' : 'border-border p-6'}`}
    >
      <div className="min-w-0">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{compact ? 'Anlık bildirim' : 'Bildirimler'}</h2>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">{text[push.state]}</p>
        {push.error ? <p className="mt-1 text-xs text-error">{push.error}</p> : null}
      </div>
      <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'mt-4'}`}>
        {push.state === 'disabled' ? (
          <Button type="button" size="sm" onClick={() => void push.enable()} disabled={push.busy}>
            {push.busy ? 'Açılıyor…' : 'Bildirimleri aç'}
          </Button>
        ) : null}
        {push.state === 'enabled' ? (
          <>
            <Button type="button" size="sm" variant="secondary" onClick={() => test.mutate()} disabled={test.isPending}>
              {test.isPending ? 'Gönderiliyor…' : 'Deneme bildirimi'}
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => void push.disable()} disabled={push.busy}>
              Kapat
            </Button>
          </>
        ) : null}
        {test.data ? (
          <span role="status" className="text-xs text-text-secondary">
            {test.data.sent > 0 ? `${test.data.sent} cihaza gönderildi.` : 'Hiçbir cihaz kabul etmedi; bildirimleri kapatıp yeniden aç.'}
          </span>
        ) : null}
      </div>
    </section>
  )
}
