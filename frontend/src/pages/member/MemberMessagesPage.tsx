import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useMyMessages, useSendMyMessage, useMyUnreadMessages } from '@/api/messagesApi'
import { MemberAppointmentsPanel } from '@/components/appointments/MemberAppointmentsPanel'
import { FormCheckPanel } from '@/components/messages/FormCheckPanel'
import { MessageThread } from '@/components/messages/MessageThread'
import { PageHeading } from '@/components/ui/PageHeading'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { useMemberAttachments } from '@/api/messageAttachmentsApi'

const TABS = [
  { value: 'mesaj', label: 'Mesaj At' },
  { value: 'form', label: 'Hareket Formu Gönder' },
  { value: 'randevu', label: 'Randevu' },
] as const

/** Quick starts: one tap fills the composer with the opening of a question, which is how a first message gets written. */
const TOPICS = [
  { label: 'Antrenman sorusu', draft: 'Antrenmanla ilgili bir sorum var: ' },
  { label: 'Beslenme sorusu', draft: 'Beslenmeyle ilgili bir sorum var: ' },
  { label: 'İstek / şikayet', draft: 'Programla ilgili isteğim / şikayetim: ' },
  // Not "ödeme": inside the store apps nothing may point to paying, and a membership question covers it anyway.
  { label: 'Üyelik sorusu', draft: 'Üyeliğimle ilgili bir sorum var: ' },
]

/**
 * "Mesajlar": a conversation with the coach, and — one tab over — the place to send a link to a video of
 * a lift for the coach to look at and answer.
 */
export function MemberMessagesPage() {
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('sekme'), [...TABS])
  // The "Koçuna sor" shortcuts arrive with their question in the address.
  const [draft, setDraft] = useState(params.get('soru') ?? '')
  const { data: unread } = useMyUnreadMessages()

  const { data: messages, isLoading, error } = useMyMessages()
  const attachments = useMemberAttachments()
  const sendMessage = useSendMyMessage()

  return (
    <>
      <PageHeading
        title="Mesajlar"
        description="Koçuna soru sor, isteğini ilet ya da bir hareketinin videosunu gönderip geri bildirim al."
      />

      <section className="mb-6 flex items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg font-black text-canvas" aria-hidden>
          K
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-text-primary">Koçun</p>
          <p className="text-xs leading-relaxed text-text-secondary">
            {unread && unread.unread > 0
              ? `${unread.unread} yeni yanıtın var.`
              : 'Yazdıklarını koçun okuyup buradan yanıtlar.'}
          </p>
        </div>
      </section>

      <SectionTabs label="Mesaj türü" tabs={[...TABS]} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })} />

      <TabPanel tabs={TABS} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })}>
        {tab === 'mesaj' ? (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              {TOPICS.map((topic) => (
                <button
                  key={topic.label}
                  type="button"
                  onClick={() => setDraft(topic.draft)}
                  className="rounded-full border border-border-strong bg-surface-elevated px-3.5 min-h-10 text-xs sm:min-h-0 sm:py-1.5 font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary"
                >
                  {topic.label}
                </button>
              ))}
            </div>
            <MessageThread
              attachments={attachments}
              // A topic chip or a shortcut replaces the untouched draft with a fresh composer.
              key={draft}
              messages={messages}
              viewpoint="MEMBER"
              isLoading={isLoading}
              error={error}
              onSend={(body) => sendMessage.mutate({ body })}
              isSending={sendMessage.isPending}
              sendError={sendMessage.isError ? sendMessage.error.message : null}
              emptyLabel="Henüz mesaj yok. İlk mesajı sen yazabilirsin; yukarıdaki konulardan birine dokunmak başlamayı kolaylaştırır."
              initialDraft={draft || undefined}
            />
          </>
        ) : tab === 'form' ? (
          <FormCheckPanel />
        ) : (
          <MemberAppointmentsPanel />
        )}
      </TabPanel>
    </>
  )
}
