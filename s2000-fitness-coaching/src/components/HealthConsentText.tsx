import { router } from 'expo-router'
import { StyleSheet } from 'react-native'

import { Text } from '@/components/Text'
import { TextLink } from '@/components/ui'
import { colors } from '@/lib/theme'

/** What the health-data consent covers, with its full text one tap away; shown wherever the consent can be given. */
export function HealthConsentText() {
  return (
    <Text style={styles.text}>
      Boy, kilo, vücut ölçülerin, gelişim fotoğrafların ve durum bildirimlerin sağlık verisidir. Bunların sana özel
      program hazırlanması ve ilerlemenin takibi için işlenmesi açık rızana bağlıdır (
      <TextLink label="Açık Rıza Metni" onPress={() => router.push({ pathname: '/yasal/[slug]', params: { slug: 'acik-riza' } })} />
      ). Rıza vermesen de uygulamayı kullanabilirsin; yalnızca bu bölümler kapalı kalır.
    </Text>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
})
