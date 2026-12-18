import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, Checkbox, ErrorText, Eyebrow } from '@/components/ui'
import { useApi, useAuth } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { dayText } from '@/lib/dates'
import { colors, radius, space } from '@/lib/theme'
import { STORY_STATUS, type Story } from '@/types/story'

const KEY = ['member', 'success-stories']

/**
 * "Başarı Hikâyem" (website: StoryConsentPanel): the only place a member answers "may we show your story on the site?".
 * Its own explicit consent, with its own text and its own box, never bundled with anything else; it can be taken back
 * at any time. Renders nothing until the coach has proposed a story.
 */
export function StoryConsent() {
  const request = useApi()
  const { session } = useAuth()
  const stories = useQuery({
    queryKey: KEY,
    queryFn: async () => (await request<Story[]>('/api/member/success-stories')) ?? [],
    enabled: session?.role === 'member',
  })
  if (!stories.data || stories.data.length === 0) return null
  return (
    <View style={{ gap: space.md }}>
      <Eyebrow>Başarı hikâyem</Eyebrow>
      <Body muted>Koçun hikâyeni sitede paylaşmak istiyor. Onay vermek tamamen senin kararın.</Body>
      {stories.data.map((story) => (
        <StoryCard key={story.id} story={story} token={session?.token ?? ''} />
      ))}
    </View>
  )
}

function StoryCard({ story, token }: { story: Story; token: string }) {
  const request = useApi()
  const queryClient = useQueryClient()
  const [agreed, setAgreed] = useState(false)
  const decide = useMutation({
    mutationFn: (decision: 'consent' | 'decline' | 'revoke') =>
      request<Story>(`/api/member/success-stories/${story.id}/${decision}`, {
        method: 'POST',
        // Consent has to be an explicit true; the server refuses the call without it.
        ...(decision === 'consent' ? { body: { agreed: true } } : {}),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={[styles.title, { flex: 1 }]}>{story.title}</Text>
        <Text style={styles.status}>{STORY_STATUS[story.status].label}</Text>
      </View>
      {story.photos.length > 0 ? (
        <View style={styles.grid}>
          {story.photos.map((photo) => (
            <View key={photo.id} style={styles.cell}>
              <Image
                source={{ uri: `${API_BASE_URL}/api/member/success-story-photos/${photo.id}/content`, headers: { Authorization: `Bearer ${token}` } }}
                resizeMode="cover"
                accessibilityLabel={photo.caption}
                style={styles.photo}
              />
              <Text style={styles.small}>{photo.caption}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={styles.small}>
        Sitede şu adla görünür: <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{story.displayName}</Text>
      </Text>
      {story.quote ? <Text style={[styles.body, { fontStyle: 'italic' }]}>“{story.quote}”</Text> : null}
      <Text style={styles.body}>{story.body}</Text>

      {story.status === 'AWAITING_CONSENT' ? (
        <View style={styles.ask}>
          {story.consentText ? <Text style={styles.body}>{story.consentText}</Text> : null}
          <Checkbox checked={agreed} onChange={setAgreed}>
            <Body>Yukarıdaki metni okudum; fotoğraflarım ve hikâyem için açık rıza veriyorum.</Body>
          </Checkbox>
          <Button label="Onaylıyorum" disabled={!agreed} busy={decide.isPending} onPress={() => decide.mutate('consent')} />
          <Button label="Kabul etmiyorum" variant="ghost" disabled={decide.isPending} onPress={() => decide.mutate('decline')} />
          <Text style={styles.small}>"Kabul etmiyorum" dersen fotoğraf kopyaları silinir ve hikâye hiçbir yerde yayınlanmaz.</Text>
        </View>
      ) : null}

      {story.status === 'CONSENTED' || story.status === 'PUBLISHED' ? (
        <View style={{ gap: space.sm }}>
          <Text style={[styles.small, { color: colors.success }]}>
            {story.consentAt ? `${dayText(story.consentAt.slice(0, 10))} tarihinde onay verdin.` : 'Onay verdin.'}
            {story.status === 'PUBLISHED' ? ' Hikâyen şu an sitede yayında.' : ' Henüz yayınlanmadı.'}
          </Text>
          <Button label="Onayımı geri çekiyorum" variant="secondary" busy={decide.isPending} onPress={() => decide.mutate('revoke')} />
          <Text style={styles.small}>Geri çektiğinde hikâye hemen yayından kalkar ve fotoğraf kopyaları silinir.</Text>
        </View>
      ) : null}
      {story.status === 'DECLINED' ? <Text style={styles.small}>Bu hikâyeyi kabul etmedin; hiçbir yerde yayınlanmaz.</Text> : null}
      {story.status === 'REVOKED' ? <Text style={styles.small}>Onayını geri çektin; hikâye yayından kalktı ve fotoğraf kopyaları silindi.</Text> : null}
      {decide.isError ? <ErrorText>{decide.error.message}</ErrorText> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  status: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '47%', gap: 4 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
  ask: { gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.05)' },
})
