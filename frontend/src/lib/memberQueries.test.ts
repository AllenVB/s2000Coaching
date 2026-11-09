import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import { forgetMemberQueries } from './memberQueries'

describe('forgetMemberQueries', () => {
  it("drops the member's cached data and keeps the coach's", () => {
    const client = new QueryClient()
    client.setQueryData(['member-training-plan'], { name: 'PPL' })
    client.setQueryData(['member-messages'], [])
    client.setQueryData(['member-cardio-plan'], null)
    client.setQueryData(['admin-members'], [])
    client.setQueryData(['admin-member-plans', 'm1'], [])

    forgetMemberQueries(client)

    const left = client.getQueryCache().getAll().map((query) => query.queryKey[0])
    expect(left.sort()).toEqual(['admin-member-plans', 'admin-members'])
  })
})
