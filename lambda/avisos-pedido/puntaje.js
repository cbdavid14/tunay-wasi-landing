'use strict'

// Puntaje del caficultor: caficultor.scoreConfianza (promedio de estrellas, 1 decimal) y
// caficultor.totalCalificaciones en one_usuarios/{caficultorId}.
//
// Lo recalcula la Lambda (cuenta de servicio) cuando el comprador avisa 'calificacion_creada'.
// El comprador no puede escribirlo: las reglas solo dejan editar one_usuarios a su dueño o al admin,
// y el dueño tampoco puede tocar su propio puntaje.
//
// Solo cuenta calificaciones de verdad: la que el pedido guarda en calificacionId, hecha por el
// comprador del pedido, a un caficultor del pedido y con 1 a 5 estrellas enteras. Así una
// calificación creada a mano (las reglas solo piden negocioId == uid) no mueve el puntaje.
//
// Sin dependencias en las funciones puras; recalcularPuntaje recibe la base de firebase-admin.

const { caficultoresDe } = require('./avisos')

const CALIFICACIONES = 'one_calificaciones_caficultor'
const PEDIDOS = 'one_pedidos'
const USUARIOS = 'one_usuarios'
const FICHAS = 'one_caficultores'

/** ¿Cuenta esta calificación para el puntaje? `pedido` es el documento de su pedidoId (o null). */
function calificacionValida(calId, cal, pedido) {
  if (!cal || !pedido) return false
  const e = cal.estrellas
  return pedido.calificado === true &&
    pedido.calificacionId === calId &&
    typeof cal.negocioId === 'string' && pedido.negocioId === cal.negocioId &&
    typeof cal.caficultorId === 'string' && caficultoresDe(pedido).includes(cal.caficultorId) &&
    Number.isInteger(e) && e >= 1 && e <= 5
}

/** Promedio con un decimal, igual que la web (Math.round(x * 10) / 10). null si no hay estrellas. */
function promedio(estrellas) {
  if (!estrellas.length) return null
  const total = estrellas.reduce((a, b) => a + b, 0)
  return Math.round((total / estrellas.length) * 10) / 10
}

/**
 * Puntaje a partir de las calificaciones y sus pedidos.
 * @param {Array<{id: string, data: object}>} calificaciones
 * @param {Map<string, object|null>} pedidos pedidoId -> datos del pedido
 * @returns {{scoreConfianza: number, totalCalificaciones: number} | null} null si ninguna cuenta
 */
function calcularPuntaje(calificaciones, pedidos) {
  const estrellas = calificaciones
    .filter(c => calificacionValida(c.id, c.data, pedidos.get(c.data && c.data.pedidoId) || null))
    .map(c => c.data.estrellas)
  if (!estrellas.length) return null
  return { scoreConfianza: promedio(estrellas), totalCalificaciones: estrellas.length }
}

/**
 * Lee las calificaciones del caficultor y sus pedidos, y guarda el puntaje en one_usuarios.
 * Si ninguna calificación cuenta, no toca el documento (igual que la web cuando no hay ninguna).
 * @returns {Promise<{scoreConfianza: number, totalCalificaciones: number} | null>}
 */
async function recalcularPuntaje(db, caficultorId) {
  const snap = await db.collection(CALIFICACIONES).where('caficultorId', '==', caficultorId).get()
  const calificaciones = snap.docs.map(d => ({ id: d.id, data: d.data() }))
  const ids = [...new Set(calificaciones.map(c => c.data.pedidoId)
    .filter(id => typeof id === 'string' && id && !id.includes('/')))]
  const pedidos = new Map()
  for (let i = 0; i < ids.length; i += 100) {
    const refs = ids.slice(i, i + 100).map(id => db.collection(PEDIDOS).doc(id))
    for (const s of await db.getAll(...refs)) pedidos.set(s.id, s.exists ? s.data() : null)
  }
  const puntaje = calcularPuntaje(calificaciones, pedidos)
  if (!puntaje) return null
  const usuario = db.collection(USUARIOS).doc(caficultorId)
  if (!(await usuario.get()).exists) return null
  await usuario.update({
    'caficultor.scoreConfianza': puntaje.scoreConfianza,
    'caficultor.totalCalificaciones': puntaje.totalCalificaciones,
  })
  // La ficha pública repite el puntaje (portada y perfil del caficultor)
  const ficha = db.collection(FICHAS).doc(caficultorId)
  const actual = await ficha.get()
  if (actual.exists && actual.data().visible === true) await ficha.update(puntaje)
  return puntaje
}

module.exports = { calificacionValida, promedio, calcularPuntaje, recalcularPuntaje }
