'use strict'
const test = require('node:test')
const assert = require('node:assert')
const { rutaParaSubir, rutaParaVer } = require('../rutas')
const { cuenta, firmar, permisoDeSubida, enlaceTemporal } = require('../cloudinary')

const ana = { uid: 'ana' }, beto = { uid: 'beto' }, eva = { uid: 'eva', email: 'eva@gmail.com', email_verified: true }
const admin = { uid: 'x', email: 'tunaywasi@gmail.com', email_verified: true }

test('cada persona sube solo lo suyo', () => {
  assert.strictEqual(rutaParaSubir(ana, 'kyc', ['ana'], 'f').ruta, 'kyc/ana/f')
  assert.strictEqual(rutaParaSubir(ana, 'kyc', ['beto'], 'f').error, 403)
  assert.strictEqual(rutaParaSubir(admin, 'kyc', ['ana'], 'f').error, 403)
  assert.strictEqual(rutaParaSubir(beto, 'pedidos', ['ana', 'beto'], 'f').ruta, 'privado/pedidos/ana/beto/f')
  assert.strictEqual(rutaParaSubir(eva, 'pedidos', ['ana', 'beto'], 'f').error, 403)
})
test('la constancia de pago la sube solo el admin', () => {
  assert.ok(rutaParaSubir(admin, 'constancias', ['ana'], 'f').ruta)
  assert.strictEqual(rutaParaSubir(ana, 'constancias', ['ana'], 'f').error, 403)
})
test('el DNI no admite PDF y los demás sí', () => {
  assert.ok(!rutaParaSubir(ana, 'kyc', ['ana'], 'f').formatos.includes('pdf'))
  assert.ok(rutaParaSubir(ana, 'vouchers', ['ana'], 'f').formatos.includes('pdf'))
})
test('solo ven el archivo sus dueños y el admin', () => {
  for (const t of [ana, admin]) assert.deepStrictEqual(rutaParaVer(t, 'kyc/ana/1_a.jpg'), { publicId: 'kyc/ana/1_a', formato: 'jpg' })
  assert.strictEqual(rutaParaVer(eva, 'kyc/ana/1_a.jpg').error, 403)
  for (const t of [ana, beto]) assert.ok(rutaParaVer(t, 'privado/pedidos/ana/beto/1.pdf').publicId)
  assert.strictEqual(rutaParaVer(eva, 'privado/pedidos/ana/beto/1.pdf').error, 403)
})
test('correo de admin sin verificar o parecido no es admin', () => {
  for (const t of [{ ...admin, email_verified: false }, { ...admin, email: 'a@tunaywasi.pe' }, { ...admin, email: 'a@tunaywasi.com' }, { ...admin, email: 'tunaywasi@gmail.com.pe' }])
    assert.strictEqual(rutaParaVer(t, 'kyc/ana/1.jpg').error, 403)
})
test('rutas raras se rechazan', () => {
  for (const r of [undefined, 5, '', 'kyc/ana', 'kyc/ana/../beto/1.jpg', 'kyc/ana/x/1.jpg', 'otra/ana/1.jpg', 'kyc/ana/1.pdf', 'kyc/ana/1.jpg&type=upload', 'kyc/beto/ana/1.jpg', '/kyc/ana/1.jpg'])
    assert.strictEqual(rutaParaVer(ana, r).error, 400, String(r))
  for (const [c, ids] of [['toString', ['ana']], ['kyc', 'ana'], ['kyc', []], ['kyc', ['ana', 'beto']], ['kyc', ['ana/..']], ['pedidos', ['ana']]])
    assert.strictEqual(rutaParaSubir(ana, c, ids, 'f').error, 400, c)
})
test('la firma es la que documenta Cloudinary', () => {
  // Ejemplo de cloudinary.com/documentation/authentication_signatures
  assert.strictEqual(firmar({ public_id: 'sample_image', timestamp: '1315060510', eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop' }, 'abcd'), 'bfd09f95f331f558cbd1320e67aa8d488770583e')
})
test('el archivo queda privado, no reemplaza a otro y el enlace vence', () => {
  const c = cuenta({ CLOUDINARY_CLOUD_NAME: 'n', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 'secreto', CARPETA_RAIZ: 'qa' })
  const p = permisoDeSubida(c, 'kyc/ana/1', ['jpg'], 1000)
  assert.deepStrictEqual([p.campos.type, p.campos.overwrite, p.campos.public_id], ['authenticated', 'false', 'qa/kyc/ana/1'])
  const u = new URL(enlaceTemporal(c, 'kyc/ana/1', 'jpg', 1000, 300))
  assert.deepStrictEqual([u.pathname, u.searchParams.get('expires_at'), u.searchParams.get('type')], ['/v1_1/n/image/download', '1300', 'authenticated'])
  assert.ok(!JSON.stringify(p).includes('secreto') && !u.href.includes('secreto'))
  assert.throws(() => cuenta({ CLOUDINARY_CLOUD_NAME: 'n' }))
})
