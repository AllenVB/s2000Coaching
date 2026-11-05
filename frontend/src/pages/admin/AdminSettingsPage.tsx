import { CouponsSection } from '@/components/admin/CouponsSection'
import { SiteSettingsEditor } from '@/components/admin/SiteSettingsEditor'
import { PasswordChecklist } from '@/components/ui/PasswordChecklist'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { isStrongPassword } from '@/lib/password'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useChangeCoachPassword, useSendTestMail } from '@/api/coachAuthApi'
import { PageHeading } from '@/components/ui/PageHeading'
import { Field, inputClasses } from '@/components/ui/FormField'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { useAdminSignOut } from '@/hooks/useAdminSession'
import { Button } from '@/components/ui/Button'

const MIN_PASSWORD_LENGTH = 10

const SECTIONS = [
  { key: 'hesap', label: 'Hesap' },
  { key: 'eposta', label: 'E-posta' },
  { key: 'indirim', label: 'İndirim kodları' },
  { key: 'site', label: 'Site' },
] as const

/**
 * Five long cards in one scroll hid the one the coach came for. One section at a time, chosen by a row of tabs;
 * the choice lives in the address (?bolum=) so a reload or a shared link lands on the same section.
 */
export function AdminSettingsPage() {
  const signOut = useAdminSignOut()
  const [params, setParams] = useSearchParams()
  const active = SECTIONS.find((section) => section.key === params.get('bolum'))?.key ?? 'hesap'

  return (
    <>
      <PageHeading title="Ayarlar" description="Hesabın, e-posta, indirim kodları ve site metinleri." />

      <div role="tablist" aria-label="Ayar bölümleri" className="mb-6 flex flex-wrap gap-2">
        {SECTIONS.map((section) => (
          <button
            key={section.key}
            type="button"
            role="tab"
            aria-selected={section.key === active}
            onClick={() => setParams(section.key === 'hesap' ? {} : { bolum: section.key }, { replace: true })}
            className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors ${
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
        {active === 'hesap' ? (
          <>
            <section className="rounded-2xl border border-border bg-surface p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Yönetim Erişimi</h2>
              <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                Giriş koç hesabıyla yapılır; şifreler bcrypt ile özetlenerek saklanır. İlk hesap sunucuda{' '}
                <code className="text-text-primary">ADMIN_EMAIL</code> ve{' '}
                <code className="text-text-primary">ADMIN_PASSWORD</code> ile oluşturulur; mevcut bir hesap asla
                üzerine yazılmaz. Oturum bu sekmede saklanır ve çıkışta sunucu tarafında da iptal edilir.
              </p>
              <Button type="button" variant="secondary" className="mt-4" onClick={signOut}>
                Oturumu Kapat
              </Button>
            </section>
            <PasswordSection />
          </>
        ) : null}
        {active === 'eposta' ? <MailSection /> : null}
        {active === 'indirim' ? <CouponsSection /> : null}
        {active === 'site' ? <SiteSettingsEditor /> : null}
      </div>
    </>
  )
}

function MailSection() {
  const sendTest = useSendTestMail()
  const result = sendTest.data

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">E-Posta Gönderimi</h2>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        Onay ve giriş kodları SMTP üzerinden gönderilir. Sunucuda{' '}
        <code className="text-text-primary">MAIL_HOST</code> tanımlı değilse kodlar yalnızca uygulama
        loguna yazılır ve üyelere e-posta ulaşmaz. Aynı adrese kod isteme sıklığı sınırlıdır: iki kod
        arasında en az bir dakika, saatte en fazla beş kod.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        İlk üyeyi davet etmeden önce ayarların çalıştığını buradan gör: kendi adresine bir test e-postası
        gider.
      </p>

      <Button
        type="button"
        variant="secondary"
        className="mt-4"
        onClick={() => sendTest.mutate()}
        disabled={sendTest.isPending}
      >
        {sendTest.isPending ? 'Gönderiliyor…' : 'Test E-postası Gönder'}
      </Button>

      <div className="mt-3" aria-live="polite">
        {sendTest.isError ? <p className="text-xs text-error">{sendTest.error.message}</p> : null}
        {result?.delivery === 'SENT' ? (
          <p className="text-xs leading-relaxed text-success">
            E-posta sunucuya iletildi: <strong>{result.to}</strong>. Gelen kutuna (ve spam klasörüne) bak;
            ulaştıysa ayarlar çalışıyor.
          </p>
        ) : null}
        {result?.delivery === 'NOT_CONFIGURED' ? (
          <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs leading-relaxed text-warning">
            Sunucuda e-posta tanımlı değil (<code>MAIL_HOST</code> boş); hiçbir e-posta gönderilmiyor.
          </p>
        ) : null}
        {result?.delivery === 'FAILED' ? (
          <p role="alert" className="rounded-lg border border-error/40 bg-error/10 p-3 text-xs leading-relaxed text-error">
            <strong>Gönderilemedi.</strong>
            {result.detail ? (
              <>
                {' '}
                Sunucunun yanıtı: <em>{result.detail}</em>
              </>
            ) : null}{' '}
            Kullanıcı adı/parola, sunucu adı, port (<code>MAIL_PORT</code>) ve gerekiyorsa{' '}
            <code>MAIL_STARTTLS</code> / <code>MAIL_SSL</code> ayarlarını kontrol et.
          </p>
        ) : null}
      </div>
    </section>
  )
}

function PasswordSection() {
  const { token } = useAdminAuth()
  const signOut = useAdminSignOut()
  const changePassword = useChangeCoachPassword()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!isStrongPassword(newPassword, MIN_PASSWORD_LENGTH)) {
      setError(`Yeni şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalı; büyük harf, küçük harf, rakam ve özel karakter içermeli.`)
      return
    }
    if (newPassword !== repeatPassword) {
      setError('Yeni şifre ile tekrarı aynı değil.')
      return
    }
    if (!token) {
      setError('Oturum bulunamadı. Tekrar giriş yap.')
      return
    }

    changePassword.mutate(
      { token, currentPassword, newPassword },
      {
        onSuccess: () => {
          // The server has dropped every session of this account, so the token in this tab is
          // already dead; showing the panel as if it still worked would mislead.
          setDone(true)
          setCurrentPassword('')
          setNewPassword('')
          setRepeatPassword('')
        },
        onError: (cause) => setError(cause instanceof Error ? cause.message : 'Şifre değiştirilemedi.'),
      },
    )
  }

  if (done) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Şifre Değiştirme</h2>
        <p className="mt-2 text-xs leading-relaxed text-text-secondary">
          Şifre değiştirildi. Güvenlik için bu hesabın tüm oturumları kapatıldı; yeni şifrenle tekrar giriş
          yap.
        </p>
        <Button type="button" className="mt-4" onClick={signOut}>
          Giriş Ekranına Dön
        </Button>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Şifre Değiştirme</h2>
      <p className="mt-2 text-xs leading-relaxed text-text-secondary">
        Şifreni değiştirdiğinde bu hesabın açık olan bütün oturumları kapanır — başka bir cihazda açık
        kalmış bir oturum varsa o da düşer.
      </p>

      <form className="mt-4 max-w-sm space-y-4" onSubmit={submit}>
        <Field label="Mevcut şifre">
          <PasswordInput
            autoComplete="current-password"
            className={inputClasses}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </Field>
        <Field label="Yeni şifre">
          <PasswordInput
            autoComplete="new-password"
            className={inputClasses}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </Field>
        <PasswordChecklist value={newPassword} minLength={MIN_PASSWORD_LENGTH} />
        <Field label="Yeni şifre (tekrar)" error={error ?? undefined}>
          <PasswordInput
            autoComplete="new-password"
            className={inputClasses}
            value={repeatPassword}
            onChange={(event) => setRepeatPassword(event.target.value)}
            required
          />
        </Field>

        <Button type="submit" disabled={changePassword.isPending}>
          {changePassword.isPending ? 'Değiştiriliyor…' : 'Şifreyi Değiştir'}
        </Button>
      </form>
    </section>
  )
}
