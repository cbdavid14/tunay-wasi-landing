'use strict'

// Envío del código de verificación por WhatsApp.
//
// Meta solo deja mandar texto libre dentro de las 24 h después de que la persona escribe al número.
// A alguien que nunca escribió (todo usuario nuevo) hay que mandarle una plantilla. Para códigos es
// una plantilla de categoría AUTENTICACIÓN con botón "Copiar código", que Meta cobra por mensaje.
//
// WHATSAPP_OTP_TEMPLATE: nombre de la plantilla aprobada en WhatsApp Manager (ej. codigo_tunaywasi).
// WHATSAPP_OTP_IDIOMA:   idioma con que se aprobó (por defecto es).
// Sin WHATSAPP_OTP_TEMPLATE se manda texto libre: solo llega si la persona escribió en las últimas 24 h.

const textoCodigo = codigo => `Tu código de verificación TunayWasi es:\n\n*${codigo}*\n\nExpira en 3 minutos. No lo compartas.`

/** Cuerpo del mensaje para la API de WhatsApp Cloud. */
function cuerpoCodigo(para, codigo, env = process.env) {
  const plantilla = (env.WHATSAPP_OTP_TEMPLATE || '').trim()
  if (!plantilla) {
    return { messaging_product: 'whatsapp', to: para, type: 'text', text: { body: textoCodigo(codigo) } }
  }
  return {
    messaging_product: 'whatsapp',
    to: para,
    type: 'template',
    template: {
      name: plantilla,
      language: { code: (env.WHATSAPP_OTP_IDIOMA || 'es').trim() },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: codigo }] },
        // Botón "Copiar código" de la plantilla de autenticación
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] },
      ],
    },
  }
}

/**
 * Envía el código. Devuelve { ok, error? } sin lanzar: el que llama decide qué responder.
 * error lleva el código de Meta (ej. 131047 fuera de la ventana de 24 h, 131042 sin método de pago).
 */
async function enviarCodigoWa(para, codigo, { env = process.env, fetchFn = fetch } = {}) {
  const url = `https://graph.facebook.com/v19.0/${env.WHATSAPP_PHONE_ID}/messages`
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}` },
      body: JSON.stringify(cuerpoCodigo(para, codigo, env)),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || json.error) {
      const e = json.error || {}
      // Sin el código ni el número en el log
      console.error('[WA] código no enviado', res.status, e.code, e.error_subcode, e.message)
      return { ok: false, error: { status: res.status, code: e.code ?? null, mensaje: e.message ?? null } }
    }
    return { ok: true }
  } catch (err) {
    console.error('[WA] código no enviado', err.message)
    return { ok: false, error: { status: 0, code: null, mensaje: err.message } }
  }
}

module.exports = { cuerpoCodigo, enviarCodigoWa, textoCodigo }
