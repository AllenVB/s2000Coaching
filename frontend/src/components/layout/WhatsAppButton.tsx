import { usePublicSite } from '@/api/siteApi'

/**
 * WhatsApp's own glyph (from Simple Icons, CC0). Centred by its box it looks low and to the left, because the bubble's
 * tail weighs it down there. The viewBox moves it right 0.4 and up 0.3 units, measured so the centre of the white and
 * the middle of its outline sit on either side of the button's centre by the same half pixel; `overflow="visible"`
 * keeps the moved edge from being cut off.
 */
function WhatsAppGlyph() {
  return (
    <svg viewBox="-0.4 0.3 24 24" overflow="visible" className="h-7.5 w-7.5" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  )
}

const GREETING = 'Merhaba, koçluk hakkında bilgi almak istiyorum.'

/**
 * A floating WhatsApp button on the public pages. The number is whatever the coach wrote under
 * Ayarlar → Sosyal Bağlantılar; with none set there is no button, because a button that goes nowhere
 * is worse than none. It opens a chat with a first message already typed.
 */
export function WhatsAppButton() {
  const { data: site } = usePublicSite()
  const link = site?.social.whatsapp
  if (!link) {
    return null
  }

  let href = link
  try {
    const url = new URL(link)
    url.searchParams.set('text', GREETING)
    href = url.toString()
  } catch {
    // An address that does not parse is left as stored.
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp ile yaz"
      className="fixed bottom-[max(1.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] right-[max(1.25rem,var(--safe-area-inset-right,env(safe-area-inset-right)))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-8px_rgba(37,211,102,0.7)] transition-transform hover:scale-105 print:hidden"
    >
      <WhatsAppGlyph />
    </a>
  )
}
