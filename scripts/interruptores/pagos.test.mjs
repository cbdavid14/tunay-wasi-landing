// Medios de pago por rol (src/one/mediosPagoBase.ts) y el permiso de cobro de la Lambda culqi-pagar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { datosCompletos, datosParaPagar, errorDatoPago, leerPagos, medioValido, mediosPara, pagosDeLaTienda } from '../../src/one/mediosPagoBase.ts'

const YAPE = { numero: '987654321', titular: 'Prueba', topeCents: 50000 }
const BANCO = { banco: 'BCP', cuenta: '191-00000000-0-00', cci: '00219100000000000000', titular: 'Prueba SAC' }
const quien = (rol, extra = {}) => ({ rol, esPiloto: false, culqiListo: true, ...extra })
const listo = (cambios = {}) => leerPagos({ yape: { ...YAPE, ...cambios.yape }, transferencia: { ...BANCO, ...cambios.transferencia }, culqi: cambios.culqi })

test('al empezar: consumidores Yape y transferencia; empresas solo transferencia', () => {
  assert.deepEqual(mediosPara(listo(), quien('b2c')), ['yape', 'transferencia'])
  assert.deepEqual(mediosPara(listo(), quien('b2b')), ['transferencia'])
})

test('sin datos no se muestra ningún medio, aunque esté encendido', () => {
  for (const x of [undefined, null, 'x', [], { yape: 3 }, { yape: { b2c: true }, transferencia: { ...BANCO, cci: '' } }]) {
    assert.deepEqual(mediosPara(leerPagos(x), quien('b2c')), [])
    assert.deepEqual(datosParaPagar(leerPagos(x), 'yape'), [])
  }
  assert.equal(datosCompletos(leerPagos({ yape: { numero: '812', titular: 'X' } }), 'yape'), false)
})

test('cada medio se enciende y se apaga por rol', () => {
  const p = listo({ yape: { b2c: false, b2b: true }, transferencia: { b2b: false } })
  assert.deepEqual(mediosPara(p, quien('b2c')), ['transferencia'])
  assert.deepEqual(mediosPara(p, quien('b2b')), ['yape'])
})

test('Yape respeta el monto máximo; vacío es sin máximo', () => {
  assert.ok(mediosPara(listo(), quien('b2c', { totalCents: 50000 })).includes('yape'))
  assert.ok(!mediosPara(listo(), quien('b2c', { totalCents: 50001 })).includes('yape'))
  assert.ok(mediosPara(listo({ yape: { topeCents: null } }), quien('b2c', { totalCents: 9999999 })).includes('yape'))
})

test('Culqi: apagado al empezar; en piloto solo pilotos; sin llaves, nadie', () => {
  assert.ok(!mediosPara(listo(), quien('b2c', { esPiloto: true })).includes('culqi'))
  const piloto = listo({ culqi: { b2c: true } })
  assert.ok(!mediosPara(piloto, quien('b2c')).includes('culqi'))
  assert.ok(mediosPara(piloto, quien('b2c', { esPiloto: true })).includes('culqi'))
  assert.ok(!mediosPara(piloto, quien('b2b', { esPiloto: true })).includes('culqi'))
  const todos = listo({ culqi: { b2c: true, piloto: false } })
  assert.ok(mediosPara(todos, quien('b2c')).includes('culqi'))
  assert.ok(!mediosPara(todos, quien('b2c', { culqiListo: false })).includes('culqi'))
})

test('un medio apagado se cambia por el primero disponible', () => {
  assert.equal(medioValido(['yape', 'transferencia'], 'transferencia'), 'transferencia')
  assert.equal(medioValido(['transferencia'], 'yape'), 'transferencia')
  assert.equal(medioValido(['yape'], undefined), 'yape')
  assert.equal(medioValido([], 'culqi'), 'transferencia')
})

test('formulario del admin: avisa lo que está mal escrito', () => {
  for (const [c, v] of [['numero', '917 959 370'], ['cci', '002-191-000000000000-00'], ['tope', ''], ['tope', '500.50'], ['cuenta', '191-00000000-0-00'], ['titular', 'X']]) assert.equal(errorDatoPago(c, v), '', `${c} ${v}`)
  for (const [c, v] of [['numero', '817959370'], ['numero', '91795937'], ['cci', '123'], ['tope', '0'], ['tope', '-5'], ['tope', 'abc'], ['tope', '1e5'], ['cuenta', 'abc'], ['titular', ' ']]) assert.notEqual(errorDatoPago(c, v), '', `${c} ${v}`)
})

test('propone los datos de la tienda anterior', () => {
  const p = pagosDeLaTienda({ yape: { phone: '+51987654321', accountName: 'Prueba', qrImageUrl: 'https://res.cloudinary.com/x/qr.jpg' } },
    { accountHolder: 'Prueba SAC', banks: [{ name: 'BCP', accountNumber: '191-00000000-0-00', cci: '002-191-0000000000000-0' }] })
  assert.equal(p.yape.numero, '987654321')
  assert.equal(p.transferencia.cci, '00219100000000000000')
  assert.ok(datosCompletos({ ...leerPagos(null), ...p }, 'yape') && datosCompletos({ ...leerPagos(null), ...p }, 'transferencia'))
  assert.equal(pagosDeLaTienda(undefined, undefined).yape.numero, '')
})

test('la Lambda de Culqi cobra solo donde la web muestra la tarjeta', () => {
  const fuente = readFileSync(new URL('../../lambda/culqi-pagar/handler.js', import.meta.url), 'utf8')
  const culqiEncendido = new Function(`${fuente.match(/function culqiEncendido[\s\S]*?\n}\n/)[0]}; return culqiEncendido`)()
  for (const culqi of [undefined, {}, { b2c: true }, { b2c: true, piloto: false }, { b2b: true, piloto: false }, { b2c: true, b2b: true, piloto: true }, { b2c: 'true', piloto: false }])
    for (const rol of ['b2c', 'b2b']) for (const esPiloto of [false, true]) {
      const acceso = { estado: 'APROBADO', piloto: esPiloto }
      assert.equal(culqiEncendido({ culqi }, acceso, rol), mediosPara(listo({ culqi }), quien(rol, { esPiloto })).includes('culqi'), JSON.stringify({ culqi, rol, esPiloto }))
    }
  assert.equal(culqiEncendido({ culqi: { b2c: true } }, { estado: 'RECHAZADO', piloto: true }, 'b2c'), false)
  assert.equal(culqiEncendido(undefined, undefined, 'b2c'), false)
})
