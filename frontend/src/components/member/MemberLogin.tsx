import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import {
  useRegisterMember,
  useRequestMemberCode,
  useResetMemberPassword,
  useVerifyMemberCode,
} from '@/api/memberAuthApi'
import { useAccountLogin, type AccountSession } from '@/api/accountAuthApi'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { AuthTabs } from '@/components/auth/AuthTabs'
import { Button } from '@/components/ui/Button'
import { Field, inputClasses, textareaClasses } from '@/components/ui/FormField'
import { PasswordChecklist } from '@/components/ui/PasswordChecklist'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { CheckIcon, ShieldIcon } from '@/components/ui/icons'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { ApiError } from '@/lib/api'
import {
  BiometricCancelled,
  BiometricLoginGone,
  biometricDeclined,
  biometricInfo,
  clearSignedOutByHand,
  signedOutByHand,
  forgetLogin,
  hasSavedLogin,
  readLogin,
  rememberBiometricDeclined,
  saveLogin,
} from '@/lib/biometricLogin'
import { isNativeApp } from '@/lib/native'
import {
  loginSchema,
  memberCodeSchema,
  memberEmailSchema,
  registerSchema,
  resetPasswordSchema,
  type LoginFormValues,
  type MemberCodeFormValues,
  type MemberEmailFormValues,
  type RegisterFormValues,
  type ResetPasswordFormValues,
} from '@/schemas/memberSchema'
import { GENDERS } from '@/types/member'

type Step =
  | { name: 'login' }
  | { name: 'register' }
  /** The account exists but the address is unconfirmed: enter the mailed code. */
  | { name: 'verify'; email: string }
  /** Forgotten password, or a member the coach created who has none yet. */
  | { name: 'forgot' }
  | { name: 'reset'; email: string }

/**
 * The site's front door: sign in with e-mail and password (members and the coach use the same
 * form), or open a member account. A forgotten
 * password — and the first sign-in of a member the coach created, who has none — goes through the
 * e-mailed code, which also confirms a new account's address.
 */
export function MemberLogin({ initialStep = 'login' }: { initialStep?: 'login' | 'register' }) {
  // The store apps are sign-in only: accounts are opened on the website (where the coaching is bought) or by the
  // coach, and the app is where an existing member uses them. So there is no "Üye Ol" tab in the app.
  const native = isNativeApp()
  const [step, setStep] = useState<Step>(initialStep === 'register' && !native ? { name: 'register' } : { name: 'login' })
  const tab = step.name === 'register' || step.name === 'verify' ? 'register' : 'login'

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        {(step.name === 'login' || step.name === 'register') && !native ? (
          <AuthTabs
            active={tab}
            onChange={(next) => setStep(next === 'register' ? { name: 'register' } : { name: 'login' })}
          />
        ) : null}

        {step.name === 'login' ? (
          <LoginForm
            onForgot={() => setStep({ name: 'forgot' })}
            onNeedsVerification={(email) => setStep({ name: 'verify', email })}
          />
        ) : null}
        {step.name === 'register' ? (
          <RegisterForm
            onNeedsVerification={(email) => setStep({ name: 'verify', email })}
            onBack={() => setStep({ name: 'login' })}
          />
        ) : null}
        {step.name === 'verify' ? (
          <VerifyEmailForm email={step.email} onBack={() => setStep({ name: 'login' })} />
        ) : null}
        {step.name === 'forgot' ? (
          <ForgotForm onCodeSent={(email) => setStep({ name: 'reset', email })} onBack={() => setStep({ name: 'login' })} />
        ) : null}
        {step.name === 'reset' ? (
          <ResetForm email={step.email} onBack={() => setStep({ name: 'forgot' })} />
        ) : null}

        <div className="mt-6 flex items-start gap-2 border-t border-border pt-5 text-xs leading-relaxed text-text-muted">
          <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            Şifren yalnızca özeti alınarak saklanır; koçun bile göremez. Kilo, boy ve ölçümler
            sağlık verisidir: yalnızca sen ve koçun erişir.
          </span>
        </div>
      </div>
    </div>
  )
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-text-primary">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">{text}</p>
    </>
  )
}

function LinkButton({ onClick, children, disabled }: { onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-10 items-center font-medium text-primary hover:underline disabled:opacity-50"
    >
      {children}
    </button>
  )
}

/* ---------- sign in ---------- */

function LoginForm({
  onForgot,
  onNeedsVerification,
}: {
  onForgot: () => void
  onNeedsVerification: (email: string) => void
}) {
  const { signIn: signInMember } = useMemberAuth()
  const { signIn: signInCoach } = useAdminAuth()
  const login = useAccountLogin()
  const requestCode = useRequestMemberCode()
  const biometric = useBiometricLogin()
  // A member who just signed in with their password, being asked whether Face ID should do it next time.
  const [offer, setOffer] = useState<{ account: Extract<AccountSession, { role: 'MEMBER' }>; values: LoginFormValues } | null>(null)
  const [offerError, setOfferError] = useState<string | null>(null)
  const [offerBusy, setOfferBusy] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  // Opening the app on the sign-in screen asks for the face or finger straight away, as banking apps do; not right
  // after the member signed out on purpose, when they may want to sign in as someone else.
  const { ready: biometricReady, autoStarted, run: runBiometric } = biometric
  useEffect(() => {
    if (!biometricReady || autoStarted.current || signedOutByHand()) return
    autoStarted.current = true
    void runBiometric((values) => signInWith(values, true))
    // signInWith is recreated each render; the first ready render is the one that counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometricReady, autoStarted, runBiometric])

  const finish = (account: AccountSession) => {
    clearSignedOutByHand()
    if (account.role === 'COACH') signInCoach(account.coach)
    else signInMember(account.member)
  }

  const signInWith = (values: LoginFormValues, viaBiometric: boolean) => {
    login.mutate(values, {
      // The server says whose sign-in this was; the page then sends each to their own area.
      onSuccess: (account) => {
        // In the app, a student who typed their password may keep it behind Face ID for next time (asked once).
        if (!viaBiometric && account.role === 'MEMBER' && biometric.canOffer) {
          setOffer({ account, values })
          return
        }
        finish(account)
      },
      onError: (error) => {
        // Right password, address never confirmed: send a fresh code and ask for it.
        if (error instanceof ApiError && error.status === 403) {
          requestCode.mutate({ email: values.email })
          onNeedsVerification(values.email)
        }
        // The saved password no longer works (changed on the site): forget it, so the button stops failing.
        if (viaBiometric && error instanceof ApiError && error.status === 401) void biometric.forget()
      },
    })
  }

  const acceptOffer = async () => {
    if (!offer) return
    setOfferBusy(true)
    setOfferError(null)
    try {
      await saveLogin(offer.values.email, offer.values.password)
      finish(offer.account)
    } catch (error) {
      if (error instanceof BiometricCancelled) {
        setOfferBusy(false)
        return
      }
      setOfferError(error instanceof Error ? error.message : 'Açılamadı.')
      setOfferBusy(false)
    }
  }

  const declineOffer = () => {
    if (!offer) return
    rememberBiometricDeclined()
    finish(offer.account)
  }

  return (
    <>
      <Heading title="Giriş Yap" text="E-posta adresin ve şifrenle giriş yap." />

      {biometric.ready ? (
        <div className="mt-6">
          <Button
            type="button"
            className="w-full"
            disabled={login.isPending || biometric.busy}
            onClick={() => void biometric.run((values) => signInWith(values, true))}
          >
            {biometric.busy ? 'Bekleniyor…' : `${capitalize(biometric.label)} ile giriş`}
          </Button>
          {biometric.error ? (
            <p role="alert" className="mt-2 text-xs text-error">
              {biometric.error}
            </p>
          ) : null}
          <p className="mt-4 text-center text-xs uppercase tracking-wider text-text-muted">ya da şifrenle</p>
        </div>
      ) : null}

      <form className="mt-6 space-y-4" onSubmit={handleSubmit((values) => signInWith(values, false))}>
        <Field label="E-Posta Adresi" error={errors.email?.message}>
          <input {...register('email')} type="email" autoComplete="email" className={inputClasses} />
        </Field>
        <Field label="Şifre" error={errors.password?.message}>
          <PasswordInput {...register('password')} autoComplete="current-password" />
        </Field>

        {login.isError && !(login.error instanceof ApiError && login.error.status === 403) ? (
          <p role="alert" className="text-xs text-error">
            {login.error.message}
          </p>
        ) : null}

        <Button type="submit" variant={biometric.ready ? 'secondary' : undefined} className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Giriş yapılıyor…' : 'Giriş Yap'}
        </Button>

        <div className="space-y-1.5 text-xs leading-relaxed text-text-muted">
          <p>
            <LinkButton onClick={onForgot}>Şifremi unuttum</LinkButton>
          </p>
          <p>
            Koçun senin için hesap açtıysa ve henüz şifren yoksa aynı bağlantıdan e-postana gelen kodla
            şifre belirle.
          </p>
        </div>
      </form>

      {offer ? (
        <ConfirmDialog
          title={`${capitalize(biometric.label)} ile giriş`}
          description={`Bir dahaki sefere şifre yazmadan ${biometric.label} ile gir. Şifren yalnızca bu telefonun güvenli kasasında, ${biometric.label} kilidiyle saklanır. İstediğin an Profil → Bildirimler'den kapatabilirsin.`}
          confirmLabel="Evet, aç"
          cancelLabel="Şimdi değil"
          isPending={offerBusy}
          error={offerError}
          onConfirm={() => void acceptOffer()}
          onCancel={declineOffer}
        />
      ) : null}
    </>
  )
}

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('tr-TR') + text.slice(1)

/**
 * Face ID / fingerprint sign-in on the login screen, in the app: shown when this phone has a saved login, and started
 * by itself once when the screen opens (not right after the member signed out on purpose).
 */
function useBiometricLogin() {
  const native = isNativeApp()
  const [info, setInfo] = useState<{ available: boolean; label: string; saved: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autoStarted = useRef(false)

  useEffect(() => {
    if (!native) return
    let cancelled = false
    void Promise.all([biometricInfo(), hasSavedLogin()]).then(([found, saved]) => {
      if (!cancelled) setInfo({ ...found, saved })
    })
    return () => {
      cancelled = true
    }
  }, [native])

  const run = useCallback(
    async (signIn: (values: LoginFormValues) => void) => {
      if (!info) return
      setBusy(true)
      setError(null)
      try {
        signIn(await readLogin(info.label))
      } catch (cause) {
        if (cause instanceof BiometricLoginGone) setInfo({ ...info, saved: false })
        if (!(cause instanceof BiometricCancelled)) setError(cause instanceof Error ? cause.message : 'Giriş yapılamadı.')
      } finally {
        setBusy(false)
      }
    },
    [info],
  )

  const forget = useCallback(async () => {
    await forgetLogin()
    setInfo((current) => (current ? { ...current, saved: false } : current))
    setError('Şifren değişmiş olabilir; şifrenle gir, sonra yeniden açabilirsin.')
  }, [])

  return {
    ready: Boolean(info?.available && info.saved),
    canOffer: Boolean(info?.available && !info.saved && !biometricDeclined()),
    label: info?.label ?? '',
    busy,
    error,
    run,
    forget,
    autoStarted,
  }
}

/* ---------- sign up ---------- */

function RegisterForm({
  onNeedsVerification,
  onBack,
}: {
  onNeedsVerification: (email: string) => void
  onBack: () => void
}) {
  const { signIn } = useMemberAuth()
  const registerMember = useRegisterMember()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      sportsBackground: '',
      password: '',
      passwordRepeat: '',
      healthDataConsent: false,
    } as Partial<RegisterFormValues> as RegisterFormValues,
  })
  const healthDataConsent = watch('healthDataConsent')

  const onSubmit = ({ passwordRepeat: _repeat, heightCm, weightKg, ...values }: RegisterFormValues) => {
    // Height and weight are health data: they leave the page only with the consent ticked.
    const consented = values.healthDataConsent
    const body = {
      ...values,
      heightCm: consented ? (heightCm ?? null) : null,
      weightKg: consented ? (weightKg ?? null) : null,
    }
    registerMember.mutate(body, {
      onSuccess: (response) => {
        if (response.verificationRequired || !response.session) {
          onNeedsVerification(values.email)
        } else {
          signIn(response.session)
        }
      },
    })
  }

  return (
    <>
      <Heading
        title="Hesap Oluştur"
        text="Bilgilerini gir; koçun planını bu bilgilere göre hazırlar."
      />
      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ad *" error={errors.firstName?.message}>
            <input {...register('firstName')} autoComplete="given-name" className={inputClasses} />
          </Field>
          <Field label="Soyad *" error={errors.lastName?.message}>
            <input {...register('lastName')} autoComplete="family-name" className={inputClasses} />
          </Field>
        </div>

        <Field label="E-Posta *" error={errors.email?.message}>
          <input {...register('email')} type="email" autoComplete="email" className={inputClasses} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Yaş *" error={errors.age?.message}>
            <input
              {...register('age', { valueAsNumber: true })}
              type="number"
              inputMode="numeric"
              className={inputClasses}
            />
          </Field>
          <Field label="Cinsiyet *" error={errors.gender?.message}>
            <select {...register('gender')} defaultValue="" className={inputClasses}>
              <option value="" disabled>
                Seç…
              </option>
              {GENDERS.map((gender) => (
                <option key={gender.value} value={gender.value}>
                  {gender.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Spor Geçmişi *" error={errors.sportsBackground?.message}>
          <textarea
            {...register('sportsBackground')}
            rows={3}
            placeholder="Ne kadar süredir, hangi sporları yapıyorsun? Yoksa “Yok” yaz."
            className={textareaClasses}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Şifre *" error={errors.password?.message}>
            <PasswordInput {...register('password')} autoComplete="new-password" />
          </Field>
          <Field label="Şifre Tekrar *" error={errors.passwordRepeat?.message}>
            <PasswordInput {...register('passwordRepeat')} autoComplete="new-password" />
          </Field>
        </div>
        <PasswordChecklist value={watch('password')} />

        {/*
          KVKK, and the Board's principle decision 2026/347: the privacy notice is information and gets no tick box;
          the health-data consent is a box of its own, with its own text, and the account opens without it.
        */}
        <div className="rounded-lg border border-border bg-surface-elevated p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-text-secondary">
            <input {...register('healthDataConsent')} type="checkbox" className="mt-0.5" />
            <span>
              <strong className="text-text-primary">Sağlık verisi açık rızası (isteğe bağlı).</strong> Boy, kilo ve
              ölçülerimin, bana özel program hazırlanması ve ilerlememin takibi için işlenmesine{' '}
              <a href="/yasal/acik-riza" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                Açık Rıza Metni
              </a>{' '}
              kapsamında açık rıza veriyorum.
            </span>
          </label>
          <p className="mt-2 text-xs leading-relaxed text-text-muted">
            Vermezsen hesabın yine açılır; yalnızca ölçüm, fotoğraf ve durum bildirimi bölümleri kapalı kalır. Rızanı
            istediğin zaman Profil'den geri alabilirsin.
          </p>
          {healthDataConsent ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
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
          ) : null}
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-text-secondary">
            <input {...register('acceptedTerms')} type="checkbox" className="mt-0.5" />
            <span>
              <a href="/yasal/kullanim-kosullari" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                Kullanım Koşulları
              </a>
              'nı okudum ve onaylıyorum.
            </span>
          </label>
          {errors.acceptedTerms ? <p className="mt-1 text-xs text-error">{errors.acceptedTerms.message}</p> : null}
          <p className="mt-2 text-xs leading-relaxed text-text-muted">
            Kişisel verilerinin nasıl işlendiğini{' '}
            <a href="/yasal/kvkk" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
              Aydınlatma Metni
            </a>
            'nde okuyabilirsin. Hangi bağlantıdan geldiğin ve yaklaşık şehrin kaydedilir; IP adresin saklanmaz.
          </p>
        </div>

        {registerMember.isError ? (
          <p role="alert" className="text-xs text-error">
            {registerMember.error.message}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={registerMember.isPending}>
          {registerMember.isPending ? 'Hesap oluşturuluyor…' : 'Hesap Oluştur'}
        </Button>
        <p className="text-center text-xs text-text-muted">
          Zaten hesabın var mı? <LinkButton onClick={onBack}>Giriş yap</LinkButton>
        </p>
      </form>
    </>
  )
}

/* ---------- confirm the address ---------- */

function CodeSentNote({ email }: { email: string }) {
  return (
    <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-surface-elevated p-3.5 text-xs leading-relaxed text-text-secondary">
      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
      <span>
        <strong className="text-text-primary">{email}</strong> adresine 6 haneli bir kod gönderdik. Kod 15 dakika
        geçerlidir; gelmediyse spam klasörüne de bak.
      </span>
    </div>
  )
}

function VerifyEmailForm({ email, onBack }: { email: string; onBack: () => void }) {
  const { signIn } = useMemberAuth()
  const verifyCode = useVerifyMemberCode()
  const requestCode = useRequestMemberCode()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MemberCodeFormValues>({ resolver: zodResolver(memberCodeSchema), defaultValues: { code: '' } })

  return (
    <>
      <Heading title="E-postanı Doğrula" text="Hesabın oluşturuldu. Giriş yapmak için adresini doğrula." />
      <CodeSentNote email={email} />
      <form
        className="mt-5 space-y-4"
        onSubmit={handleSubmit(({ code }) => verifyCode.mutate({ email, code }, { onSuccess: (session) => signIn(session) }))}
      >
        <Field label="Onay Kodu" error={errors.code?.message}>
          <input
            {...register('code')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className={`${inputClasses} tracking-[0.4em]`}
          />
        </Field>
        {verifyCode.isError ? <p role="alert" className="text-xs text-error">{verifyCode.error.message}</p> : null}
        {requestCode.isError ? <p className="text-xs text-error">{requestCode.error.message}</p> : null}
        {requestCode.isSuccess ? <p className="text-xs text-success">Yeni kod gönderildi.</p> : null}
        <Button type="submit" className="w-full" disabled={verifyCode.isPending}>
          {verifyCode.isPending ? 'Doğrulanıyor…' : 'Doğrula ve Giriş Yap'}
        </Button>
        <div className="flex items-center justify-between text-xs">
          <LinkButton onClick={() => requestCode.mutate({ email })} disabled={requestCode.isPending}>
            {requestCode.isPending ? 'Gönderiliyor…' : 'Kodu tekrar gönder'}
          </LinkButton>
          <button type="button" onClick={onBack} className="font-medium text-text-muted hover:text-text-primary">
            Giriş ekranına dön
          </button>
        </div>
      </form>
    </>
  )
}

/* ---------- forgotten password ---------- */

function ForgotForm({ onCodeSent, onBack }: { onCodeSent: (email: string) => void; onBack: () => void }) {
  const requestCode = useRequestMemberCode()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MemberEmailFormValues>({ resolver: zodResolver(memberEmailSchema), defaultValues: { email: '' } })

  return (
    <>
      <Heading
        title="Şifre Belirle"
        text="E-posta adresini gir, sana tek kullanımlık bir kod gönderelim; kodla yeni şifreni seçersin."
      />
      <form
        className="mt-6 space-y-4"
        onSubmit={handleSubmit(({ email }) => requestCode.mutate({ email }, { onSuccess: () => onCodeSent(email) }))}
      >
        <Field label="E-Posta Adresi" error={errors.email?.message}>
          <input {...register('email')} type="email" autoComplete="email" className={inputClasses} />
        </Field>
        {requestCode.isError ? <p role="alert" className="text-xs text-error">{requestCode.error.message}</p> : null}
        <Button type="submit" className="w-full" disabled={requestCode.isPending}>
          {requestCode.isPending ? 'Gönderiliyor…' : 'Kod Gönder'}
        </Button>
        <p className="text-center text-xs">
          <button type="button" onClick={onBack} className="font-medium text-text-muted hover:text-text-primary">
            Giriş ekranına dön
          </button>
        </p>
      </form>
    </>
  )
}

function ResetForm({ email, onBack }: { email: string; onBack: () => void }) {
  const { signIn } = useMemberAuth()
  const reset = useResetMemberPassword()
  const requestCode = useRequestMemberCode()
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', newPassword: '', newPasswordRepeat: '' },
  })

  return (
    <>
      <Heading title="Yeni Şifre" text="Kodu ve yeni şifreni gir; giriş yapılır." />
      <CodeSentNote email={email} />
      <form
        className="mt-5 space-y-4"
        onSubmit={handleSubmit(({ code, newPassword }) =>
          reset.mutate({ email, code, newPassword }, { onSuccess: (session) => signIn(session) }),
        )}
      >
        <Field label="Onay Kodu" error={errors.code?.message}>
          <input
            {...register('code')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className={`${inputClasses} tracking-[0.4em]`}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Yeni Şifre *" error={errors.newPassword?.message}>
            <PasswordInput {...register('newPassword')} autoComplete="new-password" />
          </Field>
          <Field label="Tekrar *" error={errors.newPasswordRepeat?.message}>
            <PasswordInput {...register('newPasswordRepeat')} autoComplete="new-password" />
          </Field>
        </div>
        <PasswordChecklist value={watch('newPassword')} />
        {reset.isError ? <p role="alert" className="text-xs text-error">{reset.error.message}</p> : null}
        {requestCode.isSuccess ? <p className="text-xs text-success">Yeni kod gönderildi.</p> : null}
        <Button type="submit" className="w-full" disabled={reset.isPending}>
          {reset.isPending ? 'Kaydediliyor…' : 'Şifreyi Kaydet ve Giriş Yap'}
        </Button>
        <div className="flex items-center justify-between text-xs">
          <LinkButton onClick={() => requestCode.mutate({ email })} disabled={requestCode.isPending}>
            {requestCode.isPending ? 'Gönderiliyor…' : 'Kodu tekrar gönder'}
          </LinkButton>
          <button type="button" onClick={onBack} className="font-medium text-text-muted hover:text-text-primary">
            E-postayı değiştir
          </button>
        </div>
      </form>
    </>
  )
}
