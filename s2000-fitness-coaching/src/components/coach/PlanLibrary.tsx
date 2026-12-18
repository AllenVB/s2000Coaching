import { useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { ChipRow, confirmDelete, Notice } from '@/components/LogParts'
import { Sheet } from '@/components/Sheet'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Checkbox, Chip, Empty, ErrorText, Field, Loading, Pill, TextLink } from '@/components/ui'
import { useSendCoachMessage } from '@/lib/coachQueries'
import { useChangeSummary, usePlanActions, usePlans, type AnyPlan, type PlanKind } from '@/lib/planQueries'
import { useStudents } from '@/lib/queries'
import { fold } from '@/lib/text'
import { colors, space } from '@/lib/theme'

const NOUN: Record<PlanKind, string> = { training: 'antrenman', nutrition: 'beslenme', cardio: 'kardiyo' }

/** How a new plan can start, besides the templates (website: PlanKinds' startOptions). */
function startsOf(kind: PlanKind, memberId?: string): { value: string; label: string }[] {
  if (kind === 'nutrition') return [{ value: 'standart', label: 'Standart düzen' }, { value: 'bos', label: 'Boş' }]
  if (!memberId) return []
  return [{ value: 'bos', label: kind === 'training' ? 'Boş (Gün 1 ile)' : 'Boş' }]
}

/**
 * A kind's plans (website: PlansPanel): the template library, or one student's plans. Pick one to edit it; make a new
 * one (for a student from a template), rename it, make it the student's active plan, tell the student what changed,
 * give students their own copy, delete it. The website's plan history and PDF stay there.
 */
export function PlanLibrary<T extends AnyPlan>({
  kind,
  memberId,
  summary,
  editor,
}: {
  kind: PlanKind
  memberId?: string
  summary: (plan: T) => string
  editor: (plan: T) => ReactNode
}) {
  const plans = usePlans<T>(kind, memberId)
  const templates = usePlans<T>(kind)
  const actions = usePlanActions(kind, memberId)
  const [picked, setPicked] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [notifying, setNotifying] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const list = useMemo(() => [...(plans.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'tr')), [plans.data])
  const selected = list.find((plan) => plan.id === picked) ?? list.find((plan) => plan.active) ?? list[0]
  const busy = actions.rename.isPending || actions.activate.isPending || actions.remove.isPending

  const run = (work: Promise<unknown>, done?: string) => {
    setMessage(null)
    setFailure(null)
    work.then(
      () => (done ? setMessage(done) : undefined),
      (error: unknown) => setFailure(error instanceof Error ? error.message : 'Bir şeyler ters gitti.'),
    )
  }

  if (plans.isLoading) return <Loading />
  if (plans.isError) return <ErrorText>{plans.error.message}</ErrorText>

  return (
    <View style={{ gap: space.md }}>
      <ChipRow label={`${NOUN[kind]} planları`}>
        {list.map((plan) => (
          <Chip key={plan.id} label={memberId && plan.active ? `● ${plan.name}` : plan.name} selected={plan.id === selected?.id && !creating} onPress={() => {
            setPicked(plan.id)
            setCreating(false)
            setRenaming(false)
            setMessage(null)
          }} />
        ))}
        <Chip label="+ Yeni" selected={creating || list.length === 0} onPress={() => setCreating(true)} />
      </ChipRow>

      {creating || list.length === 0 ? (
        <CreateCard
          kind={kind}
          memberId={memberId}
          templates={templates.data ?? []}
          onCancel={list.length > 0 ? () => setCreating(false) : undefined}
          onCreate={(name, start) =>
            actions.create.mutateAsync({ name, start }).then((created) => {
              setCreating(false)
              if (created) setPicked(created.id)
              setMessage(memberId ? 'Plan oluşturuldu. Öğrenci görsün diye aktif yapmayı unutma.' : 'Şablon oluşturuldu.')
            })
          }
        />
      ) : null}

      {selected && !creating ? (
        <>
          <Card style={{ gap: space.md }}>
            {renaming ? (
              <RenameField
                name={selected.name}
                onCancel={() => setRenaming(false)}
                onSave={(name) => run(actions.rename.mutateAsync({ plan: selected, name }).then(() => setRenaming(false)))}
                busy={actions.rename.isPending}
              />
            ) : (
              <View style={styles.head}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.name}>{selected.name}</Text>
                  <Text style={styles.muted}>{summary(selected)}</Text>
                </View>
                {memberId ? <Pill label={selected.active ? 'Aktif' : 'Pasif'} tone={selected.active ? 'success' : 'muted'} /> : <Pill label="Şablon" />}
              </View>
            )}
            <View style={styles.actions}>
              {memberId && !selected.active ? (
                <Button label="Aktif yap" busy={actions.activate.isPending} onPress={() => run(actions.activate.mutateAsync(selected), 'Plan aktif yapıldı; öğrenci artık bunu görüyor.')} />
              ) : null}
              {memberId ? <Button label="Öğrenciye bildir" variant="secondary" onPress={() => setNotifying(true)} /> : null}
              <Button label="Öğrencilere ver" variant="secondary" disabled={busy} onPress={() => setAssigning(true)} />
            </View>
            <View style={styles.links}>
              {!renaming ? <TextLink label="Adını değiştir" onPress={() => setRenaming(true)} /> : null}
              <TextLink
                label="Planı sil"
                onPress={() =>
                  confirmDelete('Planı sil', `"${selected.name}" silinsin mi? ${memberId ? 'Bu plana girilmiş kayıtlar da silinebilir. ' : ''}Bu geri alınamaz.`, () =>
                    run(actions.remove.mutateAsync(selected).then(() => setPicked(null)), 'Plan silindi.'),
                  )
                }
              />
            </View>
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <ErrorText>{failure}</ErrorText> : null}
          </Card>
          <View key={selected.id}>{editor(selected)}</View>
        </>
      ) : null}

      {assigning && selected ? (
        <AssignSheet
          planName={selected.name}
          excludeMemberId={memberId}
          onClose={() => setAssigning(false)}
          onAssign={(memberIds) =>
            actions.assign.mutateAsync({ plan: selected, memberIds }).then((result) => {
              setAssigning(false)
              setMessage(`${result?.assigned ?? memberIds.length} öğrenciye kendi kopyası verildi ve aktif yapıldı.`)
            })
          }
        />
      ) : null}
      {notifying && selected && memberId ? <NotifySheet planId={selected.id} memberId={memberId} onClose={() => setNotifying(false)} /> : null}
    </View>
  )
}

function CreateCard({
  kind,
  memberId,
  templates,
  onCancel,
  onCreate,
}: {
  kind: PlanKind
  memberId?: string
  templates: AnyPlan[]
  onCancel?: () => void
  onCreate: (name: string, start: string) => Promise<void>
}) {
  const starts = [...startsOf(kind, memberId), ...(memberId ? templates.map((plan) => ({ value: `sablon:${plan.id}`, label: `Şablon: ${plan.name}` })) : [])]
  const [name, setName] = useState('')
  const [start, setStart] = useState(starts[0]?.value ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    const trimmed = name.trim() || (start.startsWith('sablon:') ? (starts.find((entry) => entry.value === start)?.label.replace('Şablon: ', '') ?? '') : '')
    if (!trimmed) {
      setError('Plana bir ad ver.')
      return
    }
    setPending(true)
    setError(null)
    onCreate(trimmed, start)
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Oluşturulamadı.'))
      .finally(() => setPending(false))
  }
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.name}>{memberId ? `Yeni ${NOUN[kind]} planı` : `Yeni ${NOUN[kind]} şablonu`}</Text>
      <Field label="Plan adı" value={name} onChangeText={setName} placeholder={kind === 'training' ? 'Örn. Push / Pull / Legs' : 'Örn. Yağ yakımı'} maxLength={120} />
      {starts.length > 0 ? (
        <ChipRow label="Başlangıç">
          {starts.map((entry) => (
            <Chip key={entry.value} label={entry.label} selected={entry.value === start} onPress={() => setStart(entry.value)} />
          ))}
        </ChipRow>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Oluştur" busy={pending} onPress={submit} />
      {onCancel ? <TextLink label="Vazgeç" onPress={onCancel} /> : null}
    </Card>
  )
}

function RenameField({ name, onSave, onCancel, busy }: { name: string; onSave: (name: string) => void; onCancel: () => void; busy: boolean }) {
  const [value, setValue] = useState(name)
  return (
    <View style={{ gap: space.sm }}>
      <Field label="Plan adı" value={value} onChangeText={setValue} maxLength={120} autoFocus />
      <View style={styles.actions}>
        <Button label="Kaydet" busy={busy} disabled={value.trim() === ''} onPress={() => onSave(value.trim())} />
        <Button label="Vazgeç" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  )
}

/** "Öğrencilere ver": each chosen active student gets an own copy, made their active plan. */
function AssignSheet({
  planName,
  excludeMemberId,
  onClose,
  onAssign,
}: {
  planName: string
  excludeMemberId?: string
  onClose: () => void
  onAssign: (memberIds: string[]) => Promise<void>
}) {
  const students = useStudents()
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const visible = useMemo(() => {
    const needle = fold(search.trim().replace(/^#/, ''))
    return (students.data ?? []).filter(
      (member) =>
        member.id !== excludeMemberId &&
        member.status === 'ACTIVE' &&
        (needle === '' || fold(`${member.fullName} ${member.email} ${member.memberNumber}`).includes(needle)),
    )
  }, [students.data, search, excludeMemberId])
  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const submit = () => {
    setPending(true)
    setError(null)
    onAssign([...chosen])
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Verilemedi.'))
      .finally(() => setPending(false))
  }
  return (
    <Sheet title="Öğrencilere ver" onClose={onClose} busy={pending}>
      <Body muted>{`“${planName}” seçtiğin her öğrenciye kendi kopyası olarak verilir ve aktif planı olur. Öğrencinin eski planı silinmez, pasif kalır.`}</Body>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Öğrenci ara"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Öğrenci ara"
        autoCapitalize="none"
        style={styles.search}
      />
      {students.isLoading ? <Loading /> : null}
      {students.data && visible.length === 0 ? <Empty title="Aktif öğrenci bulunamadı" /> : null}
      {visible.map((member) => (
        <Checkbox key={member.id} checked={chosen.has(member.id)} onChange={() => toggle(member.id)}>
          {member.fullName}
        </Checkbox>
      ))}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={chosen.size > 0 ? `${chosen.size} öğrenciye ver` : 'Öğrenci seç'} busy={pending} disabled={chosen.size === 0} onPress={submit} />
    </Sheet>
  )
}

/** "Öğrenciye bildir": the server's summary of what changed, editable, sent as a message (website: NotifyStudentDialog). */
function NotifySheet({ planId, memberId, onClose }: { planId: string; memberId: string; onClose: () => void }) {
  const summary = useChangeSummary(planId)
  const send = useSendCoachMessage(memberId)
  const [text, setText] = useState<string | null>(null)
  const body = text ?? summary.data?.text ?? ''
  return (
    <Sheet title="Öğrenciye bildir" onClose={onClose} busy={send.isPending}>
      {summary.isLoading ? <Loading /> : null}
      {summary.isError ? <ErrorText>{summary.error.message}</ErrorText> : null}
      {send.isSuccess ? (
        <Notice tone="success">Gönderildi.</Notice>
      ) : (
        <>
          <Field label="Mesaj" value={body} onChangeText={setText} multiline maxLength={4000} />
          {send.isError ? <ErrorText>{send.error.message}</ErrorText> : null}
          <Button label="Gönder" busy={send.isPending} disabled={body.trim() === ''} onPress={() => send.mutate(body.trim())} />
        </>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  search: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    fontSize: 16,
  },
})
