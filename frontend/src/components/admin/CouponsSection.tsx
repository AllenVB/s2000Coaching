import { useState } from 'react'

import { useCoupons, useCreateCoupon, useSetCouponActive } from '@/api/couponsApi'
import { Button } from '@/components/ui/Button'
import { Field, inputClasses } from '@/components/ui/FormField'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { formatDate, todayIso } from '@/lib/date'

/**
 * Discount codes, as a section of Ayarlar rather than a page of their own: a list of the codes
 * there are, and a button that opens the form for a new one (percentage, optional use limit and
 * last day). The form stays closed until asked for, so settings does not grow a second form
 * the coach rarely needs.
 */
export function CouponsSection() {
  const { data: coupons, isLoading, error } = useCoupons()
  useSignOutOn401(error)
  const create = useCreateCoupon()
  const setActive = useSetCouponActive()
  const [code, setCode] = useState('')
  const [percent, setPercent] = useState('10')
  const [maxUses, setMaxUses] = useState('')
  const [expires, setExpires] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [isFormOpen, setFormOpen] = useState(false)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const percentOff = Number(percent)
    const limit = maxUses.trim() === '' ? null : Number(maxUses)
    if (!Number.isInteger(percentOff) || percentOff < 1 || percentOff > 90) {
      setFormError('İndirim yüzdesi 1 ile 90 arasında bir tam sayı olmalı.')
      return
    }
    if (limit !== null && (!Number.isInteger(limit) || limit < 1)) {
      setFormError('Kullanım sınırı 1 ya da daha büyük bir tam sayı olmalı; sınırsız için boş bırakın.')
      return
    }
    create.mutate(
      { code: code.trim(), percentOff, maxUses: limit, expiresOn: expires || null },
      { onSuccess: () => { setCode(''); setMaxUses(''); setExpires(''); setFormOpen(false) } },
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">İndirim Kodları</h2>
          <p className="mt-2 text-xs leading-relaxed text-text-secondary">
            Ödeme ekranında girilen yüzdelik indirim kodları. Kod büyük/küçük harf fark etmez; kullanım
            sınırı ve son gün isteğe bağlıdır.
          </p>
        </div>
        {isFormOpen ? null : (
          <Button type="button" size="sm" onClick={() => setFormOpen(true)}>
            İndirim Kuponu Oluştur
          </Button>
        )}
      </div>

      {isFormOpen ? (
        <form onSubmit={submit} className="mt-4 rounded-xl border border-border bg-surface-elevated p-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Kod *"><input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} placeholder="örn. YAZ20" className={`${inputClasses} uppercase`} /></Field>
            <Field label="İndirim % *"><input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="numeric" className={inputClasses} /></Field>
            <Field label="Kullanım sınırı" hint="Boş = sınırsız"><input value={maxUses} onChange={(e) => setMaxUses(e.target.value)} inputMode="numeric" className={inputClasses} /></Field>
            <Field label="Son gün" hint="Boş = süresiz"><input type="date" value={expires} min={todayIso()} onChange={(e) => setExpires(e.target.value)} className={inputClasses} /></Field>
          </div>
          {formError || create.isError ? <p role="alert" className="mt-3 text-xs text-error">{formError ?? create.error?.message}</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="submit" disabled={create.isPending || code.trim().length < 3}>Kod Oluştur</Button>
            <Button type="button" variant="ghost" onClick={() => { setFormOpen(false); setFormError(null) }}>Vazgeç</Button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
      {isLoading ? (
        <div className="h-20 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : !coupons || coupons.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">Henüz kod yok.</p>
      ) : (
        <ul className="space-y-2">
          {coupons.map((coupon) => (
            <li key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-sm">
              <span>
                <strong className="font-mono text-text-primary">{coupon.code}</strong>
                <span className="ml-2 text-text-secondary">%{coupon.percentOff}</span>
                <span className="ml-3 text-xs text-text-muted">
                  {coupon.usedCount}{coupon.maxUses ? ` / ${coupon.maxUses}` : ''} kullanım
                  {coupon.expiresOn ? ` · ${formatDate(coupon.expiresOn)} son gün` : ''}
                </span>
              </span>
              <button
                type="button"
                disabled={setActive.isPending}
                onClick={() => setActive.mutate({ id: coupon.id, active: !coupon.active })}
                className={`text-xs font-semibold uppercase tracking-wide hover:underline ${coupon.active ? 'text-primary' : 'text-text-muted'}`}
              >
                {coupon.active ? 'Açık — kapat' : 'Kapalı — aç'}
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
    </section>
  )
}
