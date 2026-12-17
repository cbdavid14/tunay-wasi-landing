// Arma el índice con un padrón de prueba y consulta la Lambda contra la carpeta local.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const carpeta = mkdtempSync(join(tmpdir(), 'sunat-ruc-prueba-'))
const salida = join(carpeta, 'indice')
let consultarRuc

before(async () => {
  const filas = [
    'RUC|NOMBRE O RAZÓN SOCIAL|ESTADO DEL CONTRIBUYENTE|CONDICIÓN DE DOMICILIO|UBIGEO|TIPO DE VÍA|NOMBRE DE VÍA|CÓDIGO DE ZONA|TIPO DE ZONA|NÚMERO|INTERIOR|LOTE|DEPARTAMENTO|MANZANA|KILÓMETRO|',
    '20131312955|CAFÉ DEL VALLE ÑAÑA S.A.C.|ACTIVO|HABIDO|150101|AV.|LOS PINOS|URB.|SAN JUAN|123|-|-|402|-|-|',
    '20601234565|EMPRESA BAJA S.A.|BAJA DE OFICIO|NO HABIDO|150122|-|-|-|-|-|-|-|-|-|-|',
    '10467793549|PEREZ QUISPE JUAN|ACTIVO|HABIDO|120101|JR.|AYACUCHO|-|-|50|-|-|-|-|-|',
    ...Array.from({ length: 500 }, (_, i) => `20131${String(i).padStart(6, '0')}|RELLENO ${i}|ACTIVO|HABIDO|-|-|-|-|-|-|-|-|-|-|-|`),
  ]
  writeFileSync(join(carpeta, 'p.txt'), Buffer.from(filas.join('\r\n') + '\r\n', 'latin1'))
  execFileSync('zip', ['-q', '-j', join(carpeta, 'p.zip'), join(carpeta, 'p.txt')])
  const { construirIndice } = await import('../../../scripts/padron-indice/construir.mjs')
  const m = await construirIndice({ zip: join(carpeta, 'p.zip'), salida })
  assert.equal(m.filas, 503)
  process.env.PADRON_DIR = salida
  process.env.ALLOWED_ORIGIN = 'https://alpaso-mvp.web.app'
  ;({ consultarRuc } = await import('../handler.mjs'))
})
after(() => rmSync(carpeta, { recursive: true, force: true }))

const pedir = numero => consultarRuc({ requestContext: { http: { method: 'GET' } }, headers: { origin: 'https://alpaso-mvp.web.app' }, queryStringParameters: { numero } })

test('arma fragmentos por tipo y 3 dígitos', () => {
  assert.ok(existsSync(join(salida, '20/131.txt.gz')))
  assert.ok(existsSync(join(salida, '10/467.txt.gz')))
  assert.ok(existsSync(join(salida, 'manifiesto.json')))
})

test('devuelve razón social, estado, condición y dirección', async () => {
  const r = await pedir('20131312955')
  assert.equal(r.statusCode, 200)
  const b = JSON.parse(r.body)
  assert.equal(b.razonSocial, 'CAFÉ DEL VALLE ÑAÑA S.A.C.')
  assert.equal(b.activo, true)
  assert.equal(b.habido, true)
  assert.equal(b.direccion, 'AV. LOS PINOS NRO. 123 DPTO. 402 URB. SAN JUAN')
  assert.ok(b.actualizado)
  assert.equal(r.headers['Access-Control-Allow-Origin'], 'https://alpaso-mvp.web.app')
})

test('contribuyente de baja: activo false', async () => {
  const b = JSON.parse((await pedir('20601234565')).body)
  assert.equal(b.activo, false)
  assert.equal(b.habido, false)
})

test('persona natural con RUC 10', async () => {
  const b = JSON.parse((await pedir('10467793549')).body)
  assert.equal(b.razonSocial, 'PEREZ QUISPE JUAN')
  assert.equal(b.direccion, 'JR. AYACUCHO NRO. 50')
})

test('RUC válido que no está en el padrón: 404', async () => {
  assert.equal((await pedir('20100070970')).statusCode, 404)
})

test('RUC con dígito verificador malo: 400', async () => {
  assert.equal((await pedir('20131312956')).statusCode, 400)
  assert.equal((await pedir('abc')).statusCode, 400)
})
