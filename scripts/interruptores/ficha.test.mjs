// «Mi Finca» y la ficha pública del caficultor (src/one/ficha.ts). FichaFincaTest.kt prueba lo mismo en Android.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leerFinca, camposFinca, faltaParaPublicar, fichaPublica, fichasIguales, destacados, aniosCultivando } from '../../src/one/ficha.ts'

const FOTO = 'https://res.cloudinary.com/demo/image/upload/v1/publico-qa/a.jpg'
const completo = (caficultor = {}, resto = {}) => ({
  rol: 'seller', nombre: 'Pedro Huanca', telefono: '999', dni: '12345678', ...resto,
  caficultor: {
    activo: true, dni: '12345678', cci: '002', nombreFinca: 'Lomas Altas', region: 'Puno', provincia: 'Sandia', distrito: 'Sandia',
    altitudMsnm: 1950, hectareas: 4, cultivaDesde: 2010, variedades: 'Typica, Caturra', proceso: 'Honey, Natural', ...caficultor,
  },
})

test('la ficha nunca lleva datos personales', () => {
  const f = fichaPublica('u1', completo())
  assert.equal(f.visible, true)
  assert.deepEqual(f.variedades, ['Typica', 'Caturra'])
  assert.doesNotMatch(JSON.stringify(f), /12345678|999|002|dni|cci|telefono/)
})

test('sin aprobación no hay ficha', () => {
  assert.equal(fichaPublica('u1', completo({ activo: false })), null)
  assert.equal(fichaPublica('u1', completo({}, { rol: 'buyer_b2c' })), null)
  assert.equal(fichaPublica('u1', undefined), null)
})

test('oculta o incompleta: no publica ningún dato de la finca', () => {
  for (const c of [{ perfilVisible: false }, { altitudMsnm: 0 }, { variedades: '' }, { nombreFinca: ' ' }, { distrito: '' }]) {
    assert.deepEqual(fichaPublica('u1', completo(c)), { uid: 'u1', nombre: 'Pedro Huanca', visible: false, certsVerificadas: [] })
  }
})

test('dice qué falta', () => {
  assert.deepEqual(faltaParaPublicar(leerFinca({})), ['el nombre de la finca', 'la ubicación', 'la altitud', 'una variedad'])
  assert.deepEqual(faltaParaPublicar(leerFinca(completo())), [])
})

test('lee lo que guardaba la app anterior', () => {
  const d = leerFinca({
    tiendaDescripcion: 'Tercera generación', tiendaHistoria: 'Mi abuelo sembró', tiendaPortadaUrl: FOTO,
    certificaciones: ['UTZ', { nombre: 'Orgánico', url: 'https://x' }],
    finca: { nombre: 'El Sol', departamento: 'Cusco', provincia: 'Calca', distrito: 'Pisac', altitudMin: 1500, altitudMax: 1800, hectareas: 2, variedades: ['Geisha', 'Gesha'], procesos: ['Lavado'] },
  })
  assert.equal(d.region, 'Cusco'); assert.equal(d.altitudMsnm, 1650); assert.equal(d.frase, 'Tercera generación')
  assert.deepEqual(d.variedades, ['Gesha']); assert.deepEqual(d.procesos, ['Lavado']); assert.equal(d.portadaUrl, FOTO)
  assert.deepEqual(d.certificaciones, [{ nombre: 'UTZ', url: '' }, { nombre: 'Orgánico', url: 'https://x' }])
})

test('lo que se borra no vuelve desde los campos anteriores', () => {
  const d = leerFinca(completo({ perfilVisible: true, frase: '', certificaciones: [], certificacion: 'utz' }, { tiendaDescripcion: 'Vieja', certificaciones: ['UTZ'], foto: FOTO }))
  assert.equal(d.frase, ''); assert.equal(d.foto, ''); assert.deepEqual(d.certificaciones, [])
})

test('guardar y volver a leer da lo mismo', () => {
  const d = leerFinca(completo({ frase: 'Hola', fotosFinca: [FOTO], certificaciones: [{ nombre: 'UTZ', url: FOTO }] }))
  const caficultor = Object.fromEntries(Object.entries(camposFinca(d)).map(([k, v]) => [k.replace('caficultor.', ''), v]))
  assert.deepEqual(leerFinca({ caficultor }), d)
})

test('solo fotos de la plataforma y certificaciones que siguen en Mi Finca', () => {
  const f = fichaPublica('u1', completo({ portadaUrl: 'https://otro.com/a.jpg', fotosFinca: [FOTO, 'http://x'], certificaciones: [{ nombre: 'UTZ', url: FOTO }] }), ['UTZ', 'Orgánico'])
  assert.equal(f.portadaUrl, ''); assert.deepEqual(f.fotos, [FOTO]); assert.deepEqual(f.certsVerificadas, ['UTZ'])
})

test('el puntaje solo sale si hay reseñas', () => {
  assert.equal('scoreConfianza' in fichaPublica('u1', completo({ scoreConfianza: 5, totalCalificaciones: 0 })), false)
  assert.equal(fichaPublica('u1', completo({ scoreConfianza: 4.5, totalCalificaciones: 2 })).scoreConfianza, 4.5)
})

test('destacados: con lote en venta, mejor calificados primero y máximo seis', () => {
  const f = (uid, scoreConfianza, totalCalificaciones, visible = true) => ({ uid, nombre: uid, visible, certsVerificadas: [], scoreConfianza, totalCalificaciones })
  const lotes = { a: 1, b: 2, c: 1, d: 1 }
  assert.deepEqual(destacados([f('a'), f('b', 4.5, 2), f('c', 4.5, 9), f('d', 5, 1, false), f('sin', 5, 9)], u => lotes[u] ?? 0).map(x => x.uid), ['c', 'b', 'a'])
  assert.equal(destacados(Array.from({ length: 9 }, (_, i) => f(`x${i}`)), () => 1).length, 6)
})

test('años y comparación', () => {
  assert.equal(aniosCultivando({ cultivaDesde: 2010 }, 2026), 16)
  assert.equal(aniosCultivando({}, 2026), 0)
  assert.equal(fichasIguales({ a: 1, b: [2] }, { b: [2], a: 1 }), true)
  assert.equal(fichasIguales({ a: 1 }, undefined), false)
})
