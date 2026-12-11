import type { CheckoutPayload, CheckoutResult } from '@/shared/types/checkout'

declare global {
  interface Window {
    CulqiCheckout: new (publicKey: string, config: object) => CulqiInstance
  }
}

interface CulqiInstance {
  open:   () => void
  close:  () => void
  token?: { id: string; email: string; card_number?: string }
  order?: object
  error?: { user_message: string; type: string; merchant_message?: string }
  culqi:  () => void
}

let culqiInstance: CulqiInstance | null = null

/**
 * Inicializa (o reinicializa) el formulario Culqi embebido en #culqi-container.
 * Se llama cuando el usuario selecciona "Tarjeta débito / crédito".
 * Retorna false si CulqiCheckout no está cargado.
 */
export function initCulqiEmbebido(payload: CheckoutPayload): boolean {
  if (typeof window.CulqiCheckout === 'undefined') return false

  const publicKey = import.meta.env.VITE_CULQI_PUBLIC_KEY as string
  if (!publicKey) return false

  const config = {
    settings: {
      title:    'TunayWasi',
      currency: 'PEN',
      amount:   payload.totals.totalCents,
    },
    client: {
      email:     payload.shipping?.email || 'cliente@tunaywasi.com',
      firstName: payload.shipping?.nombre?.split(' ')[0]?.trim() || 'Cliente',
      lastName:  payload.shipping?.nombre?.split(' ').slice(1).join(' ').trim() || 'TunayWasi',
    },
    options: {
      lang:               'auto',
      installments:       true,
      modal:              false,
      container:          '#culqi-container',
      paymentMethods:     { tarjeta: true },
      paymentMethodsSort: ['tarjeta'],
    },
    appearance: {
      theme:               'default',
      hiddenCulqiLogo:     false,
      hiddenBanner:        false,
      hiddenToolBarAmount: false,
      menuType:            'sliderTop',
      defaultStyle: {
        bannerColor:      '#c96e4b',
        buttonBackground: '#c96e4b',
        menuColor:        '#c96e4b',
        buttonTextColor:  '#ffffff',
        priceColor:       '#c96e4b',
      },
    },
  }

  culqiInstance = new window.CulqiCheckout(publicKey, config)
  culqiInstance.open()
  return true
}

/** Destruye el formulario embebido (al deseleccionar tarjeta o salir del paso). */
export function destroyCulqiEmbebido() {
  if (culqiInstance) {
    try { culqiInstance.close() } catch { /* ya cerrado */ }
    culqiInstance = null
  }
  // Limpiar el container manualmente por si acaso
  const container = document.getElementById('culqi-container')
  if (container) container.innerHTML = ''
}

/**
 * Espera a que el usuario complete el formulario embebido y dispara el pago.
 * El formulario Culqi llama a culqiInstance.culqi() al tokenizar.
 * Esta función registra ese callback y llama a la Cloud Function procesarPago.
 */
export function culqiAdapter(payload: CheckoutPayload): Promise<CheckoutResult> {
  return new Promise((resolve) => {
    if (!culqiInstance) {
      // Intentar inicializar si aún no se hizo
      const ok = initCulqiEmbebido(payload)
      if (!ok) { resolve({ ok: false, error: 'culqi_not_loaded' }); return }
    }

    culqiInstance!.culqi = async () => {
      const inst = culqiInstance!

      if (inst.token) {
        const token = inst.token.id
        const email = inst.token.email

        try {
          const { getFunctions, httpsCallable } = await import('firebase/functions')
          const { db } = await import('@/shared/firebase')
          const functions   = getFunctions(db.app, 'us-central1')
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

          destroyCulqiEmbebido()

          if (result.data.ok && result.data.chargeId) {
            resolve({ ok: true, orderId: result.data.chargeId })
          } else {
            resolve({ ok: false, error: result.data.error ?? 'culqi_charge_failed' })
          }
        } catch (err) {
          destroyCulqiEmbebido()
          console.error('[culqiAdapter] procesarPago error:', err)
          resolve({ ok: false, error: 'network_error' })
        }

      } else if (inst.error) {
        resolve({ ok: false, error: inst.error.user_message ?? 'culqi_error' })
      } else {
        resolve({ ok: false, error: 'cancelled' })
      }
    }
  })
}
