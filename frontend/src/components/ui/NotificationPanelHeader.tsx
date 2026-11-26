/** The panel's title, how to remove entries on a phone, and clearing them all. */
export function NotificationPanelHeader({
  title = 'Bildirimler',
  subtitle,
  count,
  onClear,
}: {
  title?: string
  subtitle?: string
  count: number
  onClear: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border bg-surface-elevated px-4 py-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-text-primary">{title}</p>
        {subtitle ? <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p> : null}
        {count > 0 ? (
          <p className="mt-0.5 text-xs text-text-muted [@media(pointer:fine)]:hidden">Silmek için sola kaydır</p>
        ) : null}
      </div>
      {count > 0 ? (
        <button
          type="button"
          onClick={onClear}
          className="shrink-0 text-xs font-semibold text-text-muted transition-colors hover:text-text-primary"
        >
          Tümünü temizle
        </button>
      ) : null}
    </div>
  )
}
