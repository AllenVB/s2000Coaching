import { Stack, useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet } from 'react-native'

import { Text } from '@/components/Text'
import { Empty, ErrorText, Loading } from '@/components/ui'
import { isLegalSlug, legalTitle, type LegalSlug } from '@/lib/legal'
import { useLegalDocument } from '@/lib/queries'
import { colors, space } from '@/lib/theme'

/** A legal page as the coach published it on the site, read in the app. */
export default function LegalPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  if (!isLegalSlug(slug)) return <Empty title="Sayfa bulunamadı" />
  return <LegalText slug={slug} />
}

function LegalText({ slug }: { slug: LegalSlug }) {
  const document = useLegalDocument(slug)
  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: legalTitle(slug) }} />
      {document.isLoading ? <Loading /> : null}
      {document.isError ? <ErrorText>{document.error.message}</ErrorText> : null}
      {document.data ? <Text style={styles.text}>{document.data.content}</Text> : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl },
  text: { color: colors.textPrimary, fontSize: 15, lineHeight: 23 },
})
