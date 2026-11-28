import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useAccountLogin } from '@/api/accountAuthApi'
import { useMyUnreadNotifications } from '@/api/memberNotificationApi'
import { Button } from '@/components/ui/Button'
import { inputClasses } from '@/components/ui/FormField'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { SettingSwitch } from '@/components/ui/SettingSwitch'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { apiFetch } from '@/lib/api'
import { setAppBadge } from '@/lib/appBadge'
import { applyShortcuts } from '@/lib/appShortcuts'
import {
  biometricInfo,
  BiometricCancelled,
  clearBiometricDeclined,
  forgetLogin,
  hasSavedLogin,
  saveLogin,
} from '@/lib/biometricLogin'
import {
  badgeEnabled,
  reminderSettings,
  setBadgeEnabled,
  setReminderSettings,
  setShortcutsEnabled,
  setStepsSetting,
  shortcutsEnabled,
  stepsSetting,
  type ReminderSettings,
} from '@/lib/deviceSettings'
import { applyReminders } from '@/lib/localReminders'
import { memberHeaders } from '@/lib/memberSession'
import { nativePlatform, storedNativeToken } from '@/lib/nativePush'
import { requestStepsAccess, stepsAvailable, syncSteps } from '@/lib/stepsSync'

const WEEK = [
  { day: 1, label: 'Pzt' },
  { day: 2, label: 'Sal' },
  { day: 3, label: 'Çar' },
  { day: 4, label: 'Per' },
  { day: 5, label: 'Cum' },
  { day: 6, label: 'Cmt' },
  { day: 7, label: 'Paz' },
] as const

/**
 * What the app can do on this phone, each one the member's choice: Face ID sign-in, the number on the icon, the
 * quick actions on the icon, steps from the health app, and reminders at their own times. Shown only in the app.
 */
export function AppSettingsCard() {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Bu Telefonda</h2>
      <p className="mb-5 text-xs leading-relaxed text-text-secondary">
        Hepsi isteğe bağlı ve yalnızca bu telefon için geçerli; istediğin an aç ya da kapat.
      </p>
      <div className="divide-y divide-border [&>*]:py-4 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
        <BiometricSetting />
        <BadgeSetting />
        <ShortcutsSetting />
        <StepsSetting />
        <RemindersSetting />
      </div>
    </section>
  )
}

function BiometricSetting() {
  const { session } = useMemberAuth()
  const login = useAccountLogin()
  const [info, setInfo] = useState<{ available: boolean; label: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [asking, setAsking] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void Promise.all([biometricInfo(), hasSavedLogin()]).then(([found, isSaved]) => {
      setInfo(found)
      setSaved(isSaved)
    })
  }, [])

  if (!info?.available || !session) return null
  const label = info.label.charAt(0).toLocaleUpperCase('tr-TR') + info.label.slice(1)

  const turnOn = async () => {
    setError(null)
    setBusy(true)
    try {
      // The password is checked by the server first, so a mistyped one is never what Face ID hands back later.
      await login.mutateAsync({ email: session.member.email, password })
      await saveLogin(session.member.email, password)
      clearBiometricDeclined()
      setSaved(true)
      setAsking(false)
      setPassword('')
    } catch (cause) {
      if (!(cause instanceof BiometricCancelled)) setError(cause instanceof Error ? cause.message : 'Açılamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingSwitch
      label={`${label} ile giriş`}
      description={`Şifre yazmadan ${info.label} ile gir. Şifren yalnızca bu telefonun güvenli kasasında saklanır.`}
      checked={saved || asking}
      disabled={busy}
      onChange={(next) => {
        setError(null)
        if (next) {
          setAsking(true)
          return
        }
        setAsking(false)
        void forgetLogin().then(() => setSaved(false))
      }}
    >
      {asking && !saved ? (
        <form
          className="mt-3 space-y-2"
          onSubmit={(event) => {
            event.preventDefault()
            void turnOn()
          }}
        >
          <label className="block text-xs text-text-secondary" htmlFor="biometric-password">
            Açmak için şifreni bir kez gir:
          </label>
          <PasswordInput
            id="biometric-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
          {error ? <p className="text-xs text-error">{error}</p> : null}
          <Button type="submit" size="sm" disabled={busy || password.length === 0}>
            {busy ? 'Açılıyor…' : 'Aç'}
          </Button>
        </form>
      ) : null}
    </SettingSwitch>
  )
}

function BadgeSetting() {
  const { session } = useMemberAuth()
  const { data: unread } = useMyUnreadNotifications()
  const [on, setOn] = useState(badgeEnabled)

  const change = (next: boolean) => {
    setOn(next)
    setBadgeEnabled(next)
    void setAppBadge(unread?.unread ?? 0)
    // The server puts the number on notifications that arrive while the app is closed: tell it this phone's choice.
    const token = storedNativeToken()
    if (token && session) {
      void apiFetch<void>('/api/member/push/devices', {
        method: 'POST',
        headers: memberHeaders(session.token),
        body: JSON.stringify({ token, platform: nativePlatform(), badge: next }),
      }).catch(() => undefined)
    }
  }

  return (
    <SettingSwitch
      label="İkonda okunmamış sayısı"
      description="Koçundan okumadığın bildirim varsa uygulama ikonunda sayısı görünür."
      checked={on}
      onChange={change}
    />
  )
}

function ShortcutsSetting() {
  const [on, setOn] = useState(shortcutsEnabled)
  return (
    <SettingSwitch
      label="İkonda hızlı eylemler"
      description="İkona basılı tutunca: Bugünkü antrenman, Öğün fotoğrafı ekle, Koçuna yaz."
      checked={on}
      onChange={(next) => {
        setOn(next)
        setShortcutsEnabled(next)
        void applyShortcuts()
      }}
    />
  )
}

function StepsSetting() {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()
  const [on, setOn] = useState(() => stepsSetting().enabled)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null)
  const [available, setAvailable] = useState<boolean | null>(null)

  useEffect(() => {
    void stepsAvailable().then((result) => setAvailable(result.available))
  }, [])

  if (available === false && !on) {
    return (
      <SettingSwitch
        label="Adımlarımı telefondan al"
        description="Bu telefonda Apple Sağlık ya da Health Connect bulunamadı. Android'de Play Store'dan Health Connect'i yükleyince açabilirsin."
        checked={false}
        disabled
        onChange={() => undefined}
      />
    )
  }

  const change = async (next: boolean) => {
    setNote(null)
    if (!next) {
      setOn(false)
      setStepsSetting({ enabled: false, lastSyncAt: null })
      return
    }
    if (!session) return
    setBusy(true)
    try {
      const granted = await requestStepsAccess()
      if (!granted) {
        setNote({ text: 'Adımlarını okuma izni verilmedi. İstersen telefonun sağlık ayarlarından açabilirsin.', tone: 'error' })
        return
      }
      setStepsSetting({ enabled: true, lastSyncAt: null })
      setOn(true)
      const changed = await syncSteps(session.token, true)
      void queryClient.invalidateQueries({ queryKey: ['member-activity'] })
      setNote({
        text: changed ? `Son 7 günün adımları aktarıldı (${changed} gün).` : 'Açıldı. Uygulamayı her açtığında son 7 günün adımları aktarılır.',
        tone: 'ok',
      })
    } catch (cause) {
      setStepsSetting({ enabled: false, lastSyncAt: null })
      setOn(false)
      setNote({ text: cause instanceof Error ? cause.message : 'Adımlar alınamadı.', tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingSwitch
      label="Adımlarımı telefondan al"
      description={`Günlük adım sayın ${nativePlatform() === 'ANDROID' ? 'Health Connect' : 'Apple Sağlık'}'tan okunup Kardiyo & Adım kaydına yazılır. Yalnızca adım okunur; başka hiçbir sağlık verisine bakılmaz.`}
      checked={on}
      disabled={busy}
      onChange={(next) => void change(next)}
    >
      {note ? <p className={`mt-2 text-xs ${note.tone === 'ok' ? 'text-success' : 'text-error'}`}>{note.text}</p> : null}
    </SettingSwitch>
  )
}

function RemindersSetting() {
  const [settings, setSettings] = useState<ReminderSettings>(reminderSettings)
  const [error, setError] = useState<string | null>(null)

  const update = (next: ReminderSettings) => {
    setSettings(next)
    setReminderSettings(next)
    setError(null)
    applyReminders(next).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Hatırlatmalar kurulamadı.')
    })
  }

  const time = (value: string, onChange: (value: string) => void, label: string) => (
    <input
      type="time"
      value={value}
      aria-label={label}
      onChange={(event) => event.target.value && onChange(event.target.value)}
      className={`${inputClasses} mt-3 max-w-40`}
    />
  )

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Hatırlatmalar (telefon kendisi hatırlatır)</p>

      <SettingSwitch
        label="Antrenman"
        description="Seçtiğin günlerde, seçtiğin saatte."
        checked={settings.workout.enabled}
        onChange={(enabled) => update({ ...settings, workout: { ...settings.workout, enabled } })}
      >
        {settings.workout.enabled ? (
          <>
            <div role="group" aria-label="Antrenman günleri" className="mt-3 grid grid-cols-7 gap-1">
              {WEEK.map(({ day, label }) => {
                const active = settings.workout.days.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      const days = active ? settings.workout.days.filter((value) => value !== day) : [...settings.workout.days, day].sort()
                      update({ ...settings, workout: { ...settings.workout, days } })
                    }}
                    className={`h-10 min-w-0 rounded-full border text-xs font-semibold transition-colors ${
                      active ? 'border-primary bg-primary/15 text-primary' : 'border-border text-text-secondary'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            {time(settings.workout.time, (value) => update({ ...settings, workout: { ...settings.workout, time: value } }), 'Antrenman saati')}
          </>
        ) : null}
      </SettingSwitch>

      <SettingSwitch
        label="Öğün ve beslenme kaydı"
        description="Her gün: öğün fotoğraflarını ve günün kaydını eklemeyi hatırlat."
        checked={settings.meal.enabled}
        onChange={(enabled) => update({ ...settings, meal: { ...settings.meal, enabled } })}
      >
        {settings.meal.enabled ? time(settings.meal.time, (value) => update({ ...settings, meal: { ...settings.meal, time: value } }), 'Beslenme hatırlatma saati') : null}
      </SettingSwitch>

      <SettingSwitch
        label="Su içmek"
        description="Her gün, seçtiğin saatte."
        checked={settings.water.enabled}
        onChange={(enabled) => update({ ...settings, water: { ...settings.water, enabled } })}
      >
        {settings.water.enabled ? time(settings.water.time, (value) => update({ ...settings, water: { ...settings.water, time: value } }), 'Su hatırlatma saati') : null}
      </SettingSwitch>

      {error ? <p className="text-xs text-error">{error}</p> : null}
    </div>
  )
}
