import { describeSession, weeklyMinutes, type CardioPlan } from '@/types/cardio'

/** The member's cardio plan, read-only: one card per session, in the coach's order. */
export function CardioPlanView({ plan }: { plan: CardioPlan }) {
  const minutes = weeklyMinutes(plan)
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{plan.name}</h2>
        {minutes > 0 ? <span className="text-xs text-text-secondary">Haftada toplam {minutes} dk</span> : null}
      </div>
      {plan.note ? <p className="rounded-xl border border-border bg-surface p-3 text-sm text-text-secondary">{plan.note}</p> : null}
      {plan.sessions.length === 0 ? (
        <p className="text-sm text-text-muted">Koçun bu plana henüz seans eklemedi.</p>
      ) : (
        <ol className="space-y-2">
          {plan.sessions.map((session, index) => (
            <li key={session.id ?? index} className="rounded-2xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-text-primary">{session.activity}</p>
                {session.dayLabel ? <span className="text-xs font-semibold uppercase tracking-wide text-primary">{session.dayLabel}</span> : null}
              </div>
              {describeSession(session) ? <p className="mt-1 text-sm text-text-secondary">{describeSession(session)}</p> : null}
              {session.note ? <p className="mt-1 text-xs text-text-muted">{session.note}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
