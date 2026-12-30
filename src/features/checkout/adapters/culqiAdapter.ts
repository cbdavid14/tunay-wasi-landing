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

// Solo en `npm run dev:emu` (local): formulario de prueba en lugar del de Culqi; nunca en un build.
const CULQI_FALSO = import.meta.env.DEV && import.meta.env.VITE_CULQI_FALSO === 'true'

/** true solo si el build trae la llave pública y la URL del cobro; sin eso no se ofrece pagar con tarjeta. */
export const CULQI_CONFIGURADO: boolean = CULQI_FALSO || (
  !!(import.meta.env.VITE_CULQI_PUBLIC_KEY as string | undefined) &&
  !!(import.meta.env.VITE_LAMBDA_CULQI_URL as string | undefined)
)

/** Datos que entrega el formulario de Culqi al tokenizar la tarjeta. */
export interface CulqiTokenData { token: string; email: string }
export type CulqiTokenHandler = (r: { ok: true; data: CulqiTokenData } | { ok: false; error: string }) => void

// Quien recibe el token cuando el comprador completa el formulario embebido.
let tokenHandler: CulqiTokenHandler | null = null

/** Registra (o quita, con null) la función que recibe el token del formulario embebido. */
export function setCulqiTokenHandler(fn: CulqiTokenHandler | null) {
  tokenHandler = fn
}

/** Baja el programa de Culqi la primera vez que alguien elige tarjeta, no al abrir la web. */
let cargaCulqi: Promise<boolean> | null = null
function cargarCulqi(): Promise<boolean> {
  if (typeof window.CulqiCheckout !== 'undefined') return Promise.resolve(true)
  cargaCulqi ??= new Promise(resolve => {
    const s = document.createElement('script')
    s.src = 'https://js.culqi.com/checkout-js'
    s.onload = () => resolve(typeof window.CulqiCheckout !== 'undefined')
    s.onerror = () => { s.remove(); cargaCulqi = null; resolve(false) }
    document.head.appendChild(s)
  })
  return cargaCulqi
}
// Sube con cada inicio o cierre: si cambian de método mientras carga, el formulario viejo no se abre.
let turno = 0

function conectarCallback(inst: CulqiInstance) {
  inst.culqi = () => {
    if (inst.token) tokenHandler?.({ ok: true, data: { token: inst.token.id, email: inst.token.email } })
    else if (inst.error) tokenHandler?.({ ok: false, error: inst.error.user_message ?? 'culqi_error' })
  }
}

/**
 * Inicializa (o reinicializa) el formulario Culqi embebido en #culqi-container.
 * Se llama cuando el usuario selecciona "Tarjeta débito / crédito".
 * Retorna false si no se pudo cargar Culqi.
 */
export async function initCulqiEmbebido(payload: CheckoutPayload): Promise<boolean> {
  if (CULQI_FALSO) return montarCulqiFalso(payload)
  if (!CULQI_CONFIGURADO) return false
  const mio = ++turno
  if (!await cargarCulqi()) return mio !== turno
  if (mio !== turno) return true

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
  conectarCallback(culqiInstance)
  culqiInstance.open()
  return true
}

/** Formulario de prueba para emuladores: entrega un token falso a la Lambda local (scripts/culqi-falso.cjs). */
function montarCulqiFalso(payload: CheckoutPayload): boolean {
  const container = document.getElementById('culqi-container')
  if (!container) return false
  const email = payload.shipping?.email || 'cliente@tunaywasi.com'
  container.innerHTML = ''
  const caja = document.createElement('div')
  caja.style.cssText = 'border:2px dashed #c96e4b;border-radius:12px;padding:20px;margin:8px 16px;max-width:420px;width:100%;font-family:inherit;background:#fff8f4;color:#3a2a20'
  const titulo = document.createElement('p')
  titulo.style.cssText = 'margin:0 0 6px;font-weight:700'
  titulo.textContent = 'Culqi falso (solo local)'
  const monto = document.createElement('p')
  monto.style.cssText = 'margin:0 0 14px;font-size:14px'
  monto.textContent = `Se cobraría S/ ${(payload.totals.totalCents / 100).toFixed(2)}. No se usa ninguna tarjeta real.`
  caja.append(titulo, monto)
  const boton = (texto: string, token: string, color: string) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = texto
    b.style.cssText = `display:block;width:100%;margin-top:8px;padding:12px;border:0;border-radius:8px;font-weight:600;cursor:pointer;color:#fff;background:${color}`
    b.onclick = () => tokenHandler?.({ ok: true, data: { token, email } })
    return b
  }
  caja.append(boton('Pagar con tarjeta aprobada', 'tkn_test_falso_ok', '#c96e4b'), boton('Simular tarjeta rechazada', 'tkn_test_falso_rechazo', '#7a6a60'))
  container.appendChild(caja)
  culqiInstance = { open: () => {}, close: () => { container.innerHTML = '' }, culqi: () => {} }
  return true
}

/** Destruye el formulario embebido (al deseleccionar tarjeta o salir del paso). */
export function destroyCulqiEmbebido() {
  turno++
  if (culqiInstance) {
    try { culqiInstance.close() } catch { /* ya cerrado */ }
    culqiInstance = null
  }
  // Limpiar el container manualmente por si acaso
  const container = document.getElementById('culqi-container')
  if (container) container.innerHTML = ''
}

/**
 * Cobra un pedido que ya existe en one_pedidos con el token de Culqi.
 * Llama a la Lambda culqi-pagar con la sesión del comprador; la Lambda cobra el total guardado
 * en el pedido (no el del navegador) y lo deja listo para que el admin lo verifique.
 */
export async function pagarPedidoConCulqi(
  { token, email, ...cobro }: CulqiTokenData & ({ pedidoRef: string } | { muestraRef: string }),
): Promise<CheckoutResult> {
  const base = (import.meta.env.VITE_LAMBDA_CULQI_URL as string | undefined)?.replace(/\/$/, '')
  if (!base) return { ok: false, error: 'El pago con tarjeta no está configurado. Usa transferencia o escríbenos.' }

  const { auth } = await import('@/shared/firebase')
  const idToken = await auth.currentUser?.getIdToken()
  if (!idToken) return { ok: false, error: 'Inicia sesión para pagar con tarjeta.' }

  try {
    const res = await fetch(`${base}/culqi/pagar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ token, email, ...cobro }),
    })
    const data = await res.json().catch(() => ({})) as { ok?: boolean; chargeId?: string; error?: string }
    if (res.ok && data.ok && data.chargeId) return { ok: true, orderId: data.chargeId }
    return { ok: false, error: data.error ?? 'No se pudo procesar el pago con tu tarjeta.' }
  } catch (err) {
    console.error('[culqiAdapter] procesarPago error:', err)
    return { ok: false, error: 'network_error' }
  }
}

/**
 * Adaptador del checkout antiguo. El cobro con tarjeta necesita un pedido creado antes
 * (pedidoRef); sin él no se cobra.
 */
export async function culqiAdapter(payload: CheckoutPayload): Promise<CheckoutResult> {
  const pedidoRef = (payload as CheckoutPayload & { pedidoRef?: string }).pedidoRef
  if (!pedidoRef) return { ok: false, error: 'culqi_requiere_pedido' }
  if (!culqiInstance && !await initCulqiEmbebido(payload)) return { ok: false, error: 'culqi_not_loaded' }
  return new Promise((resolve) => {
    setCulqiTokenHandler(async (r) => {
      setCulqiTokenHandler(null)
      if (!r.ok) { resolve({ ok: false, error: r.error }); return }
      const res = await pagarPedidoConCulqi({ ...r.data, pedidoRef })
      destroyCulqiEmbebido()
      resolve(res)
    })
  })
}
