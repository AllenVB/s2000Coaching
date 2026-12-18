import { useState } from 'react'
import { Alert, Linking, StyleSheet, View } from 'react-native'

import { ChipRow, Notice } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, ErrorText, Eyebrow, Field, Loading, TextLink } from '@/components/ui'
import { dayText } from '@/lib/dates'
import { useExperience, useSiteSettings, useUpdateLegal, useUpdateSocial } from '@/lib/siteQueries'
import { colors, space } from '@/lib/theme'
import { hasTemplate, legalTemplate } from '@/shared/legalTemplates'
import type { LegalDocument, SiteSocial } from '@/types/site'

const SITE = 's2000coaching.me'

/** "İçerik" (website: SiteSettingsEditor and Tecrübelerim): the site's links, its legal pages and the coach's notes. */
export function SiteContent() {
  const settings = useSiteSettings()
  return (
    <View style={{ gap: space.lg }}>
      {settings.isLoading ? <Loading /> : null}
      {settings.isError ? <ErrorText>{settings.error.message}</ErrorText> : null}
      {settings.data ? (
        <>
          <SocialCard social={settings.data.social} />
          <LegalCard documents={settings.data.legal} />
        </>
      ) : null}
      <Experience />
    </View>
  )
}

function SocialCard({ social }: { social: SiteSocial }) {
  const update = useUpdateSocial()
  const [instagram, setInstagram] = useState(social.instagram ?? '')
  const [youtube, setYoutube] = useState(social.youtube ?? '')
  const [whatsapp, setWhatsapp] = useState(social.whatsapp ?? '')
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Bağlantılar</Eyebrow>
      <Field label="Instagram" value={instagram} onChangeText={setInstagram} autoCapitalize="none" placeholder="@kullaniciadi ya da instagram.com adresi" />
      <Field label="YouTube" value={youtube} onChangeText={setYoutube} autoCapitalize="none" placeholder="youtube.com ya da youtu.be adresi" />
      <Field label="WhatsApp" value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="+90 555 111 22 33 ya da wa.me adresi" />
      {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
      {update.isSuccess && !update.isPending ? <Notice tone="success">Kaydedildi</Notice> : null}
      <Button label="Kaydet" busy={update.isPending} onPress={() => update.mutate({ instagram, youtube, whatsapp })} />
    </Card>
  )
}

function LegalCard({ documents }: { documents: LegalDocument[] }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [taxInfo, setTaxInfo] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const details = { name: name.trim(), email: email.trim(), address: address.trim(), site: SITE, phone: phone.trim(), taxInfo: taxInfo.trim() }
  const ready = details.name !== '' && /\S+@\S+\.\S+/.test(details.email) && details.address !== ''
  const document = documents.find((entry) => entry.slug === open)
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Yasal sayfalar</Eyebrow>
      <Body muted>
        Hazır metinler kanuna ve Kurul rehberlerine göre, sitenin ve uygulamanın gerçekte yaptıkları için yazıldı; senin bilgilerinle doldurulur.
        Hukuki danışmanlık değildir: yayınlamadan önce oku.
      </Body>
      <Text style={styles.subhead}>Hazır metinler için bilgilerin</Text>
      <Field label="Veri sorumlusu adı soyadı" value={name} onChangeText={setName} />
      <Field label="KVKK başvuru e-postası" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Yazışma adresi" value={address} onChangeText={setAddress} />
      <Field label="Telefon (satış metinleri için)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Vergi dairesi / no (varsa)" value={taxInfo} onChangeText={setTaxInfo} />
      <ChipRow label="Metin">
        {documents.map((entry) => (
          <Chip key={entry.slug} label={entry.title} selected={entry.slug === open} onPress={() => setOpen(entry.slug === open ? null : entry.slug)} />
        ))}
      </ChipRow>
      {document ? <LegalEditor key={document.slug} document={document} details={details} ready={ready} /> : null}
    </Card>
  )
}

function LegalEditor({ document, details, ready }: { document: LegalDocument; details: Parameters<typeof legalTemplate>[1]; ready: boolean }) {
  const update = useUpdateLegal()
  const [content, setContent] = useState(document.content ?? '')
  const fillFromTemplate = () => {
    const text = legalTemplate(document.slug, details)
    if (!text) return
    if (content.trim() === '') {
      setContent(text)
      return
    }
    Alert.alert(document.title, `${document.title} kutusundaki metin hazır metinle değiştirilsin mi? Kaydetmeden önce yayındaki hali değişmez.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Değiştir', onPress: () => setContent(text) },
    ])
  }
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={[styles.subhead, { flex: 1 }]}>{document.title}</Text>
        <Text style={[styles.small, { color: document.content ? colors.success : colors.textMuted }]}>
          {document.content ? `Yayında${document.updatedAt ? ` · ${dayText(document.updatedAt.slice(0, 10))}` : ''}` : 'Yayınlanmadı'}
        </Text>
      </View>
      <Field label={`${document.title} metni`} value={content} onChangeText={setContent} multiline maxLength={100_000} placeholder="Metni buraya yapıştır…" />
      {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
      {update.isSuccess && !update.isPending ? <Notice tone="success">Kaydedildi</Notice> : null}
      <Button label="Kaydet" busy={update.isPending} onPress={() => update.mutate({ slug: document.slug, content })} />
      {hasTemplate(document.slug) ? (
        <Button label="Hazır metni kullan" variant="secondary" disabled={!ready} onPress={fillFromTemplate} />
      ) : null}
      {hasTemplate(document.slug) && !ready ? <Body muted>Önce yukarıya ad, e-posta ve adres yaz.</Body> : null}
      <TextLink label="Sitede aç" onPress={() => void Linking.openURL(`https://${SITE}/yasal/${document.slug}`)} />
    </View>
  )
}

/** "Tecrübelerim": read only, as on the website. */
function Experience() {
  const categories = useExperience()
  const [picked, setPicked] = useState<string | null>(null)
  const list = categories.data ?? []
  const active = list.find((category) => category.id === picked) ?? list[0]
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Tecrübelerim</Eyebrow>
      <Body muted>Antrenman, beslenme ve kardiyo alanlarında yıllar içinde edindiğin tecrübeler. Ana sayfadan kaldırıldı; yalnızca yönetimde görünür.</Body>
      {categories.isLoading ? <Loading /> : null}
      {categories.isError ? <ErrorText>{categories.error.message}</ErrorText> : null}
      {list.length > 1 ? (
        <ChipRow label="Kategori">
          {list.map((category) => (
            <Chip key={category.id} label={category.name} selected={category.id === active?.id} onPress={() => setPicked(category.id)} />
          ))}
        </ChipRow>
      ) : null}
      {active && active.topics.length === 0 ? <Body muted>Bu kategoride henüz başlık eklenmedi.</Body> : null}
      {active?.topics.map((topic) => (
        <View key={topic.id} style={{ gap: space.xs }}>
          <Text style={styles.subhead}>{topic.name}</Text>
          {topic.notes.map((note) => (
            <Text key={note.id} style={styles.note}>
              • {note.content}
            </Text>
          ))}
        </View>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  subhead: { color: colors.textPrimary, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  small: { fontSize: 12 },
  note: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
})
