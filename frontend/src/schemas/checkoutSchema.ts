import { z } from 'zod'

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Ad soyad en az 2 karakter olmalı').max(160),
  email: z.string().trim().email('Geçerli bir e-posta adresi gir'),
  phone: z.string().trim().min(10, 'Geçerli bir telefon numarası gir').max(40),
  cityAge: z.string().trim().max(120).optional().or(z.literal('')),
  kvkkConsent: z
    .boolean()
    .refine((value) => value === true, { message: 'Devam etmek için sözleşmeyi kabul edip aydınlatma metnini okuduğunu işaretlemelisin' }),
  // A separate tick, not folded into the contract one: the regulation asks for the buyer's own approval of an early start.
  immediateStartConsent: z
    .boolean()
    .refine((value) => value === true, { message: 'Koçluğun hemen başlayabilmesi için bu onayı vermelisin' }),
})

export type CheckoutFormValues = z.infer<typeof checkoutSchema>
