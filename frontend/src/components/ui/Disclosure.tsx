import type { ReactNode } from 'react'

import { ChevronDownIcon } from '@/components/ui/icons'

/**
 * "Daha fazla": what is useful now and then but need not sit on the screen every day, folded under one line that a
 * tap opens. A native <details>, so it opens with the keyboard and a screen reader too, and remembers nothing.
 */
export function Disclosure({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-border bg-surface">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-sm font-bold uppercase tracking-wider text-text-primary">{title}</span>
          {hint ? <span className="mt-0.5 block text-xs text-text-muted">{hint}</span> : null}
        </span>
        <ChevronDownIcon className="h-4 w-4 shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="tab-fade space-y-4 border-t border-border p-4 sm:p-5">{children}</div>
    </details>
  )
}
