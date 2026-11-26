import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import {
  useRegisterMember,
  useRequestMemberCode,
  useResetMemberPassword,
  useVerifyMemberCode,
} from '@/api/memberAuthApi'
import { useAccountLogin } from '@/api/accountAuthApi'
import { AuthTabs } from '@/components/auth/AuthTabs'
import { Button } from '@/components/ui/Button'
import { Field, inputClasses, textareaClasses } from '@/components/ui/FormField'
import { PasswordChecklist } from '@/components/ui/PasswordChecklist'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { CheckIcon, ShieldIcon } from '@/components/ui/icons'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { ApiError } from '@/lib/api'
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
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = (values: LoginFormValues) => {
    login.mutate(values, {
      // The server says whose sign-in this was; the page then sends each to their own area.
      onSuccess: (account) => (account.role === 'COACH' ? signInCoach(account.coach) : signInMember(account.member)),
      onError: (error) => {
        // Right password, address never confirmed: send a fresh code and ask for it.
        if (error instanceof ApiError && error.status === 403) {
          requestCode.mutate({ email: values.email })
          onNeedsVerification(values.email)
        }
      },
    })
  }

  return (
    <>
      <Heading title="Giriş Yap" text="E-posta adresin ve şifrenle giriş yap." />
      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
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

        <Button type="submit" className="w-full" disabled={login.isPending}>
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
    </>
  )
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
    defaultValues: { sportsBackground: '', password: '', passwordRepeat: '' } as Partial<RegisterFormValues> as RegisterFormValues,
  })

  const onSubmit = ({ passwordRepeat: _repeat, ...values }: RegisterFormValues) => {
    registerMember.mutate(values, {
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

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-text-secondary">
            <input {...register('acceptedTerms')} type="checkbox" className="mt-0.5" />
            <span>
              Kişisel verilerimin (kilo ve boy gibi sağlık verileri dahil) koçluk hizmetinin sunulması için
              işlenmesini kabul ediyorum.
            </span>
          </label>
          {errors.acceptedTerms ? <p className="mt-1 text-xs text-error">{errors.acceptedTerms.message}</p> : null}
          <p className="mt-2 text-xs leading-relaxed text-text-muted">
            Hangi bağlantıdan geldiğin ve yaklaşık şehrin kaydedilir; IP adresin saklanmaz.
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
