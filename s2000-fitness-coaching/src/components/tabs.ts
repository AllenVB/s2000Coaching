import { colors } from '@/lib/theme'

/** The areas draw their own bar (components/TabBar.tsx); these only set the screens behind it. */
export const tabScreenOptions = {
  headerShown: false,
  sceneStyle: { backgroundColor: colors.canvas },
}
