import { Linking, StyleSheet, View } from 'react-native'

import { confirmDelete } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading, Pill, Row, TextLink } from '@/components/ui'
import { dateTimeText } from '@/lib/dates'
import { useDeleteLead, useLeads, useSetLeadStatus } from '@/lib/siteQueries'
import { colors, space } from '@/lib/theme'

/**
 * "Başvurular" (website: Satış → LeadsPage): free pre-assessment requests from the home page, newest first: who to call
 * back, what they want, and who is done. Only these come over from the sales page; orders and prices stay on the website.
 */
export function Leads() {
  const leads = useLeads()
  const setStatus = useSetLeadStatus()
  const remove = useDeleteLead()
  if (leads.isLoading) return <Loading />
  if (leads.isError) return <ErrorText>{leads.error.message}</ErrorText>
  const rows = [...(leads.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const open = rows.filter((lead) => lead.status === 'NEW').length
  return (
    <View style={{ gap: space.md }}>
      <Body muted>
        Ana sayfadaki ücretsiz ön değerlendirme formu. {open > 0 ? `${open} kişi dönüş bekliyor.` : 'Bekleyen başvuru yok.'}
      </Body>
      {rows.length === 0 ? <Empty title="Henüz başvuru yok" /> : null}
      {setStatus.isError ? <ErrorText>{setStatus.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      {rows.map((lead) => (
        <Card key={lead.id} style={{ gap: space.sm }}>
          <View style={styles.head}>
            <Text style={[styles.name, { flex: 1 }]}>{lead.fullName}</Text>
            <Pill label={lead.status === 'NEW' ? 'Yeni' : 'Dönüş yapıldı'} tone={lead.status === 'NEW' ? 'primary' : 'success'} />
          </View>
          <Text style={styles.muted}>{dateTimeText(lead.createdAt)}</Text>
          <Row label="Telefon" value={lead.phone} />
          {lead.email ? <Row label="E-posta" value={lead.email} /> : null}
          <Row label="Hedef" value={lead.goal} />
          {lead.level ? <Row label="Spor geçmişi" value={lead.level} /> : null}
          {lead.heightCm ? <Row label="Boy" value={`${lead.heightCm} cm`} /> : null}
          {lead.weightKg ? <Row label="Kilo" value={`${lead.weightKg} kg`} /> : null}
          {lead.note ? <Body muted>{lead.note}</Body> : null}
          <View style={styles.links}>
            <TextLink label="Ara" onPress={() => void Linking.openURL(`tel:${lead.phone.replace(/\s+/g, '')}`)} />
            {lead.email ? <TextLink label="E-posta yaz" onPress={() => void Linking.openURL(`mailto:${lead.email}`)} /> : null}
          </View>
          <Button
            label={lead.status === 'NEW' ? 'Dönüş yapıldı olarak işaretle' : 'Yeniye çevir'}
            variant="secondary"
            onPress={() => setStatus.mutate({ id: lead.id, status: lead.status === 'NEW' ? 'CONTACTED' : 'NEW' })}
          />
          <TextLink label="Sil" onPress={() => confirmDelete('Başvuruyu sil', `${lead.fullName} başvurusu silinsin mi?`, () => remove.mutate(lead.id))} />
        </Card>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 12 },
  links: { flexDirection: 'row', gap: space.lg },
})
