// npx tsx --test scripts/logistica/test/envio.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { agenciaAutomatica, agenciaDomicilio, avisoDomicilio, cafeDe, calcularEnvio as calcular, claveRecojo, gratisDe, errorQuienRecoge, kgDePresentacion, quienRecogeTxt, textoEnvioPedido } from '../../../src/one/envio'
import type { CotizacionFlete, KgCafe } from '../../../src/one/envio'
import type { LogisticaCaficultorONE, PedidoONE } from '../../../src/one/types'

// Un número son kg de café tostado
const calcularEnvio = (l: Parameters<typeof calcular>[0], modo: 'agencia' | 'domicilio', kg: number | KgCafe, ...r: [(CotizacionFlete | null)?, string?]) =>
  calcular(l, modo, typeof kg === 'number' ? { tostado: kg, verde: 0 } : kg, ...r)
const log = (x: Partial<LogisticaCaficultorONE> = {}) => ({ agenciasActivas: { shalom: true }, ...x }) as LogisticaCaficultorONE
const fija = log({ tarifaFijaAgenciaSoles: 15, tarifaFijaDomicilioSoles: 25 })

test('hasta 5 kg se cobra la tarifa fija; desde ahí se paga al recoger', () => {
  assert.deepEqual([0.25, 1, 5].map(kg => calcularEnvio(fija, 'agencia', kg).costoCents), [1500, 1500, 1500])
  for (const kg of [5.25, 30, 60]) assert.deepEqual(calcularEnvio(fija, 'agencia', kg), { estado: 'recoger', costoCents: 0 })
})
test('sumar bolsas hasta 5 kg justos no pasa el límite', () => {
  const kg = kgDePresentacion('250g', 20)
  assert.equal(kg, 5)
  assert.equal(calcularEnvio(fija, 'agencia', 0.1 * 3 + 4.7).estado, 'tarifa')
})
test('el envío gratis vale desde sus kg, sin máximo', () => {
  const g = log({ agenciasActivas: { olva: true }, gratisAgenciaActivo: true, gratisAgenciaKg: 3, gratisDomicilioActivo: true, gratisDomicilioKg: 5 })
  assert.equal(calcularEnvio(g, 'agencia', 3).estado, 'gratis')
  assert.equal(calcularEnvio(g, 'domicilio', 5).estado, 'gratis')
  for (const modo of ['agencia', 'domicilio'] as const) assert.deepEqual([calcularEnvio(g, modo, 60).estado, calcularEnvio(g, modo, 60).costoCents], ['gratis', 0])
})
test('gratis desde 15 kg: 2 kg paga tarifa, 10 kg paga al recoger o el domicilio de Olva, 15 kg gratis', () => {
  const l = log({ agenciasActivas: { olva: true }, gratisAgenciaActivo: true, gratisAgenciaKg: 15, gratisDomicilioActivo: true, gratisDomicilioKg: 15, tarifaFijaAgenciaSoles: 15 })
  const ve = (modo: 'agencia' | 'domicilio', kg: number) => { const e = calcularEnvio(l, modo, kg); return [e.estado, e.costoCents, e.gratisDesdeKg] }
  assert.deepEqual(ve('agencia', 2), ['tarifa', 1500, 15])
  assert.deepEqual(ve('agencia', 10), ['recoger', 0, 15])
  assert.deepEqual(ve('domicilio', 10), ['coordinar', 0, 15])
  assert.deepEqual([ve('agencia', 15)[0], ve('domicilio', 15)[0]], ['gratis', 'gratis'])
  // Olva no llega a ese destino y no hay otra agencia: gratis o no, no se ofrece
  assert.equal(calcularEnvio(l, 'domicilio', 20, { id: 'c', kg: 20, destinoUbigeo: '150122', agencias: {}, domicilio: { estado: 'sin_cobertura' } }).estado, 'no_disponible')
})
test('gratis a agencia: solo la más barata que llega; las demás las paga el comprador', () => {
  const l = log({ agenciasActivas: { shalom: true, olva: true, movil: true }, gratisAgenciaActivo: true, gratisAgenciaKg: 3 })
  const c = (kg: number, a: CotizacionFlete['agencias']): CotizacionFlete => ({ id: 'c', kg, destinoUbigeo: '150122', agencias: a, domicilio: null })
  const grande = c(500, { shalom: { estado: 'precio', precioCents: 60000 }, olva: { estado: 'precio', precioCents: 151300 }, movil: { estado: 'similar', precioCents: 60000 } })
  const ve = (kg: number, cot: CotizacionFlete | null | undefined, id: string) => { const e = calcularEnvio(l, 'agencia', kg, cot, id); return [e.estado, e.costoCents, e.referencialCents, e.gratisDesdeKg] }
  assert.deepEqual(ve(500, grande, 'shalom'), ['gratis', 0, undefined, 3])
  assert.deepEqual(ve(500, grande, 'olva'), ['recoger', 0, 151300, undefined])
  assert.deepEqual(ve(500, grande, 'movil'), ['recoger', 0, 60000, undefined])
  assert.deepEqual(ve(4, c(4, { shalom: { estado: 'precio', precioCents: 1700, cobrarCents: 1900 }, olva: { estado: 'precio', precioCents: 1800, cobrarCents: 2000 } }), 'olva'), ['cotizado', 2000, undefined, undefined])
  // Shalom no llega: gratis por Olva. Sin precios, por cualquiera
  assert.equal(ve(500, c(500, { shalom: { estado: 'sin_cobertura' }, olva: { estado: 'precio', precioCents: 151300 } }), 'olva')[0], 'gratis')
  for (const x of [null, undefined]) assert.equal(ve(500, x, 'movil')[0], 'gratis')
})
test('sin configurar agencias, el recojo queda a coordinar y no hay domicilio', () => {
  assert.equal(calcularEnvio(log(), 'agencia', 1).estado, 'coordinar')
  for (const l of [null, undefined, log({ agenciasActivas: { shalom: false } })]) {
    assert.equal(calcularEnvio(l, 'agencia', 60).estado, 'coordinar')
    assert.equal(calcularEnvio(l, 'domicilio', 1).estado, 'no_disponible')
  }
})

// ── Domicilio: siempre con agencia y precio ──
const movil = (precio?: number, x: Partial<LogisticaCaficultorONE> = {}) => log({
  agenciasActivas: { shalom: true, movil: true }, agenciasMap: { movil: 'Movil Carga' }, agenciasPermiteDomicilio: { movil: true },
  agenciasDetalle: { movil: { id: 'movil', nombre: 'Movil Carga', ...(precio ? { precioDomicilioSoles: precio } : {}) } }, ...x,
})
test('una agencia propia lleva a domicilio al precio que puso el caficultor', () => {
  assert.deepEqual(calcularEnvio(movil(20), 'domicilio', 2, null), { estado: 'tarifa', costoCents: 2000 })
  assert.equal(calcularEnvio(movil(20), 'domicilio', 6, null).estado, 'no_disponible')
  assert.equal(calcularEnvio(movil(), 'domicilio', 2, null).estado, 'no_disponible')
  assert.equal(calcularEnvio(movil(20, { tarifaFijaDomicilioSoles: 25 }), 'domicilio', 2, null).costoCents, 2500)
  assert.equal(calcularEnvio(movil(20, { gratisDomicilioActivo: true, gratisDomicilioKg: 2 }), 'domicilio', 2, null).estado, 'gratis')
})
test('sin agencia que lleve a domicilio, ni la tarifa fija ni el envío gratis lo ofrecen', () => {
  assert.equal(calcularEnvio(log({ tarifaFijaDomicilioSoles: 25, gratisDomicilioActivo: true, gratisDomicilioKg: 1 }), 'domicilio', 2, null).estado, 'no_disponible')
})
test('la agencia propia entra si Olva no llega o no responde', () => {
  const l = movil(20, { agenciasActivas: { olva: true, movil: true } })
  assert.equal(agenciaDomicilio(l)?.id, 'olva')
  assert.equal(agenciaDomicilio(l, cot())?.id, 'olva')
  for (const c of [cot({ domicilio: { estado: 'sin_cobertura' } }), cot({ domicilio: { estado: 'sin_precio' } }), null]) {
    assert.equal(agenciaDomicilio(l, c)?.id, 'movil'); assert.equal(calcularEnvio(l, 'domicilio', 2, c).costoCents, 2000)
  }
})

// ── Quién recoge y clave ──
test('quién recoge: datos completos y texto', () => {
  const q = { nombre: 'Lucía Ramos', dni: '45678912', telefono: '987000222' }
  assert.equal(errorQuienRecoge(q), '')
  for (const x of [{ nombre: 'Lucía' }, { dni: '123' }, { telefono: '14445555' }]) assert.notEqual(errorQuienRecoge({ ...q, ...x }), '')
  assert.equal(quienRecogeTxt({ quienRecoge: q } as PedidoONE), 'Lucía Ramos · DNI 45678912 · 987000222')
  assert.equal(quienRecogeTxt({ negocioTelefono: '987000111', comprador: { nombre: 'Juan', apellidos: 'Pérez', tipoDocumento: 'CE', documento: 'A12345', telefono: '' } } as unknown as PedidoONE), 'Juan Pérez · CE A12345 · 987000111')
  assert.equal(quienRecogeTxt({} as PedidoONE), null)
})
test('clave de recojo por caficultor', () => {
  const p = { enviosCaficultor: { a: { claveRecojo: '7291' } } } as unknown as PedidoONE
  assert.deepEqual([claveRecojo(p), claveRecojo(p, 'a'), claveRecojo(p, 'b'), claveRecojo({} as PedidoONE)], ['7291', '7291', undefined, undefined])
})
test('Shalom y Olva son automáticas; las demás no', () => {
  assert.deepEqual([agenciaAutomatica({ id: 'olva_courier' })?.aDomicilio, agenciaAutomatica({ id: 'otra-1', nombre: 'Shalom Empresarial' })?.aDomicilio], [true, false])
  assert.equal(agenciaAutomatica({ id: 'movil_bus', nombre: 'Movil Carga' }), undefined)
})
test('texto del envío en un pedido creado', () => {
  assert.equal(textoEnvioPedido([{ gratis: false, pagoAlRecoger: true }]), 'Se paga al recoger')
  assert.equal(textoEnvioPedido([{ gratis: false }]), 'A coordinar con el productor')
  assert.equal(textoEnvioPedido([{ gratis: true }]), 'Gratis')
  assert.equal(textoEnvioPedido([]), 'Gratis')
})

// ── Precio consultado (lambda/cotizar-flete) ──
const cot = (x: Partial<CotizacionFlete> = {}): CotizacionFlete => ({ id: 'c1', kg: 4, destinoUbigeo: '150122', agencias: {
  shalom: { estado: 'precio', precioCents: 1700, cobrarCents: 1900 }, olva: { estado: 'precio', precioCents: 1800, cobrarCents: 2000 }, movil_carga: { estado: 'similar', precioCents: 1700 },
}, domicilio: { estado: 'precio', precioCents: 3000, cobrarCents: 3200 }, ...x })
const tres = log({ agenciasActivas: { shalom: true, olva: true, movil_carga: true } })

test('hasta 5 kg cobra el precio consultado; una agencia sin precio en línea se paga al recoger', () => {
  assert.deepEqual(['shalom', 'olva'].map(id => calcularEnvio(tres, 'agencia', 4, cot(), id).costoCents), [1900, 2000])
  assert.deepEqual(calcularEnvio(tres, 'domicilio', 4, cot()).costoCents, 3200)
  const m = calcularEnvio(tres, 'agencia', 4, cot(), 'movil_carga')
  assert.deepEqual([m.estado, m.costoCents, m.referencialCents, m.similar], ['recoger', 0, 1700, true])
})
test('la tarifa fija y el envío gratis mandan sobre el precio consultado', () => {
  assert.equal(calcularEnvio(fija, 'agencia', 4, cot(), 'shalom').costoCents, 1500)
  assert.equal(calcularEnvio(log({ gratisAgenciaActivo: true, gratisAgenciaKg: 4 }), 'agencia', 4, cot(), 'shalom').estado, 'gratis')
})
test('más de 5 kg: precio aproximado que no se cobra', () => {
  const e = calcularEnvio(tres, 'agencia', 60, cot({ kg: 60, agencias: { shalom: { estado: 'precio', precioCents: 6600 } }, domicilio: null }), 'shalom')
  assert.deepEqual([e.estado, e.costoCents, e.referencialCents], ['recoger', 0, 6600])
})
test('domicilio por Olva: se cobra el precio real hasta 15 kg, con más se recoge en agencia', () => {
  const c = (kg: number) => cot({ kg, agencias: { olva: { estado: 'precio', precioCents: 4000 } } })
  for (const kg of [5.25, 8, 15]) assert.deepEqual(calcularEnvio(tres, 'domicilio', kg, c(kg)), { estado: 'cotizado', costoCents: 3200 })
  assert.deepEqual([calcularEnvio(tres, 'agencia', 8, c(8), 'olva').estado, calcularEnvio(tres, 'agencia', 8, c(8), 'olva').costoCents], ['recoger', 0])
  assert.equal(calcularEnvio(tres, 'domicilio', 15.25, c(15.25)).estado, 'no_disponible')
  assert.equal(calcularEnvio(tres, 'domicilio', 8, null).estado, 'no_disponible')
  assert.equal(calcularEnvio(tres, 'domicilio', 8, cot({ domicilio: { estado: 'sin_precio' } })).estado, 'no_disponible')
  assert.equal(calcularEnvio(log(), 'domicilio', 8, c(8)).estado, 'no_disponible')   // sin Olva
})
test('el carrito avisa que también hay entrega a domicilio', () => {
  assert.match(avisoDomicilio(tres, { tostado: 15, verde: 0 }), /También a domicilio/)
  assert.match(avisoDomicilio(tres, { tostado: 10, verde: 6 }), /más de 15 kg se recoge en agencia/)
  for (const l of [log(), null, undefined]) assert.equal(avisoDomicilio(l, { tostado: 3, verde: 0 }), '')
})
test('si no llega no se ofrece; si no respondió, se paga al recoger y no hay domicilio', () => {
  const c = cot({ agencias: { shalom: { estado: 'sin_cobertura' }, olva: { estado: 'sin_precio' } }, domicilio: { estado: 'sin_cobertura' } })
  assert.equal(calcularEnvio(tres, 'agencia', 4, c, 'shalom').estado, 'no_disponible')
  assert.equal(calcularEnvio(tres, 'agencia', 60, c, 'shalom').estado, 'no_disponible')
  assert.equal(calcularEnvio(tres, 'agencia', 4, c, 'olva').estado, 'recoger')
  assert.equal(calcularEnvio(tres, 'agencia', 4, null, 'olva').estado, 'recoger')
  assert.equal(calcularEnvio(tres, 'agencia', 4, undefined, 'olva').estado, 'coordinar')
  assert.equal(calcularEnvio(log({ agenciasActivas: { olva: true }, agenciasPermiteDomicilio: {} }), 'domicilio', 4, c).estado, 'no_disponible')
  assert.equal(calcularEnvio(log({ agenciasActivas: { olva: true }, agenciasPermiteDomicilio: {} }), 'domicilio', 4, null).estado, 'no_disponible')
  assert.equal(calcularEnvio(log({ agenciasActivas: { olva: true } }), 'domicilio', 4).estado, 'coordinar')
  assert.equal(calcularEnvio(log({ agenciasPermiteDomicilio: {} }), 'domicilio', 4, null).estado, 'no_disponible')
})

// ── Envío gratis por tipo de café ──
const porCafe = log({ gratisTostadoActivo: true, gratisTostadoKg: 3, gratisVerdeActivo: true, gratisVerdeKg: 10, gratisAgenciaActivo: true, gratisAgenciaKg: 10 })
const kg = (tostado: number, verde: number): KgCafe => ({ tostado, verde })
test('cada café tiene sus kg: 3 de tostado son gratis, 3 de verde no', () => {
  assert.equal(calcularEnvio(porCafe, 'agencia', kg(3, 0)).estado, 'gratis')
  const v = calcularEnvio(porCafe, 'agencia', kg(0, 3), cot(), 'shalom')
  assert.deepEqual([v.estado, v.costoCents, v.gratisDesdeKg, v.faltaKg, v.gratisCafe], ['cotizado', 1900, 10, 7, undefined])
  assert.equal(calcularEnvio(porCafe, 'agencia', kg(0, 10)).estado, 'gratis')
})
test('con los dos cafés basta con que uno llegue; si no, se muestra el que está más cerca', () => {
  assert.equal(calcularEnvio(porCafe, 'agencia', kg(3, 2)).estado, 'gratis')
  const e = calcularEnvio(porCafe, 'agencia', kg(1, 4), cot({ kg: 5 }), 'shalom')
  assert.deepEqual([e.estado, e.gratisDesdeKg, e.faltaKg, e.gratisCafe], ['cotizado', 3, 2, 'tostado'])
  // 2 + 9 kg pasan de 5 y ninguno llega: se paga al recoger, aunque sumen 11
  assert.equal(calcularEnvio(porCafe, 'agencia', kg(2, 9), cot({ kg: 11 }), 'shalom').estado, 'recoger')
})
test('un café apagado no aplica', () => {
  const l = log({ gratisTostadoActivo: true, gratisTostadoKg: 3, gratisVerdeActivo: false, gratisVerdeKg: 10 })
  assert.deepEqual(calcularEnvio(l, 'agencia', kg(0, 60)), { estado: 'recoger', costoCents: 0 })
})
test('quien guardó un solo número lo conserva para los dos cafés', () => {
  const l = log({ gratisAgenciaActivo: true, gratisAgenciaKg: 5 })
  assert.deepEqual([calcularEnvio(l, 'agencia', kg(0, 5)).estado, calcularEnvio(l, 'agencia', kg(5, 0)).estado, gratisDe(l, 'verde').kg], ['gratis', 'gratis', 5])
})
test('tipo de café de un lote', () => {
  assert.deepEqual([{ tipoCafe: 'verde_grano' }, { tipoCafe: 'cafe_verde' }, { presentacion: 'verde' }, { tipoCafe: 'tostado_molido' }, {}, null].map(cafeDe), ['verde', 'verde', 'verde', 'tostado', 'tostado', 'tostado'])
})
test('sumar fracciones llega justo a los kg del envío gratis', () => assert.equal(calcularEnvio(porCafe, 'agencia', 0.1 * 3 + 2.7).estado, 'gratis'))
