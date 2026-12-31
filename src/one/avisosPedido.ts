// Avisos de la campana: después de cada cambio de un pedido, la web le pide a la Lambda
// avisos-pedido (lambda/avisos-pedido) que guarde los avisos en one_notificaciones.
// La Lambda arma el texto con el pedido que lee de Firestore, así que aquí solo va el evento.
// Nunca bloquea ni rompe el flujo: si falla, el cambio del pedido ya quedó guardado.
import { auth } from '../shared/firebase'

export type EventoPedido =
  | 'pedido_creado'
  | 'pago_verificado'
  | 'pago_rechazado'
  | 'despachado'
  | 'recepcion_confirmada'
  | 'disputa_abierta'
  | 'pedido_cancelado'
  | 'pago_liberado'
  | 'calificacion_creada' // no avisa: la Lambda recalcula el puntaje del caficultor
  | 'mensaje_nuevo'       // chat del pedido: lo pide quien escribió el mensaje

export async function avisarPedido(
  evento: EventoPedido,
  pedidoId: string,
  extra: { caficultorId?: string; pagoId?: string; mensajeId?: string } = {},
): Promise<void> {
  if (pedidoId) await pedirAviso({ evento, pedidoId, ...extra })
}

/** El admin aprobó el acceso de esta persona: le avisa en la campana y en su celular. */
export async function avisarAcceso(uid: string): Promise<void> {
  await pedirAviso({ evento: 'acceso_aprobado', uid })
}

async function pedirAviso(body: { evento: string } & Record<string, unknown>): Promise<void> {
  const urlBase = (import.meta.env.VITE_LAMBDA_AVISOS_URL as string | undefined)?.replace(/\/$/, '')
  const usuario = auth.currentUser
  if (!urlBase || !usuario) return
  try {
    const idToken = await usuario.getIdToken()
    const res = await fetch(`${urlBase}/avisos/pedido`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify(body),
    })
    if (!res.ok) console.warn('Aviso no guardado', body.evento, res.status)
  } catch (err) {
    console.warn('Aviso no guardado', body.evento, err)
  }
}

/** Pide la app Android para este correo: queda agregado como probador y Firebase le envía la invitación. */
export async function invitarApp(correo: string): Promise<{ ok: boolean; enlace?: string | null; error?: string }> {
  const urlBase = (import.meta.env.VITE_LAMBDA_AVISOS_URL as string | undefined)?.replace(/\/$/, '')
  const usuario = auth.currentUser
  if (!urlBase || !usuario) return { ok: false, error: 'no_disponible' }
  try {
    const res = await fetch(`${urlBase}/avisos/app`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` },
      body: JSON.stringify({ correo }),
    })
    return await res.json()
  } catch (err) {
    console.warn('Invitación no enviada', err)
    return { ok: false, error: 'red' }
  }
}
