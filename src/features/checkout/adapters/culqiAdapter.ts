import type { CheckoutPayload, CheckoutResult } from '@/shared/types/checkout'

declare global {
  interface Window {
    Culqi: {
      publicKey: string
      settings: (config: {
        title: string
        currency: string
        description: string
        amount: number
        style?: object
      }) => void
      open:  () => void
      close: () => void
      token?: { id: string; email: string; card_number?: string }
      error?: { user_message: string; type: string }
    }
    culqi: () => void
  }
}

export function culqiAdapter(payload: CheckoutPayload): Promise<CheckoutResult> {
  return new Promise((resolve) => {
    // Culqi no está cargado — fallback seguro
    if (typeof window.Culqi === 'undefined') {
      resolve({ ok: false, error: 'culqi_not_loaded' })
      return
    }

    const publicKey = import.meta.env.VITE_CULQI_PUBLIC_KEY as string
    if (!publicKey) {
      resolve({ ok: false, error: 'culqi_key_missing' })
      return
    }

    window.Culqi.publicKey = publicKey

    // Descripción máx. 80 chars (límite Culqi)
    const descripcion = payload.cart.items
      .map(i => i.name)
      .join(', ')
      .slice(0, 80)

    window.Culqi.settings({
      title:       'TunayWasi',
      currency:    'PEN',
      description: descripcion || 'Compra en TunayWasi',
      amount:      payload.totals.totalCents,
      style: {
        logo:            'https://tunaywasi.com/logo-culqi.png',
        maincolor:       '#c96e4b',
        buttontext:      '#ffffff',
        maincolorhover:  '#b85d3a',
      },
    })

    // Culqi llama window.culqi() al tokenizar o al cerrar con error
    window.culqi = async () => {
      if (window.Culqi.token) {
        const token = window.Culqi.token.id
        const email = window.Culqi.token.email

        try {
          // Llama a la Cloud Function procesarPago vía Firebase Functions
          const { getFunctions, httpsCallable } = await import('firebase/functions')
          const { db } = await import('@/shared/firebase')
          const functions  = getFunctions(db.app, 'us-central1')
          const procesarPago = httpsCallable<
            { token: string; email: string; amount: number; pedidoRef?: string },
            { ok: boolean; chargeId?: string; error?: string }
          >(functions, 'procesarPago')

          const result = await procesarPago({
            token,
            email,
            amount:    payload.totals.totalCents,
            pedidoRef: (payload as CheckoutPayload & { pedidoRef?: string }).pedidoRef,
          })

          window.Culqi.close()

          if (result.data.ok && result.data.chargeId) {
            resolve({ ok: true, orderId: result.data.chargeId })
          } else {
            resolve({ ok: false, error: result.data.error ?? 'culqi_charge_failed' })
          }
        } catch (err) {
          window.Culqi.close()
          console.error('[culqiAdapter] procesarPago error:', err)
          resolve({ ok: false, error: 'network_error' })
        }

      } else if (window.Culqi.error) {
        // Error de validación del formulario Culqi (tarjeta inválida, etc.)
        resolve({ ok: false, error: window.Culqi.error.user_message ?? 'culqi_error' })
      } else {
        // Usuario cerró el modal sin pagar
        resolve({ ok: false, error: 'cancelled' })
      }
    }

    window.Culqi.open()
  })
}
