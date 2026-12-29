import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  esRucValido, normalizarCelular, nombreCoincide, dniEnTexto,
  motivosDeDatos, motivosDePadron, motivosDeFotos, decidir, armarPasos, permiteOmitirRostro, estadoDeCobro,
  motivosDeHabilitacion, decidirHabilitacion, rucAConsultar,
} from '../reglas.mjs'
import { enlacePrivado, urlPermitida, evaluarCaras } from '../fotos.mjs'

// RUC 10 ficticio con dígito verificador correcto para el DNI 12345678
const RUC10 = [...'0123456789'].map(d => `1012345678${d}`).find(esRucValido)
const perfil = (caficultor = {}, extra = {}) => ({
  nombre: 'Ana Quispe Rojas', fotoDniUrl: 'a', fotoSelfieUrl: 'b',
  caficultor: { region: 'Cajamarca', distrito: 'Jaén', dni: '12345678', tipoRegistroCaficultor: 'SOLO_DNI', cci: '0021-910012345678-25'.replace(/-/g, '') + '12', ...caficultor },
  ...extra,
})
const ctx = { duenoDni: 'u1', duenoRuc: 'u1' }
const fotos = (extra = {}) => ({
  mismaImagen: false, similitud: 99, rostrosEnSelfie: 2,
  lineasDni: ['REPÚBLICA DEL PERÚ', 'CUI 12345678-9', 'QUISPE', 'ROJAS', 'ANA'], ...extra,
})

test('un perfil completo no tiene motivos', () => {
  assert.deepEqual(motivosDeDatos('u1', perfil(), ctx), [])
  assert.deepEqual(motivosDeFotos(perfil(), fotos()), [])
})

test('formatos', () => {
  assert.equal(esRucValido('20131312955'), true)
  assert.equal(esRucValido('20131312954'), false)
  assert.equal(normalizarCelular('+51 987 654 321'), '987654321')
  assert.equal(normalizarCelular('12345'), null)
  assert.equal(nombreCoincide('José Ñahui', 'ÑAHUI JOSE'), true)
  assert.equal(nombreCoincide('Ana Quispe', 'ANA TORRES'), false)
  assert.equal(dniEnTexto('12345678', ['CUI 12345678-9']), true)
  assert.equal(dniEnTexto('12345678', ['9123456780']), false)
})

test('datos: DNI ajeno, repetidos y fotos ausentes', () => {
  const m = motivosDeDatos('u1', perfil({}, { fotoSelfieUrl: '' }), { duenoDni: 'otro', dniRepetido: true })
  assert.deepEqual(m, ['DNI_SIN_RESERVA', 'DNI_REPETIDO', 'FOTOS_AUSENTES'])
})

test('cooperativa siempre pasa a revisión manual', () => {
  const p = perfil({ tipoRegistroCaficultor: 'COOPERATIVA', rucCooperativa: '20131312955' })
  assert.deepEqual(motivosDeDatos('u1', p, ctx), ['COOPERATIVA_REVISION_MANUAL'])
})

test('el CCI no decide el alta; se informa para el cobro', () => {
  for (const extra of [{ cci: '' }, { cci: '123' }, { numeroYape: 'abc' }])
    assert.deepEqual(motivosDeDatos('u1', perfil(extra), ctx), [])
  const cobro = (extra, repetido) => estadoDeCobro(perfil(extra), repetido)
  assert.equal(cobro({ cci: '002 19100 123456789 25' }).estado, 'REVISAR')   // 19 dígitos
  assert.equal(cobro({ cci: '0'.repeat(20) }).estado, 'CUMPLE')
  assert.deepEqual(cobro({ cci: '' }), { id: 'COBRO', estado: 'SIN_REGISTRAR', motivos: [] })
  assert.deepEqual(cobro({ cci: '0'.repeat(20) }, true).motivos, ['CCI_REPETIDO'])
})

test('alta solo con DNI: sin modalidad o con RUC guardado no se pide ni se mira el RUC', () => {
  assert.deepEqual(motivosDeDatos('u1', perfil({ tipoRegistroCaficultor: undefined }), ctx), [])
  assert.deepEqual(motivosDeDatos('u1', perfil({ tipoRegistroCaficultor: 'RUC_PROPIO', ruc: '123' }), ctx), [])
  assert.equal(rucAConsultar(perfil({ tipoRegistroCaficultor: 'RUC_PROPIO', ruc: RUC10 })), null)
})

test('habilitación de tostado: el job revisa el RUC y nunca aprueba', () => {
  const hab = (ruc = RUC10, extra = {}) => perfil({ tostadoValidationStatus: 'PENDING_REVIEW', habilitacionTostado: { ruc, razonSocial: 'Ana Quispe Rojas' } }, { estadoKyc: 'ACTIVO', ...extra })
  const p = hab()
  assert.equal(rucAConsultar(p), RUC10)
  assert.deepEqual(motivosDeHabilitacion('u1', p, {}), [])
  assert.deepEqual(decidirHabilitacion([]), { resultado: 'RUC_OK' })

  const fila = (estado, condicion, nombre = 'QUISPE ROJAS ANA') => new Map([[RUC10, { nombre, estado, condicion }]])
  assert.deepEqual(motivosDePadron(p, fila('ACTIVO', 'HABIDO')), [])
  assert.deepEqual(motivosDePadron(p, fila('BAJA DE OFICIO', 'NO HABIDO', 'OTRA PERSONA')),
    ['RUC_NO_ACTIVO', 'RUC_NO_HABIDO', 'NOMBRE_NO_COINCIDE_CON_SUNAT'])
  assert.deepEqual(motivosDePadron(p, new Map()), ['RUC_NO_FIGURA_EN_SUNAT'])
  assert.deepEqual(motivosDePadron(p, null), ['SIN_PADRON_SUNAT'])

  assert.deepEqual(motivosDeHabilitacion('u1', hab('20131312954'), {}), ['RUC_INVALIDO'])
  const otroDni = [...'0123456789'].map(d => `1087654321${d}`).find(esRucValido)
  assert.deepEqual(motivosDeHabilitacion('u1', hab(otroDni), {}), ['RUC_NO_CORRESPONDE_AL_DNI'])
  assert.deepEqual(motivosDeHabilitacion('u1', p, { duenoRuc: 'otro' }), ['RUC_EN_OTRA_CUENTA'])
  assert.deepEqual(motivosDeHabilitacion('u1', hab(RUC10, { estadoKyc: 'PENDING_REVIEW' }), {}), ['IDENTIDAD_SIN_APROBAR'])

  assert.equal(decidirHabilitacion(['SIN_PADRON_SUNAT']).resultado, 'ESPERA')
  assert.equal(decidirHabilitacion(['IDENTIDAD_SIN_APROBAR']).resultado, 'ESPERA')
  const r = decidirHabilitacion(['RUC_NO_HABIDO', 'SIN_PADRON_SUNAT'])
  assert.equal(r.resultado, 'RECHAZADA')
  assert.match(r.motivoRechazo, /no está habido/)
})

test('fotos: cada fallo impide aprobar', () => {
  assert.deepEqual(motivosDeFotos(perfil(), fotos({ mismaImagen: true })), ['SELFIE_IGUAL_A_FOTO_DNI'])
  assert.deepEqual(motivosDeFotos(perfil(), fotos({ similitud: 80 })), ['ROSTRO_NO_COINCIDE'])
  assert.deepEqual(motivosDeFotos(perfil(), fotos({ rostrosEnSelfie: 1 })), ['SELFIE_SIN_DNI'])
  assert.deepEqual(motivosDeFotos(perfil(), fotos({ lineasDni: ['texto ilegible'] })),
    ['DNI_NO_COINCIDE_CON_FOTO', 'NOMBRE_NO_COINCIDE_CON_DNI'])
})

test('cuenta la cara más grande de la selfie, no la del documento', () => {
  const caja = (w) => ({ BoundingBox: { Width: w, Height: w } })
  const r = evaluarCaras({ FaceMatches: [{ Similarity: 99, Face: caja(0.1) }], UnmatchedFaces: [caja(0.5)] })
  assert.deepEqual(r, { similitud: 0, rostrosEnSelfie: 2 })
})

test('solo se descargan fotos del Cloudinary propio', () => {
  assert.equal(urlPermitida('https://res.cloudinary.com/mia/image/upload/v1/one_kyc/x.jpg', 'mia'), true)
  for (const u of ['http://res.cloudinary.com/mia/image/upload/x.jpg', 'https://res.cloudinary.com/otra/image/upload/x.jpg',
    'https://res.cloudinary.com/mia/image/fetch/https://x', 'https://res.cloudinary.com.evil.test/mia/image/upload/x',
    'https://res.cloudinary.com/mia/image/upload/../../../otra/image/upload/x', 'https://169.254.169.254/', 'no-url'])
    assert.equal(urlPermitida(u, 'mia'), false, u)
})

test('foto privada de Cloudinary: enlace firmado solo para rutas kyc/ bien formadas', () => {
  const c = { cloudName: 'mia', clave: 'k', secreto: 's3creto', raiz: 'qa' }
  const u = new URL(enlacePrivado('priv://kyc/ana/1_ab.jpg', c, 1000))
  assert.deepEqual([u.pathname, u.searchParams.get('public_id'), u.searchParams.get('expires_at')], ['/v1_1/mia/image/download', 'qa/kyc/ana/1_ab', '1060'])
  assert.ok(!u.href.includes('s3creto'))
  for (const r of ['priv://privado/vouchers/ana/1.jpg', 'priv://kyc/ana/../beto/1.jpg', 'https://x/kyc/a/1.jpg', undefined]) assert.equal(enlacePrivado(r, c), null)
  assert.equal(enlacePrivado('priv://kyc/ana/1.jpg', { cloudName: 'mia' }), null)
})

test('decisión: rechaza incumplimientos; fallos técnicos y cooperativa quedan pendientes', () => {
  assert.equal(decidir([]), 'APROBADO')
  assert.equal(decidir(['ROSTRO_NO_COINCIDE']), 'RECHAZADO')
  assert.equal(decidir(['SIN_VERIFICACION_FACIAL']), 'PENDIENTE')
  assert.equal(decidir(['COOPERATIVA_REVISION_MANUAL']), 'PENDIENTE')
  assert.equal(decidir(['SIN_PADRON_SUNAT', 'DNI_REPETIDO']), 'RECHAZADO')
  assert.equal(decidir(['FOTO_ORIGEN_NO_PERMITIDO']), 'PENDIENTE')
})

test('pasos: cada uno indica si cumple', () => {
  const estados = armarPasos(perfil({ cci: '' }), ['DNI_REPETIDO'], { identidadEvaluada: false }).map(p => `${p.id}:${p.estado}`)
  assert.deepEqual(estados, ['DATOS:CUMPLE', 'DNI:NO_CUMPLE', 'RUC:NO_APLICA', 'COOPERATIVA:NO_APLICA', 'FOTOS:CUMPLE', 'IDENTIDAD:NO_EVALUADO', 'COBRO:SIN_REGISTRAR'])
})

test('omitir el rostro solo en QA y emuladores', () => {
  for (const p of ['alpaso-app', 'demo-kyc']) assert.equal(permiteOmitirRostro(p), true, p)
  for (const p of ['tunay-wasi', 'alpaso-app-prod', 'otro', '', undefined]) assert.equal(permiteOmitirRostro(p), false, String(p))
  const paso = armarPasos(perfil(), [], { identidadEvaluada: false, identidadOmitida: true }).find(p => p.id === 'IDENTIDAD')
  assert.equal(paso.estado, 'OMITIDO')
})
