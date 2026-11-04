import { Link } from 'react-router-dom'

/** The member's way to their printable plan, from the pages that show the plan. */
export function PrintLink() {
  return (
    <Link
      to="/uye/cikti"
      className="inline-flex min-h-10 items-center rounded-lg border border-border-strong px-3.5 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary"
    >
      Yazdır / PDF
    </Link>
  )
}
