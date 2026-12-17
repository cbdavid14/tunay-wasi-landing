'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { cuerpoCodigo, enviarCodigoWa } = require('../codigoWa')

test('sin plantilla manda texto libre', () => {
  const b = cuerpoCodigo('51999888777', 'CAFE-ABCD1234', {})
  assert.equal(b.type, 'text')
  assert.match(b.text.body, /CAFE-ABCD1234/)
})

test('con plantilla manda la de autenticación con el código en cuerpo y botón', () => {
  const b = cuerpoCodigo('51999888777', 'CAFE-ABCD1234', { WHATSAPP_OTP_TEMPLATE: 'codigo_tunaywasi' })
  assert.equal(b.type, 'template')
  assert.equal(b.template.name, 'codigo_tunaywasi')
  assert.equal(b.template.language.code, 'es')
  assert.equal(b.template.components[0].parameters[0].text, 'CAFE-ABCD1234')
  assert.equal(b.template.components[1].sub_type, 'url')
  assert.equal(b.template.components[1].parameters[0].text, 'CAFE-ABCD1234')
})

test('si Meta responde error, devuelve ok false con su código', async () => {
  const fetchFn = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 131047, message: 'Re-engagement message' } }) })
  const r = await enviarCodigoWa('51999888777', 'CAFE-1', { env: { WHATSAPP_PHONE_ID: 'x', WHATSAPP_API_TOKEN: 't' }, fetchFn })
  assert.equal(r.ok, false)
  assert.equal(r.error.code, 131047)
})

test('envío correcto', async () => {
  let enviado
  const fetchFn = async (url, opts) => { enviado = JSON.parse(opts.body); return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'm' }] }) } }
  const r = await enviarCodigoWa('51999888777', 'CAFE-1', { env: { WHATSAPP_PHONE_ID: 'x', WHATSAPP_API_TOKEN: 't', WHATSAPP_OTP_TEMPLATE: 'p' }, fetchFn })
  assert.equal(r.ok, true)
  assert.equal(enviado.type, 'template')
})
