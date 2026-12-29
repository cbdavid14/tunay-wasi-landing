// npx tsx --test scripts/logistica/test/negociacion.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import type { LogisticaCaficultorONE, RondaCotizacion } from '../../../src/one/types'

// config.ts lee import.meta.env, que solo existe en Vite: se empaqueta con el entorno vacío
const { outputFiles } = await build({
  entryPoints: [new URL('../../../src/one/negociacion.ts', import.meta.url).pathname],
  bundle: true, write: false, format: 'esm', define: { 'import.meta.env': '{}' }, logLevel: 'error',
})
const { envioTrato, envioTxt, errorOferta, ponerEnvio, seRecogeYPaga } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`) as typeof import('../../../src/one/negociacion')

const log = (x: Partial<LogisticaCaficultorONE> = {}) => ({ agenciasActivas: { shalom: true }, ...x }) as LogisticaCaficultorONE
const fija = log({ tarifaFijaAgenciaSoles: 15, tarifaFijaDomicilioSoles: 25 })
const movil = (precio: number) => log({
  agenciasActivas: { shalom: true, movil: true }, agenciasMap: { movil: 'Movil Carga' }, agenciasPermiteDomicilio: { movil: true },
  agenciasDetalle: { movil: { id: 'movil', nombre: 'Movil Carga', precioDomicilioSoles: precio } },
})

test('oferta grande con envío gratis por kg: vale a precio de lista, no con descuento', () => {
  const l = log({ agenciasActivas: { olva: true }, gratisAgenciaActivo: true, gratisAgenciaKg: 15, gratisDomicilioActivo: true, gratisDomicilioKg: 30 })
  assert.deepEqual([envioTrato(l, 'agencia', 60, false).estado, envioTrato(l, 'domicilio', 60, false).estado], ['gratis', 'gratis'])
  assert.deepEqual([envioTrato(l, 'agencia', 60, true).estado, envioTrato(l, 'domicilio', 60, true).estado], ['recoger', 'no_disponible'])
  assert.deepEqual(envioTrato(l, 'agencia', 10, false), { estado: 'recoger', costoCents: 0, gratisDesdeKg: 15 })
})
test('oferta de más de 5 kg: se paga al recoger y no hay domicilio', () => {
  assert.deepEqual(envioTrato(fija, 'agencia', 60, true), { estado: 'recoger', costoCents: 0 })
  assert.equal(envioTrato(movil(20), 'domicilio', 60, true).estado, 'no_disponible')
  assert.equal(envioTrato(fija, 'agencia', 5, true).costoCents, 1500)
  assert.equal(envioTrato(log(), 'agencia', 5, true).estado, 'recoger')
  assert.equal(envioTrato(movil(20), 'domicilio', 5, true).costoCents, 2000)
})
const ronda = (kg: number, envio: RondaCotizacion['envio']): RondaCotizacion =>
  ({ ronda: 1, autorRol: 'buyer_b2b', kgSolicitados: kg, precioOfertadoCents: 2000, plazoEntrega: 'x', createdAt: '', envio })
const lim = { listaCents: 2500, disponibleKg: 100, minimoKg: 1 }
test('una oferta no se puede enviar con domicilio y más de 5 kg, salvo una de antes', () => {
  const casa = { modo: 'domicilio' as const, direccion: 'Av. Larco 1' }
  const nueva = ponerEnvio(casa, movil(20), 60, 2000, 2500)
  assert.match(errorOferta({ ...ronda(60, nueva) }, lim), /más de 5 kg el café se recoge en agencia/)
  const vieja = ronda(60, { ...casa, costoCents: 2500, estado: 'tarifa' })
  assert.deepEqual(ponerEnvio(casa, fija, 50, 2000, 2500, vieja), vieja.envio)
  // subir de 3 a 60 kg no arrastra el domicilio
  assert.equal(ponerEnvio(casa, movil(20), 60, 2000, 2500, ronda(3, { ...casa, costoCents: 2000, estado: 'tarifa' })).estado, 'no_disponible')
})
test('textos del envío de una oferta', () => {
  const ag = { modo: 'agencia' as const, agenciaId: 'shalom', costoCents: 0 }
  assert.equal(envioTxt({ ...ag, estado: 'recoger' }), 'Se paga en la agencia al recoger')
  assert.equal(envioTxt({ ...ag, estado: 'coordinar' }), 'Se paga en la agencia al recoger')
  assert.equal(envioTxt({ ...ag, estado: 'gratis', ajustado: true }), 'Gratis, lo incluye el caficultor')
  assert.equal(seRecogeYPaga({ ...ag, estado: 'gratis', ajustado: true }), false)
})
