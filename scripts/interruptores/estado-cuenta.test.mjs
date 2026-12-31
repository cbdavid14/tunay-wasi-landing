// Los tres estados de la cuenta (src/one/estadoCuenta.ts) y la firma del contrato (src/one/contratoComprador.ts).
// EstadoCuentaCaficultorTest.kt y F02EstadoEmpresaTest.kt prueban lo mismo en Android.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { avisoEmpresa, borradoresPorEnviar, textoBorradores, estadoCaficultor, estadoEmpresa, filaContrato, filaDocumentos, pasosEmpresa } from '../../src/one/estadoCuenta.ts'
import { CARGOS_FIRMANTE, CONTRATO_VERSION, problemaFirma } from '../../src/one/contratoComprador.ts'

const finca = { nombreFinca: 'Lomas', region: 'Puno', distrito: 'Sandia', altitudMsnm: 1900, variedades: 'Typica' }
const caf = (caficultor, resto = {}) => ({ rol: 'seller', caficultor: { activo: false, ...caficultor }, ...resto })

test('caficultor: sin enviar nada le faltan datos, no está en revisión', () => {
  assert.equal(estadoCaficultor(caf({})), 'INCOMPLETO')
  assert.equal(estadoCaficultor(undefined), 'INCOMPLETO')
})
test('caficultor: con fotos pero sin finca o envíos sigue incompleto', () => {
  const fotos = { estadoKyc: 'PENDING_REVIEW', kycDocs: { selfie: 'priv://x' } }
  assert.equal(estadoCaficultor(caf({}, fotos)), 'INCOMPLETO')
  assert.equal(estadoCaficultor(caf(finca, fotos)), 'INCOMPLETO')
  assert.equal(estadoCaficultor(caf({ ...finca, logistica: { agencias: ['x'] } }, fotos)), 'EN_REVISION')
})
test('caficultor: aprobado y observado', () => {
  assert.equal(estadoCaficultor(caf({}, { estadoKyc: 'ACTIVO' })), 'APROBADO')
  assert.equal(estadoCaficultor(caf({ activo: true })), 'APROBADO')
  assert.equal(estadoCaficultor(caf({ activo: true }, { estadoKyc: 'RECHAZADO' })), 'RECHAZADO')
})

test('aprobado: se le avisa de los borradores que ya puede enviar', () => {
  const lotes = [{ id: 'v', status: 'borrador', tipoCafe: 'verde' }, { id: 't', status: 'borrador', tipoCafe: 'tostado_grano' }, { id: 'a', status: 'borrador', tipo: 'TYPE_C' }, { id: 'p', status: 'activo' }]
  assert.deepEqual(borradoresPorEnviar(lotes, false).map(l => l.id), ['v'])
  assert.deepEqual(borradoresPorEnviar(lotes, true).map(l => l.id), ['v', 't', 'a'])
  assert.match(textoBorradores(1), /^Tienes 1 lote en borrador\. Ábrelo/)
  assert.match(textoBorradores(2), /^Tienes 2 lotes en borrador\. Ábrelos/)
})

const RUC = '20601234565'
const completa = {
  estadoAprobacion: 'PENDING_APPROVAL', ruc: RUC, razonSocial: 'X SAC', docs: { enviadoAt: '2027-01-01' },
  cuentaBancaria: { numeroCuenta: '194' }, contrato: { ruc: RUC, firmadoAt: {} },
}
test('empresa: pasa a revisión solo con los 4 pasos', () => {
  assert.equal(estadoEmpresa(completa), 'EN_REVISION')
  assert.match(avisoEmpresa(completa).titulo, /en revisión/)
  for (const falta of ['ruc', 'docs', 'cuentaBancaria', 'contrato']) {
    const e = { ...completa }; delete e[falta]
    assert.equal(estadoEmpresa(e), 'INCOMPLETO', falta)
    assert.equal(avisoEmpresa(e).titulo, 'Te faltan datos')
  }
  assert.equal(estadoEmpresa(undefined), 'INCOMPLETO')
})
test('empresa: la Ficha RUC del primer pedido cuenta como documentación', () => {
  assert.equal(pasosEmpresa({ fichaRucUrl: 'priv://x' }).docs, true)
})
test('empresa: la firma vale para el RUC con el que se firmó', () => {
  assert.equal(pasosEmpresa({ ...completa, ruc: '20999999999' }).contrato, false)
  assert.equal(filaContrato(completa).texto, 'Firmado')
  assert.equal(filaContrato({ estadoAprobacion: 'APPROVED' }).texto, 'Falta firmar')
})
test('empresa: aprobada, rechazada y suspendida no llevan aviso de pasos', () => {
  for (const [e, r] of [['APPROVED', 'APROBADO'], ['REJECTED', 'RECHAZADO'], ['SUSPENDED', 'RECHAZADO']]) {
    assert.equal(estadoEmpresa({ ...completa, estadoAprobacion: e }), r)
    assert.equal(avisoEmpresa({ estadoAprobacion: e }), null)
  }
  assert.equal(filaDocumentos({}).texto, 'Falta enviar')
  assert.equal(filaDocumentos(completa).texto, 'Enviada')
})

test('firma: nombre completo, DNI de 8, cargo y aceptación', () => {
  const f = { nombre: 'Rosa Quispe', dni: '45678912', cargo: CARGOS_FIRMANTE[0] }
  assert.equal(problemaFirma(f, true), null)
  assert.ok(problemaFirma(f, false))
  assert.ok(problemaFirma({ ...f, nombre: 'Rosa' }, true))
  assert.ok(problemaFirma({ ...f, dni: '4567891' }, true))
  assert.ok(problemaFirma({ ...f, cargo: 'Amigo' }, true))
})
test('la versión y los cargos del contrato son los mismos en las reglas', () => {
  const reglas = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
  assert.ok(reglas.includes(`c.version == '${CONTRATO_VERSION}'`))
  assert.ok(reglas.includes(`c.cargo in [${CARGOS_FIRMANTE.map(c => `'${c}'`).join(', ')}]`))
})
