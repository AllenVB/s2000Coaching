import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useCreateOwnPlan, useMyOwnPlans } from '@/api/ownPlanApi'
import { Button } from '@/components/ui/Button'
import { inputClasses } from '@/components/ui/FormField'
import { ArrowLeftIcon, ArrowRightIcon, PencilIcon } from '@/components/ui/icons'
import { MAX_OWN_PLANS, ownPlanSummary } from '@/lib/ownPlan'
import { usePageMeta } from '@/lib/pageMeta'

/**
 * "Kendi programlarım" (Planlarım → Antrenman): programmes the member writes for themself, next to the coach's plan.
 * Logged like the coach's, so they count on the muscle map and in the progress records; the coach can read them.
 */
export function MemberOwnPlansPage() {
  usePageMeta({ title: 'Kendi programlarım', noindex: true })
  const { data: plans, isLoading, isError, error } = useMyOwnPlans()
  const create = useCreateOwnPlan()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const full = (plans?.length ?? 0) >= MAX_OWN_PLANS

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || full) return
    create.mutate(trimmed, {
      onSuccess: (plan) => {
        setName('')
        navigate(`/uye/kendi-programlarim/${plan.id}`)
      },
    })
  }

  return (
    <>
      <Link
        to="/uye/planlarim?sekme=antrenman"
        className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted hover:text-text-primary"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Planlarım
      </Link>
      <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-text-primary sm:text-3xl">Kendi programlarım</h1>
      <p className="mb-6 mt-2 text-sm leading-relaxed text-text-secondary">
        Koçunun programının yanında kendi programlarını da yazabilirsin. Kaydettiğin antrenmanlar kas haritanda ve gelişim
        kayıtlarında görünür; koçun da bu programları görebilir.
      </p>

      <form onSubmit={submit} className="mb-6 space-y-3 rounded-2xl border border-border bg-surface p-5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary" htmlFor="yeni-program">
          Yeni program
        </label>
        <input
          id="yeni-program"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="örn. Evde tüm vücut"
          maxLength={120}
          className={inputClasses}
        />
        {create.isError ? <p className="text-xs text-error">{create.error.message}</p> : null}
        {full ? <p className="text-xs text-text-muted">En fazla {MAX_OWN_PLANS} programın olabilir; yenisi için birini sil.</p> : null}
        <Button type="submit" disabled={!name.trim() || full || create.isPending}>
          Programı oluştur
        </Button>
      </form>

      {isLoading ? <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" /> : null}
      {isError ? <p className="text-xs text-error">Programların yüklenemedi: {error.message}</p> : null}
      {plans && plans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border-strong p-6 text-sm text-text-muted">
          Henüz kendi programın yok. Bir ad yazıp oluştur; günlerini ve hareketlerini sonra eklersin.
        </p>
      ) : null}
      <ul className="space-y-3">
        {plans?.map((plan) => (
          <li key={plan.id}>
            <Link
              to={`/uye/kendi-programlarim/${plan.id}`}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-3 transition-colors hover:border-white/20"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <PencilIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-text-primary">{plan.name}</span>
                <span className="block text-xs text-text-secondary">{ownPlanSummary(plan)}</span>
              </span>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
