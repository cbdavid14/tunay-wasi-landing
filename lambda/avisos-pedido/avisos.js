'use strict'

// Avisos de la campana (one_notificaciones) para los cambios de un pedido.
//
// Sin dependencias: lo usan la Lambda avisos-pedido (cambios hechos desde la web) y el job de
// pedidos (vencimientos y confirmación automática). Cada aviso sale del estado ACTUAL del pedido
// en Firestore, nunca de lo que mande el navegador: si el pedido no está en el estado del evento,
// no se avisa nada.
//
// Formato que leen NotificacionesCaficultor, NotificacionesNegocio y NegocioBellNotificaciones:
//   { destinatarioId, uid, tipo, titulo, descripcion, referenceId, leida: false, createdAt (ISO) }
// El id del documento es fijo por evento y destinatario, así repetir la llamada no duplica avisos.

const EVENTOS = [
  'pedido_creado',          // comprador: al crear el pedido
  'pago_verificado',        // admin
  'pago_rechazado',         // admin
  'despachado',             // caficultor (o admin en su nombre)
  'recepcion_confirmada',   // comprador
  'disputa_abierta',        // comprador
  'pedido_cancelado',       // comprador o admin
  'pago_liberado',          // admin (lee one_pagos_caficultor)
  'pedido_vencido',         // job de pedidos
  'conformidad_automatica', // job de pedidos
  'calificacion_creada',    // comprador: no avisa a nadie, recalcula el puntaje del caficultor (puntaje.js)
  'mensaje_nuevo',          // comprador, caficultor o admin: quien escribió en el chat (lee one_mensajes)
]

class Rechazo extends Error {
  constructor(statusCode, mensaje) { super(mensaje); this.statusCode = statusCode }
}

/** Caficultores del pedido: los de cada ítem, los de caficultorIds o el caficultorId del pedido. */
function caficultoresDe(p) {
  const ids = new Set()
  for (const it of p.items || []) if (it && it.caficultorId) ids.add(it.caficultorId)
  for (const id of p.caficultorIds || []) if (id) ids.add(id)
  if (!ids.size && p.caficultorId) ids.add(p.caficultorId)
  return [...ids]
}

function soles(cents) {
  return `S/ ${(Number(cents || 0) / 100).toFixed(2)}`
}

function resumenItems(p, caficultorId) {
  const items = (p.items || []).filter(it => !caficultorId || !it.caficultorId || it.caficultorId === caficultorId)
  const txt = items.slice(0, 3).map(it => `${it.productoNombre || 'café'} × ${it.qty || 1}`).join(', ')
  return items.length > 3 ? `${txt} y ${items.length - 3} más` : txt
}

// Hash corto y estable (para que un segundo rechazo con otra constancia sí avise).
function huella(txt) {
  let h = 0
  for (const c of String(txt || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h.toString(36)
}

function esAdminToken(token) {
  if (!token || token.email_verified !== true || typeof token.email !== 'string') return false
  return /@tunaywasi\.pe$/i.test(token.email) || token.email === 'tunaywasi@gmail.com'
}

/** « Envíalo por Olva Courier, a domicilio.» según lo que eligió el comprador; vacío si no hay agencia. */
function porDondeEnviar(p, cafId) {
  const e = p.envioDetalle && p.envioDetalle[cafId]
  const agencia = e && (e.agenciaNombre || e.agencia)
  if (!agencia) return e && e.tipo === 'domicilio' ? ' El envío es a domicilio.' : ''
  return ` Envíalo por ${agencia}, ${e.tipo === 'domicilio' ? 'a domicilio' : 'para recoger en agencia'}.`
}

/** ¿Puede este usuario pedir este aviso? (el job no pasa por aquí) */
function puedePedir(evento, pedido, uid, esAdmin) {
  if (esAdmin) return true
  switch (evento) {
    case 'pedido_creado':
    case 'recepcion_confirmada':
    case 'disputa_abierta':
    case 'pedido_cancelado':
    case 'calificacion_creada':
      return pedido.negocioId === uid
    case 'despachado':
      return caficultoresDe(pedido).includes(uid)
    case 'mensaje_nuevo':
      return pedido.negocioId === uid || caficultoresDe(pedido).includes(uid)
    default:
      return false   // pagos y eventos del job: solo admin / servidor
  }
}

/**
 * Avisos que corresponden a `evento` dado el estado actual del pedido.
 * @param {object} a { evento, pedidoId, pedido, caficultorId?, pago?, mensaje? } mensaje: { id, ...one_mensajes }
 * @returns {Array<{id, data}>} documentos para one_notificaciones (sin createdAt)
 * @throws {Rechazo} 409 si el pedido no está en el estado del evento
 */
function avisosDe({ evento, pedidoId, pedido: p, caficultorId, pago, mensaje }) {
  if (!EVENTOS.includes(evento)) throw new Rechazo(400, 'Evento desconocido')
  const avisos = []
  const add = (destinatarioId, tipo, titulo, descripcion, sufijo = '') => {
    if (!destinatarioId) return
    avisos.push({
      id: `${pedidoId}__${evento}${sufijo ? `__${sufijo}` : ''}__${destinatarioId}`,
      data: { destinatarioId, uid: destinatarioId, tipo, titulo, descripcion, referenceId: pedidoId, pedidoId, evento, leida: false },
    })
  }
  const no = (msg) => { throw new Rechazo(409, msg) }
  const cafs = caficultoresDe(p)
  const comprador = p.negocioNombre || 'Un comprador'

  switch (evento) {
    case 'pedido_creado':
      if (p.cancelado) no('El pedido está cancelado')
      for (const c of cafs) add(c, 'nuevo_pedido', `Nuevo pedido ${pedidoId}`,
        `${comprador} pidió ${resumenItems(p, c)}. Espera a que verifiquemos el pago antes de despachar.`)
      break

    case 'pago_verificado':
      if (p.pagoStatus !== 'verificado') no('El pago aún no está verificado')
      add(p.negocioId, 'pago_confirmado', `Pago confirmado · ${pedidoId}`,
        'Verificamos tu pago. El caficultor ya está preparando tu café.')
      for (const c of cafs) add(c, 'nuevo_pedido', `Pago verificado · ${pedidoId}`,
        `Ya puedes preparar y despachar ${resumenItems(p, c)}.${porDondeEnviar(p, c)}`)
      break

    case 'pago_rechazado':
      if (p.pagoStatus !== 'rechazado') no('El pago no está rechazado')
      add(p.negocioId, 'sistema', `Revisa tu pago · ${pedidoId}`,
        'No pudimos verificar tu constancia de pago. Sube una nueva desde Mis pedidos.', huella(p.voucherUrl))
      break

    case 'despachado': {
      const cafId = caficultorId || (cafs.length === 1 ? cafs[0] : '')
      const envio = (cafId && p.enviosCaficultor && p.enviosCaficultor[cafId]) || null
      const estado = envio ? envio.logisticaStatus : p.logisticaStatus
      if (!['en_agencia', 'entregado'].includes(estado)) no('El pedido aún no está en la agencia')
      const agencia = (envio && envio.agencia) || p.agencia || ''
      const codigo = (envio && envio.codigoAgencia) || p.codigoAgencia || ''
      add(p.negocioId, 'pedido_en_camino', `Tu pedido ${pedidoId} está en camino`,
        [agencia, codigo ? `código de seguimiento ${codigo}` : ''].filter(Boolean).join(' · ') || 'El caficultor ya lo despachó.',
        cafId || 'pedido')
      break
    }

    case 'recepcion_confirmada':
      if (!(p.recepcionConfirmada === true || p.logisticaStatus === 'entregado')) no('La recepción no está confirmada')
      for (const c of cafs) add(c, 'conformidad_auto', `Entrega confirmada · ${pedidoId}`,
        `${comprador} confirmó que recibió el pedido. Tu pago sigue el plan de pagos.`)
      break

    case 'conformidad_automatica':
      if (!(p.recepcionConfirmada === true && p.autoConfirmado === true)) no('El pedido no se confirmó automáticamente')
      add(p.negocioId, 'pedido_entregado', `Entrega confirmada · ${pedidoId}`,
        'Pasaron 7 días en la agencia sin reclamo, así que dimos el pedido por recibido.')
      for (const c of cafs) add(c, 'conformidad_auto', `Entrega confirmada · ${pedidoId}`,
        'Pasaron 7 días en la agencia sin reclamo. Tu pago sigue el plan de pagos.')
      break

    case 'disputa_abierta':
      if (p.logisticaStatus !== 'en_disputa') no('El pedido no tiene un reclamo abierto')
      for (const c of cafs) add(c, 'sistema', `Reclamo abierto · ${pedidoId}`,
        `${comprador} abrió un reclamo. Puedes responderlo en 24 horas hábiles desde Mis pedidos.`, p.disputaId || '')
      break

    case 'pedido_cancelado':
      if (p.cancelado !== true) no('El pedido no está cancelado')
      for (const c of cafs) add(c, 'sistema', `Pedido cancelado · ${pedidoId}`,
        p.motivoCancelacion ? `Motivo: ${String(p.motivoCancelacion).slice(0, 200)}` : 'El pedido se canceló.')
      break

    case 'pedido_vencido':
      if (!(p.cancelado === true && p.motivoCancelacion === 'PAYMENT_EXPIRED')) no('El pedido no venció')
      add(p.negocioId, 'sistema', `Tu pedido ${pedidoId} venció`,
        'No recibimos el pago a tiempo, así que el pedido se canceló. Puedes volver a pedir desde el catálogo.')
      break

    case 'pago_liberado':
      if (!pago || pago.estado !== 'LIBERADO') no('El pago al caficultor no está liberado')
      if (pago.pedidoId && pago.pedidoId !== pedidoId) no('El pago no es de este pedido')
      add(pago.caficultorId, 'pago_liberado', `Pago liberado · ${soles(pago.montoNetoCents)}`,
        `Transferimos ${soles(pago.montoNetoCents)} del pedido ${pedidoId} a tu cuenta. La constancia está en Mis pagos.`)
      break

    case 'mensaje_nuevo': {
      if (!mensaje || mensaje.pedidoId !== pedidoId) no('El mensaje no es de este pedido')
      if (mensaje.tipo === 'tracking') break // el despacho ya tiene su propio aviso
      // El nombre sale del pedido, no del mensaje: autorNombre lo escribe el navegador.
      const hilo = mensaje.caficultorId || (cafs.length === 1 ? cafs[0] : '')
      const itemDe = (id) => (p.items || []).find(it => it && it.caficultorId === id) || {}
      const quien = mensaje.autorId === p.negocioId ? comprador
        : cafs.includes(mensaje.autorId) ? (itemDe(mensaje.autorId).caficultorNombre || 'El caficultor')
        : 'TunayWasi'
      const texto = String(mensaje.texto || '').replace(/\s+/g, ' ').trim()
      const resumen = texto.length > 120 ? `${texto.slice(0, 119)}…` : texto || '📷 Te envió una foto'
      const destinos = new Set([p.negocioId, ...(cafs.includes(hilo) ? [hilo] : [])])
      destinos.delete(mensaje.autorId)
      for (const d of destinos) add(d, 'mensaje_pedido', `Mensaje de ${quien} · ${pedidoId}`, resumen, mensaje.id)
      break
    }
  }
  return avisos
}

/** Aviso para quien acaba de recibir acceso. `cambioId` cambia con cada decisión del admin, así no se repite. */
function avisoAcceso(uid, cambioId) {
  return {
    id: `acceso_aprobado__${cambioId || 'inicial'}__${uid}`,
    data: {
      destinatarioId: uid, uid, tipo: 'sistema', titulo: 'Ya puedes entrar a TunayWasi',
      descripcion: 'Aprobamos tu acceso. ¡Te damos la bienvenida!', referenceId: '', pedidoId: '', evento: 'acceso_aprobado', leida: false,
    },
  }
}

/**
 * Guarda los avisos con create(): si ya existe (mismo evento y destinatario) no se repite.
 * @returns {Promise<number>} avisos nuevos
 */
async function guardarAvisos(db, avisos, ahora = new Date()) {
  let nuevos = 0
  for (const a of avisos) {
    try {
      await db.collection('one_notificaciones').doc(a.id).create({ ...a.data, createdAt: ahora.toISOString() })
      nuevos++
    } catch (err) {
      if (err && (err.code === 6 || err.code === 'already-exists' || /ALREADY_EXISTS/.test(String(err.message)))) continue
      throw err
    }
  }
  return nuevos
}

module.exports = { EVENTOS, Rechazo, caficultoresDe, esAdminToken, puedePedir, avisosDe, avisoAcceso, guardarAvisos }
