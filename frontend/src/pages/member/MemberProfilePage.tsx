import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'

import { usePushNotifications, useInstallPrompt } from '@/api/pushApi'
import { useChangeMemberPassword, useDeletionRequest, useSetReminders, useUpdateMyProfile } from '@/api/memberAuthApi'
import { useMyQuestionnaire } from '@/api/questionnaireApi'
import { MembershipCard } from '@/components/member/MembershipCard'
import { MemberStatusBadge } from '@/components/member/MemberStatusBadge'
import { Button } from '@/components/ui/Button'
import { Field, inputClasses, textareaClasses } from '@/components/ui/FormField'
import { PasswordChecklist } from '@/components/ui/PasswordChecklist'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { PageHeading } from '@/components/ui/PageHeading'
import { DataExportCard } from '@/components/member/DataExportCard'
import { HapticsToggle } from '@/components/ui/HapticsToggle'
import { hapticsSupported } from '@/lib/haptics'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'
import { formatDate } from '@/lib/date'
import {
  changePasswordSchema,
  updateMyProfileSchema,
  type ChangePasswordFormValues,
  type UpdateMyProfileFormValues,
} from '@/schemas/memberSchema'
import { formatMemberNumber, genderLabel, type Member } from '@/types/member'

const SECTIONS = [
  { key: 'genel', label: 'Genel' },
  { key: 'bildirim', label: 'Bildirimler' },
  { key: 'guvenlik', label: 'Güvenlik' },
] as const

/**
 * The profile was one 2,000px scroll of seven cards. Three sections, one at a time: Genel (membership, questionnaire,
 * the details), Bildirimler (reminders, the app and phone notifications), Güvenlik (password, downloading one's data, deleting the account).
 * The choice is in the address (?bolum=), so a link or a reload lands on the same section.
 */
export function MemberProfilePage() {
  const { member } = useMemberProfileSync()
  const [editing, setEditing] = useState(false)
  const [params, setParams] = useSearchParams()
  const active = SECTIONS.find((section) => section.key === params.get('bolum'))?.key ?? 'genel'

  if (!member) {
    return null
  }

  return (
    <>
      <PageHeading
        title="Profilim"
        description="Yaş, boy, kilo, telefon ve spor geçmişini kendin güncelleyebilirsin."
      />

      <div role="tablist" aria-label="Profil bölümleri" className="mb-6 flex flex-wrap gap-2">
        {SECTIONS.map((section) => (
          <button
            key={section.key}
            type="button"
            role="tab"
            aria-selected={section.key === active}
            onClick={() => setParams(section.key === 'genel' ? {} : { bolum: section.key }, { replace: true })}
            className={`min-h-11 rounded-full border px-4 text-xs font-semibold transition-colors ${
              section.key === active
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-border text-text-secondary hover:border-border-strong'
            }`}
          >
            {section.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="space-y-6">
        {active === 'genel' ? (
          <>
            <MembershipCard />
            <QuestionnaireCard />
            {editing ? (
              <ProfileForm member={member} onDone={() => setEditing(false)} />
            ) : (
              <ProfileCard member={member} onEdit={() => setEditing(true)} />
            )}
          </>
        ) : null}
        {active === 'bildirim' ? (
          <>
            <RemindersCard member={member} />
            <AppAndNotificationsCard />
          </>
        ) : null}
        {active === 'guvenlik' ? (
          <>
            <PasswordCard member={member} />
            <DataExportCard />
            <AccountDeletionCard />
          </>
        ) : null}
      </div>
    </>
  )
}

/** The starting questionnaire: asked for until it is filled in, and always there to look at or redo. */
function QuestionnaireCard() {
  const { data: questionnaire } = useMyQuestionnaire()
  const filled = Boolean(questionnaire?.answers)

  return (
    <section className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${filled ? 'border-border bg-surface' : 'border-primary/30 bg-primary/5'}`}>
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Başlangıç Anketi</h2>
        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
          {filled
            ? 'Anketini doldurdun; durumun değişirse yeniden doldurabilirsin.'
            : 'Koçunun sana uygun ve güvenli bir program yazabilmesi için kısa bir sağlık ve hedef anketi.'}
        </p>
      </div>
      <Link
        to="/uye/anket"
        className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold uppercase tracking-wide text-canvas transition-colors hover:bg-primary-hover"
      >
        {filled ? 'Anketi Gör' : 'Anketi Doldur'}
      </Link>
    </section>
  )
}

function ProfileCard({ member, onEdit }: { member: Member; onEdit: () => void }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Üyelik</h2>
        <MemberStatusBadge status={member.status} />
      </div>

      <dl className="space-y-3">
        <ProfileRow label="Ad Soyad" value={member.fullName} />
        <ProfileRow label="Üye No" value={formatMemberNumber(member.memberNumber)} />
        <ProfileRow label="E-Posta" value={member.email} />
        <ProfileRow label="Cinsiyet" value={genderLabel(member.gender)} />
        <ProfileRow label="Yaş" value={member.age !== null ? String(member.age) : '—'} />
        <ProfileRow label="Telefon" value={member.phone || '—'} />
        <ProfileRow label="Boy" value={`${member.heightCm} cm`} />
        <ProfileRow label="Kilo" value={`${member.weightKg} kg`} />
        <ProfileRow label="Üyelik Başlangıcı" value={formatDate(member.createdAt)} />
      </dl>

      <div className="mt-5 border-t border-border pt-4">
        <dt className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
          Spor Geçmişi
        </dt>
        <dd className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">
          {member.sportsBackground}
        </dd>
      </div>

      <Button type="button" variant="secondary" className="mt-5 w-full sm:w-auto" onClick={onEdit}>
        Bilgilerimi Düzenle
      </Button>
    </section>
  )
}

/**
 * What a member owns: age, phone, height, weight and sports background. Name, gender and
 * e-mail are shown read-only — the e-mail identifies the account and receives its codes — and
 * the coach changes them when they need changing.
 */
function ProfileForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const updateProfile = useUpdateMyProfile()

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<UpdateMyProfileFormValues>({
    resolver: zodResolver(updateMyProfileSchema),
    defaultValues: {
      age: member.age ?? undefined,
      phone: member.phone,
      heightCm: member.heightCm,
      weightKg: member.weightKg,
      sportsBackground: member.sportsBackground,
    },
  })

  const onSubmit = (values: UpdateMyProfileFormValues) => {
    updateProfile.mutate(values, { onSuccess: onDone })
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <div className="mb-5 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">
          Bilgilerimi Düzenle
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
          Ad soyad, cinsiyet ve e-posta değiştirilemez; değişmesi gerekiyorsa koçuna bildir. Bugünkü
          kilonu zamanla izlemek için <span className="text-text-primary">Ölçümler</span> sayfasını kullan.
        </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ad Soyad">
            <input value={member.fullName} readOnly disabled className={inputClasses} />
          </Field>
          <Field label="Cinsiyet">
            <input value={genderLabel(member.gender)} readOnly disabled className={inputClasses} />
          </Field>
          <Field label="E-Posta">
            <input value={member.email} readOnly disabled className={inputClasses} />
          </Field>
          <Field label="Telefon" error={errors.phone?.message}>
            <input
              {...register('phone')}
              type="tel"
              autoComplete="tel"
              placeholder="+90 555 111 22 33"
              className={inputClasses}
            />
          </Field>

          <Field label="Yaş *" error={errors.age?.message}>
            <input
              {...register('age', { valueAsNumber: true })}
              type="number"
              inputMode="numeric"
              className={inputClasses}
            />
          </Field>
          <Field label="Boy (cm) *" error={errors.heightCm?.message}>
            <input
              {...register('heightCm', { valueAsNumber: true })}
              type="number"
              inputMode="numeric"
              className={inputClasses}
            />
          </Field>
          <Field label="Kilo (kg) *" error={errors.weightKg?.message}>
            <input
              {...register('weightKg', { valueAsNumber: true })}
              type="number"
              inputMode="decimal"
              step="0.1"
              className={inputClasses}
            />
          </Field>
        </div>

        <Field label="Spor Geçmişi *" error={errors.sportsBackground?.message}>
          <textarea {...register('sportsBackground')} className={textareaClasses} />
        </Field>

        {updateProfile.isError ? (
          <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
            Bilgilerin kaydedilemedi: {updateProfile.error.message}
          </p>
        ) : null}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button type="submit" disabled={!isDirty || updateProfile.isPending}>
            {updateProfile.isPending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onDone}
            disabled={updateProfile.isPending}
          >
            Vazgeç
          </Button>
        </div>
      </form>
    </section>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</dt>
      <dd className="break-all text-right text-sm text-text-primary">{value}</dd>
    </div>
  )
}

/** Opt-out for the reminder e-mails; on by default, one click to turn off. */
function RemindersCard({ member }: { member: Member }) {
  const setReminders = useSetReminders()

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Hatırlatma E-postaları</h2>
      <p className="mb-4 text-xs leading-relaxed text-text-secondary">
        Üyelik bitişi, haftalık değerlendirme ve ölçüm hatırlatmaları e-postana gelir. Giriş ve onay kodları
        bundan bağımsızdır, her zaman gönderilir.
      </p>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-text-primary">
        <input
          type="checkbox"
          checked={member.remindersEnabled}
          disabled={setReminders.isPending}
          onChange={(event) => setReminders.mutate(event.target.checked)}
        />
        Hatırlatma e-postaları almak istiyorum
      </label>
      {setReminders.isError ? <p className="mt-2 text-xs text-error">{setReminders.error.message}</p> : null}
    </section>
  )
}

/**
 * Sets a password for a member who signs in with e-mailed codes, or changes the existing one
 * (which asks for the current one first). Changing it signs the other devices out.
 */
function PasswordCard({ member }: { member: Member }) {
  const changePassword = useChangeMemberPassword()
  const [done, setDone] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', newPasswordRepeat: '' },
  })

  const onSubmit = ({ currentPassword, newPassword }: ChangePasswordFormValues) => {
    setDone(false)
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          reset()
          setDone(true)
        },
      },
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">
        {member.hasPassword ? 'Şifreyi Değiştir' : 'Şifre Belirle'}
      </h2>
      <p className="mb-4 text-xs leading-relaxed text-text-secondary">
        {member.hasPassword
          ? 'Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır.'
          : 'Henüz şifren yok; e-posta koduyla giriş yapıyorsun. Bir şifre belirlersen bundan sonra e-posta ve şifrenle girebilirsin.'}
      </p>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        {member.hasPassword ? (
          <Field label="Mevcut Şifre" error={errors.currentPassword?.message}>
            <PasswordInput {...register('currentPassword')} autoComplete="current-password" />
          </Field>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Yeni Şifre *" error={errors.newPassword?.message}>
            <PasswordInput {...register('newPassword')} autoComplete="new-password" />
          </Field>
          <Field label="Yeni Şifre Tekrar *" error={errors.newPasswordRepeat?.message}>
            <PasswordInput {...register('newPasswordRepeat')} autoComplete="new-password" />
          </Field>
        </div>
        <PasswordChecklist value={watch('newPassword')} />
        {changePassword.isError ? <p role="alert" className="text-xs text-error">{changePassword.error.message}</p> : null}
        {done ? <p className="text-xs text-success">Şifren kaydedildi.</p> : null}
        <Button type="submit" variant="secondary" disabled={changePassword.isPending}>
          {changePassword.isPending ? 'Kaydediliyor…' : member.hasPassword ? 'Şifreyi Değiştir' : 'Şifreyi Kaydet'}
        </Button>
      </form>
    </section>
  )
}

/** Adding the site to the home screen like an app, and phone notifications for the same reminders. */
function AppAndNotificationsCard() {
  const push = usePushNotifications()
  const install = useInstallPrompt()

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Uygulama ve Bildirimler</h2>

      <div className="mb-5">
        <p className="mb-2 text-xs leading-relaxed text-text-secondary">
          Siteyi telefonunun ana ekranına uygulama gibi ekleyebilirsin; internet olmasa da son programın açılır.
        </p>
        {install.installed ? (
          <p className="text-xs text-success">Uygulama olarak kullanıyorsun ✓</p>
        ) : install.canPrompt ? (
          <button type="button" onClick={install.install} className="rounded-lg bg-primary px-4 py-2 text-xs font-bold uppercase tracking-wide text-canvas hover:bg-primary-hover">
            Ana Ekrana Ekle
          </button>
        ) : install.showIosHint ? (
          <p className="text-xs text-text-primary">iPhone'da: Safari'de alttaki Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye bas.</p>
        ) : (
          <p className="text-xs text-text-muted">Tarayıcı menüsünden “Ana ekrana ekle” ya da “Uygulamayı yükle” seçeneğini kullanabilirsin.</p>
        )}
      </div>

      <div className="border-t border-border pt-4">
        <p className="mb-3 text-xs leading-relaxed text-text-secondary">
          Hatırlatmalar (üyelik bitişi, haftalık takip, ölçüm) bu telefona bildirim olarak da gelsin. Bildirimde sağlık
          bilgisi yazmaz, yalnızca ne yapman gerektiği yazar. İstediğin an kapatabilirsin.
        </p>
        {push.state === 'unsupported' ? (
          <p className="text-xs text-text-muted">Bu tarayıcı bildirimleri desteklemiyor. iPhone'da önce siteyi ana ekrana eklemelisin.</p>
        ) : push.state === 'off-on-server' ? (
          <p className="text-xs text-text-muted">Bildirimler şu an kullanılamıyor.</p>
        ) : push.state === 'denied' ? (
          <p className="text-xs text-warning">Bildirim izni engellenmiş. Tarayıcı ayarlarından bu site için izin verip sayfayı yenile.</p>
        ) : push.state === 'enabled' ? (
          <button type="button" disabled={push.busy} onClick={push.disable} className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline">
            Bu telefonda bildirimleri kapat
          </button>
        ) : (
          <button
            type="button"
            disabled={push.busy || push.loading}
            onClick={push.enable}
            className="rounded-lg border border-border-strong px-4 py-2 text-xs font-bold uppercase tracking-wide text-text-primary hover:border-primary/60 disabled:opacity-50"
          >
            Bu telefonda bildirimleri aç
          </button>
        )}
        {push.error ? <p className="mt-2 text-xs text-error">{push.error}</p> : null}
      </div>

      {hapticsSupported() ? (
        <div className="mt-4 border-t border-border pt-4">
          <HapticsToggle />
        </div>
      ) : null}
    </section>
  )
}

/**
 * Deleting an account stays with the coach, but the member starts it from here (the app stores require that it can be
 * started from inside the app). The request goes to the top of the coach's attention list and onto the student's page;
 * until the coach deletes the account, the member can take it back.
 */
function AccountDeletionCard() {
  const { member } = useMemberProfileSync()
  const request = useDeletionRequest()
  const [confirming, setConfirming] = useState(false)
  const requestedAt = member?.deletionRequestedAt ?? null

  return (
    <section className="rounded-2xl border border-error/30 bg-surface p-6">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Hesabı Sil</h2>
      {requestedAt ? (
        <>
          <p className="text-xs leading-relaxed text-text-secondary" role="status">
            {formatDate(requestedAt)} tarihinde silme talebinde bulundun; koçun hesabını ve verilerini
            silecek. Sorusu olursa{' '}
            <Link to="/uye/mesajlar" className="font-semibold text-primary hover:underline">
              Mesajlar
            </Link>
            'dan yazar.
          </p>
          <button
            type="button"
            disabled={request.isPending}
            onClick={() => request.mutate(false)}
            className="mt-3 min-h-11 text-xs font-semibold uppercase tracking-wide text-text-secondary hover:underline disabled:opacity-50"
          >
            Vazgeçtim, talebi geri al
          </button>
        </>
      ) : (
        <>
          <p className="mb-3 text-xs leading-relaxed text-text-secondary">
            Hesabını ve tüm verilerini (ölçümler, fotoğraflar, planlar, mesajlar) silmek istersen talebini koça
            gönderirsin. Koçun hesabı siler; bu geri alınamaz.
          </p>
          {confirming ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={request.isPending}
                onClick={() => request.mutate(true, { onSuccess: () => setConfirming(false) })}
                className="min-h-11 rounded-lg bg-error px-4 text-xs font-bold uppercase tracking-wide text-canvas disabled:opacity-50"
              >
                Evet, silme talebi gönder
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="min-h-11 text-xs font-semibold uppercase tracking-wide text-text-secondary hover:underline">
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="min-h-11 rounded-lg border border-error/50 px-4 text-xs font-bold uppercase tracking-wide text-error hover:bg-error/10"
            >
              Hesabımı sil
            </button>
          )}
        </>
      )}
      {request.isError ? <p className="mt-2 text-xs text-error">İşlem yapılamadı, tekrar dene.</p> : null}
    </section>
  )
}
