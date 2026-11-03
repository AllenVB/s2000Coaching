import { useMutation, useQuery } from '@tanstack/react-query'

import { ApiError, apiFetch } from '@/lib/api'
import { memberHeaders, readMemberSession } from '@/lib/memberSession'
import type { CreateOrderInput, OrderResponse, PaymentMethodOption } from '@/types/order'

/**
 * Buying needs an account: the server reads the buyer from this session and refuses the order
 * without one. The cart does not offer the payment step to a visitor who is not signed in, so
 * reaching here with no session means it expired in the meantime — the thrown error says so.
 */
export function useCreateOrder() {
  return useMutation({
    mutationFn: (input: CreateOrderInput) => {
      const session = readMemberSession()
      if (!session) {
        throw new ApiError('Ödeme için giriş yapmanız gerekiyor.', 401)
      }
      return apiFetch<OrderResponse>('/api/orders', {
        method: 'POST',
        headers: memberHeaders(session.token),
        body: JSON.stringify(input),
      })
    },
  })
}

/** What the checkout offers right now: configured real methods, or the dev mock when none. */
export function usePaymentMethods() {
  return useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => apiFetch<PaymentMethodOption[]>('/api/payment-methods'),
    staleTime: 5 * 60 * 1000,
  })
}
