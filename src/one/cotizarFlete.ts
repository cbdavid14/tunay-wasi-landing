// Precio real del envío para el checkout: lo pide a la Lambda cotizar-flete (lambda/cotizar-flete), que lee
// el origen y las agencias del caficultor en Firestore. Aquí solo van los productos, el peso no se manda.
import { auth } from '../shared/firebase'
import { paraCotizar } from './pesos'
import type { CotizacionFlete } from './envio'

export interface PedidoCotizacion {
  caficultorId: string
  destinoUbigeo: string
  /** `presentacion: 'muestra'`: la muestra B2B de ese lote, sola y con qty 1. El peso sale del lote. */
  items: Array<{ productoId: string; presentacion: string; qty: number }>
}

/** Null si no hay sesión, no está configurada la Lambda o no respondió: el envío queda a coordinar. */
export async function cotizarFlete(p: PedidoCotizacion): Promise<CotizacionFlete | null> {
  const urlBase = (import.meta.env.VITE_LAMBDA_FLETE_URL as string | undefined)?.replace(/\/$/, '')
  if (!urlBase) return null
  try {
    await auth.authStateReady()   // al recargar la página la sesión tarda un momento
    const usuario = auth.currentUser
    if (!usuario) return null
    const res = await fetch(`${urlBase}/flete/cotizar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` },
      body: JSON.stringify({ ...p, items: p.items.map(paraCotizar) }),
      signal: AbortSignal.timeout(30_000),
    })
    const r = await res.json() as { ok?: boolean; cotizacion?: CotizacionFlete; error?: string }
    if (!res.ok || !r.cotizacion) { console.warn('Envío sin precio', p.caficultorId, res.status, r.error); return null }
    return r.cotizacion
  } catch (err) {
    console.warn('Envío sin precio', p.caficultorId, err)
    return null
  }
}
