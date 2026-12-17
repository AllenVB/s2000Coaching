import { Redirect } from 'expo-router'

import { Loading, Screen } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { homeOf } from '@/lib/session'

/**
 * Opens where the person belongs: a member on their plans, the coach on the students, and anyone signed out on the
 * open home page (everything to look at, nothing to change without an account).
 */
export default function Index() {
  const { session } = useAuth()
  if (session === undefined) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    )
  }
  return <Redirect href={homeOf(session)} />
}
