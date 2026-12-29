// Criterios de activación de empresas B2B (B2B-06 / B2B-08). Funciones puras: sin red ni base de datos.
// Ningún motivo contiene datos personales.
//
// Se aprueba solo si TODO pasa. Se rechaza SOLO en casos claros (el RUC no existe). Cualquier otro
// problema deja la cuenta pendiente para el admin, como dice B2B-08.
import { esRucValido, normalizarTexto } from '../kyc/reglas.mjs'

export { esRucValido }
export const VERSION = 1

// Palabras de forma societaria que no cuentan al comparar razones sociales ("S.A.C." = "SAC")
const FORMAS = new Set(['S', 'A', 'C', 'R', 'L', 'E', 'I', 'SA', 'SAC', 'SAA', 'SRL', 'EIRL', 'SOCIEDAD',
  'ANONIMA', 'CERRADA', 'ABIERTA', 'COMERCIAL', 'DE', 'RESPONSABILIDAD', 'LIMITADA', 'EMPRESA', 'INDIVIDUAL'])
const palabras = t => normalizarTexto(t).split(' ').filter(p => p && !FORMAS.has(p))

/** Misma razón social, sin importar tildes, puntos ni la forma societaria. */
export function razonCoincide(a, b) {
  const x = palabras(a).join(' ')
  return x.length > 0 && x === palabras(b).join(' ')
}

/** El RUC aparece en el texto leído de la Ficha RUC. */
export const rucEnTexto = (ruc, lineas) =>
  lineas.some(l => (String(l).replace(/\s/g, '').match(/(?<!\d)\d{11}(?!\d)/g) ?? []).includes(ruc))

/** RUC de empresa válido para B2B: dígito verificador correcto y prefijo 10 o 20 (B2B-04). */
export const rucEmpresaValido = ruc => /^(10|20)/.test(ruc ?? '') && esRucValido(ruc)

/** Datos guardados con el primer pedido (no cuestan llamadas externas). */
export function motivosDeDatos(uid, empresa, contexto) {
  const m = []
  if (!rucEmpresaValido(empresa.ruc)) m.push('RUC_INVALIDO')
  else if (contexto.duenoRuc && contexto.duenoRuc !== uid) m.push('RUC_DE_OTRA_CUENTA')
  if (!String(empresa.razonSocial ?? '').trim()) m.push('RAZON_SOCIAL_AUSENTE')
  if (!empresa.fichaRucUrl) m.push('FICHA_RUC_AUSENTE')
  // B2B-09: no se aprueba a quien compra sus propios lotes
  if (contexto.compraSusLotes) m.push('COMPRA_SUS_PROPIOS_LOTES')
  return m
}

export function motivosDePadron(empresa, padron) {
  if (!rucEmpresaValido(empresa.ruc)) return []
  if (!padron) return ['SIN_PADRON_SUNAT']
  const fila = padron.get(empresa.ruc)
  if (!fila) return ['RUC_NO_FIGURA_EN_SUNAT']
  const m = []
  if (fila.estado !== 'ACTIVO') m.push('RUC_NO_ACTIVO')
  if (fila.condicion !== 'HABIDO') m.push('RUC_NO_HABIDO')
  if (!razonCoincide(empresa.razonSocial, fila.nombre)) m.push('RAZON_SOCIAL_NO_COINCIDE_CON_SUNAT')
  return m
}

/** @param lineas texto leído de la Ficha RUC */
export function motivosDeFicha(empresa, lineas) {
  const m = []
  if (!rucEnTexto(empresa.ruc, lineas)) m.push('FICHA_RUC_NO_MUESTRA_EL_RUC')
  const texto = normalizarTexto(lineas.join(' '))
  const nombre = palabras(empresa.razonSocial).join(' ')
  if (!nombre || !texto.includes(nombre)) m.push('FICHA_RUC_NO_MUESTRA_LA_RAZON_SOCIAL')
  return m
}

/** Fallos del propio job: se reintenta la noche siguiente aunque los datos no cambien. */
const TRANSITORIOS = new Set(['SIN_PADRON_SUNAT', 'SIN_LECTURA_DE_FICHA', 'ERROR_LECTURA_FICHA',
  'FICHA_NO_DISPONIBLE', 'FICHA_ORIGEN_NO_PERMITIDO'])
export const esTransitorio = motivo => TRANSITORIOS.has(motivo)

/** B2B-08: solo rechaza un RUC que no existe. Lo demás lo decide el admin. */
const RECHAZAN = new Set(['RUC_INVALIDO', 'RUC_NO_FIGURA_EN_SUNAT'])
export const provocaRechazo = motivo => RECHAZAN.has(motivo)

export const decidir = motivos =>
  motivos.length === 0 ? 'APROBADO' : motivos.some(provocaRechazo) ? 'RECHAZADO' : 'PENDIENTE'

/** Cambia cuando la empresa envía datos o una Ficha RUC distintos. */
export const datosValidados = empresa => JSON.stringify([empresa.ruc, empresa.razonSocial, empresa.fichaRucUrl])

/** Interruptor `configurations/features.b2b`: el job solo se detiene si está explícitamente en false. */
export const b2bActivo = features => features?.b2b !== false
