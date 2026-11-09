import type { QueryClient } from '@tanstack/react-query'

/**
 * Drops everything cached while a member was signed in: their plans, logs, messages, profile. Without this, the next
 * person to sign in on the same phone or computer saw the previous member's plan for a moment, until their own arrived.
 * The coach's caches (`admin-…`) are left alone: that is a separate sign-in, possibly open in another tab. Public data
 * (packages, site texts) goes too; it is simply fetched again.
 */
export function forgetMemberQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: (query) => !String(query.queryKey[0]).startsWith('admin-') })
}
