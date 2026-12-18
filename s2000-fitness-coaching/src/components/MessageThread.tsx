import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { choosePhoto } from '@/components/PhotoPicker'
import { Text, TextInput } from '@/components/Text'
import { VoicePlayer, VoiceRecorder } from '@/components/Voice'
import { Body, Button, ErrorText } from '@/components/ui'
import { API_BASE_URL } from '@/lib/client'
import { dateTimeText } from '@/lib/dates'
import type { PickedImage } from '@/lib/images'
import { MAX_MESSAGE_LENGTH } from '@/lib/inbox'
import { colors, radius, space } from '@/lib/theme'
import type { Message, MessageSender } from '@/types/message'

/**
 * A conversation between a member and the coach, oldest first, with a box to write the next message. Used by both
 * sides: `me` says whose bubbles sit on the right. A photo can be sent where `photo` is given, a voice message where
 * `voice` is; photos and voice messages are fetched with the session's token.
 */
export function MessageThread({
  messages,
  me,
  token,
  attachmentPath,
  onSend,
  sending,
  sendError,
  draft,
  onDraft,
  placeholder,
  photo,
  voice,
}: {
  messages: Message[]
  me: MessageSender
  token: string
  attachmentPath: (messageId: string) => string
  onSend: (body: string, done: () => void) => void
  sending: boolean
  sendError: string | null
  draft: string
  onDraft: (text: string) => void
  placeholder: string
  /** Sending a photo, with what is written in the box as its caption; left out where a photo may not be sent. */
  photo?: { onSend: (image: PickedImage, caption: string, done: () => void) => void; sending: boolean; error: string | null }
  /** Recording and sending a voice message; left out where one may not be sent. */
  voice?: { onSend: (uri: string, seconds: number, done: () => void) => void; sending: boolean; error: string | null }
}) {
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<PickedImage | null>(null)
  const [recording, setRecording] = useState(false)
  const ordered = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const send = () => {
    const body = draft.trim()
    setError(null)
    if (!body) {
      setError('Önce mesajını yaz.')
      return
    }
    if (body.length > MAX_MESSAGE_LENGTH) {
      setError(`Mesaj en fazla ${MAX_MESSAGE_LENGTH} karakter olabilir.`)
      return
    }
    onSend(body, () => onDraft(''))
  }

  return (
    <View style={{ gap: space.md }}>
      {ordered.length === 0 ? <Body muted>Henüz mesaj yok. İlk mesajı sen yaz.</Body> : null}
      {ordered.map((message) => {
        const mine = message.sender === me
        return (
          <View key={message.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
            {message.attachment?.kind === 'IMAGE' ? (
              <Image
                source={{ uri: `${API_BASE_URL}${attachmentPath(message.id)}`, headers: { Authorization: `Bearer ${token}` } }}
                resizeMode="cover"
                accessibilityLabel="Mesajdaki fotoğraf"
                style={styles.photo}
              />
            ) : null}
            {message.attachment?.kind === 'AUDIO' ? (
              <VoicePlayer
                uri={`${API_BASE_URL}${attachmentPath(message.id)}`}
                token={token}
                contentType={message.attachment.contentType}
                durationSeconds={message.attachment.durationSeconds}
                mine={mine}
              />
            ) : null}
            {message.body ? <Text style={[styles.body, mine && { color: colors.canvas }]}>{message.body}</Text> : null}
            <Text style={[styles.meta, mine && { color: 'rgba(10, 8, 7, 0.7)' }]}>
              {dateTimeText(message.createdAt)}
              {mine ? (message.readAt ? ' · okundu' : ' · iletildi') : ''}
            </Text>
          </View>
        )
      })}
      <TextInput
        value={draft}
        onChangeText={onDraft}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        accessibilityLabel="Mesajın"
        multiline
        maxLength={MAX_MESSAGE_LENGTH}
        style={styles.input}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {sendError ? <ErrorText>Gönderilemedi: {sendError}</ErrorText> : null}
      {picked && photo ? (
        <View style={{ gap: space.sm }}>
          <Image source={{ uri: picked.uri }} resizeMode="cover" style={styles.preview} accessibilityLabel="Gönderilecek fotoğraf" />
          <Body muted>Kutuya yazdığın, fotoğrafın açıklaması olarak gider.</Body>
          {photo.error ? <ErrorText>Fotoğraf gönderilemedi: {photo.error}</ErrorText> : null}
          <Button
            label="Fotoğrafı gönder"
            busy={photo.sending}
            onPress={() =>
              photo.onSend(picked, draft.trim().slice(0, MAX_MESSAGE_LENGTH), () => {
                setPicked(null)
                onDraft('')
              })
            }
          />
          <Button label="Vazgeç" variant="ghost" onPress={() => setPicked(null)} />
        </View>
      ) : recording && voice ? (
        <VoiceRecorder onSend={voice.onSend} sending={voice.sending} error={voice.error} onClose={() => setRecording(false)} />
      ) : (
        <View style={styles.actions}>
          {voice ? (
            <View style={{ flex: 1 }}>
              <Button
                label="🎤 Ses"
                variant="secondary"
                onPress={() => {
                  setError(null)
                  setRecording(true)
                }}
              />
            </View>
          ) : null}
          {photo ? (
            <View style={{ flex: 1 }}>
              <Button
                label="📷 Fotoğraf"
                variant="secondary"
                onPress={() => {
                  setError(null)
                  choosePhoto(setPicked, setError)
                }}
              />
            </View>
          ) : null}
          <View style={{ flex: 2 }}>
            <Button label="Gönder" onPress={send} busy={sending} />
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '85%', borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surfaceHigh, borderBottomLeftRadius: 6 },
  body: { color: colors.textPrimary, fontSize: 15, lineHeight: 21 },
  meta: { color: colors.textMuted, fontSize: 11 },
  photo: { width: 220, height: 220, borderRadius: radius.md, backgroundColor: colors.surface },
  preview: { width: 160, height: 160, borderRadius: radius.md, backgroundColor: colors.surface },
  actions: { flexDirection: 'row', gap: space.sm },
  input: {
    minHeight: 96,
    maxHeight: 200,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    padding: space.md,
    fontSize: 16,
    textAlignVertical: 'top',
  },
})
