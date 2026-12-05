import type { ComponentType } from 'react'
import { Link } from 'react-router-dom'

import { ChevronDownIcon } from '@/components/ui/icons'

export interface SettingsItem {
  title: string
  hint?: string
  icon: ComponentType<{ className?: string }>
  to: string
  /** A short word on the right in red, e.g. "Talep gönderildi". */
  note?: string
}

/**
 * A settings-style list, as on a phone's own settings: one row per place with a soft icon tile, a title, a line of
 * hint and a chevron. The same list as the app's, so a profile looks alike on both.
 */
export function SettingsList({ items, label }: { items: SettingsItem[]; label: string }) {
  return (
    <nav aria-label={label} className="overflow-hidden rounded-2xl border border-border bg-surface">
      <ul>
        {items.map((item, index) => {
          const Icon = item.icon
          return (
            <li key={item.title} className={index > 0 ? 'border-t border-border' : ''}>
              <Link
                to={item.to}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-elevated active:bg-surface-elevated"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary/12 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-text-primary">{item.title}</span>
                  {item.hint ? <span className="block truncate text-xs text-text-secondary">{item.hint}</span> : null}
                </span>
                {item.note ? <span className="shrink-0 text-xs font-bold text-error">{item.note}</span> : null}
                <ChevronDownIcon className="h-4 w-4 shrink-0 -rotate-90 text-text-muted" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
