/**
 * The link in a code e-mail: `/uygulama#adim=sifre&kod=123456&eposta=…`. Everything after the `#` stays in the
 * browser, so the code reaches no server log. The page hands it to the phone app through the app's own address.
 */
export interface AppLink {
  /** `sifre`: choose a password with the code; `onay`: only confirm the address after signing up. */
  step: 'sifre' | 'onay'
  code: string
  email: string
}

const APP_SCHEME = 's2000fitness'

export function readAppLink(hash: string): AppLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const step = params.get('adim')
  const code = params.get('kod') ?? ''
  const email = params.get('eposta') ?? ''
  if ((step !== 'sifre' && step !== 'onay') || !/^\d{6}$/.test(code) || !email.includes('@')) return null
  return { step, code, email }
}

/** `s2000fitness://giris?…`: opens the installed app on its sign-in screen, with or without a code to fill in. */
export function appAddress(link: AppLink | null): string {
  if (!link) return `${APP_SCHEME}://giris`
  return `${APP_SCHEME}://giris?${new URLSearchParams({ adim: link.step, kod: link.code, eposta: link.email })}`
}
