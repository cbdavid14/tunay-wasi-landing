'use strict'

// Push al celular (FCM) para los avisos de la campana. Sin dependencias, para poder probarlo solo.
//
// La app Android guarda su token en one_usuarios/{uid}.fcmTokens con POST /avisos/token (las reglas
// no dejan que el dueño escriba fcmTokens). Al guardar un aviso nuevo, la Lambda manda un mensaje de
// solo datos: la app arma la notificación ella misma (también con la app cerrada) y así no la repite
// cuando además la ve en one_notificaciones.

const MAX_TOKENS = 10

/** ¿Parece un token de FCM? (texto largo, sin espacios ni '/') */
function tokenValido(token) {
  return typeof token === 'string' && token.length >= 20 && token.length <= 4096 && !/[\s/]/.test(token)
}

/** Lista de tokens tras agregar (al final, sin repetir) o quitar uno; guarda los últimos MAX_TOKENS. */
function tokensActualizados(lista, token, quitar = false) {
  const actuales = (Array.isArray(lista) ? lista : []).filter(t => typeof t === 'string' && t && t !== token)
  if (!quitar) actuales.push(token)
  return actuales.slice(-MAX_TOKENS)
}

/** Tokens del usuario: fcmTokens y el fcmToken viejo, sin repetir. */
function tokensDe(usuario) {
  const u = usuario || {}
  return [...new Set([...(Array.isArray(u.fcmTokens) ? u.fcmTokens : []), ...(u.fcmToken ? [u.fcmToken] : [])])].filter(Boolean)
}

/** Mensaje de solo datos para sendEachForMulticast (todos los valores son texto). */
function mensajePush(aviso, tokens) {
  const d = aviso.data
  return {
    tokens,
    data: {
      avisoId: aviso.id,
      titulo: String(d.titulo || ''),
      descripcion: String(d.descripcion || ''),
      tipo: String(d.tipo || ''),
      pedidoId: String(d.pedidoId || d.referenceId || ''),
      evento: String(d.evento || ''),
    },
    // Alta prioridad: llega aunque el teléfono esté en reposo (Doze)
    android: { priority: 'high', ttl: 3 * 24 * 60 * 60 * 1000 },
  }
}

const CODIGOS_TOKEN_MUERTO = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]

/** Tokens que FCM rechazó para siempre (desinstalada, sesión cerrada): se borran del usuario. */
function tokensMuertos(tokens, respuesta) {
  const muertos = []
  const lista = (respuesta && respuesta.responses) || []
  lista.forEach((r, i) => {
    if (r && !r.success && r.error && CODIGOS_TOKEN_MUERTO.includes(r.error.code)) muertos.push(tokens[i])
  })
  return muertos
}

module.exports = { MAX_TOKENS, tokenValido, tokensActualizados, tokensDe, mensajePush, tokensMuertos }
