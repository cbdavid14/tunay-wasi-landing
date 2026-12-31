/**
 * Estado de la cuenta de quien vende y de quien compra para una empresa. Hay uno solo para todas las pantallas:
 *  - INCOMPLETO:  le faltan pasos. No está "en revisión", porque todavía no envió todo.
 *  - EN_REVISION: envió todo y espera la aprobación.
 *  - APROBADO / RECHAZADO: lo decidió el equipo.
 * En Android: EstadoCuentaCaficultor.kt y EstadoCuentaEmpresa.kt, con los mismos criterios.
 */
import { faltaParaPublicar, leerFinca } from './ficha.ts'

export type EstadoCuenta = 'INCOMPLETO' | 'EN_REVISION' | 'APROBADO' | 'RECHAZADO'

const mapa = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? x as Record<string, unknown> : {})
const lleno = (x: unknown) => typeof x === 'string' && x.trim() !== ''

export interface PasosCaficultor { identidad: boolean; finca: boolean; envios: boolean }

export function pasosCaficultor(usuario: unknown): PasosCaficultor {
  const u = mapa(usuario)
  return {
    identidad: lleno(mapa(u.kycDocs).selfie) || lleno(u.fotoSelfieUrl),
    finca: faltaParaPublicar(leerFinca(usuario)).length === 0,
    envios: Object.keys(mapa(mapa(u.caficultor).logistica)).length > 0,
  }
}

export function estadoCaficultor(usuario: unknown): EstadoCuenta {
  const u = mapa(usuario)
  if (u.estadoKyc === 'RECHAZADO') return 'RECHAZADO'
  // Las cuentas aprobadas antes de que existiera estadoKyc solo tienen caficultor.activo
  if (u.estadoKyc === 'ACTIVO' || (!u.estadoKyc && mapa(u.caficultor).activo === true)) return 'APROBADO'
  const p = pasosCaficultor(usuario)
  return p.identidad && p.finca && p.envios ? 'EN_REVISION' : 'INCOMPLETO'
}

interface LoteLike { id: string; status?: string; tipoCafe?: string | null; tipo?: string | null }

/** Lotes en borrador que un caficultor aprobado ya puede enviar a revisión: nada los envía por él. El café tostado o
 *  molido espera además la aprobación de su RUC y Registro Sanitario. */
export function borradoresPorEnviar<T extends LoteLike>(lotes: T[], tostadoAprobado: boolean): T[] {
  return lotes.filter(l => l.status === 'borrador' &&
    (tostadoAprobado || !(/tostado|molido/.test(l.tipoCafe ?? '') || ['TYPE_B', 'TYPE_C'].includes(l.tipo ?? ''))))
}

export const textoBorradores = (n: number) => n === 1
  ? 'Tienes 1 lote en borrador. Ábrelo y envíalo a revisión para que salga al catálogo.'
  : `Tienes ${n} lotes en borrador. Ábrelos y envíalos a revisión para que salgan al catálogo.`

export interface PasosEmpresa { empresa: boolean; docs: boolean; banco: boolean; contrato: boolean }

export function pasosEmpresa(empresa: unknown): PasosEmpresa {
  const e = mapa(empresa), contrato = mapa(e.contrato)
  return {
    empresa: lleno(e.ruc) && lleno(e.razonSocial),
    // Con el primer pedido también se envía la Ficha RUC
    docs: lleno(mapa(e.docs).enviadoAt) || lleno(e.fichaRucUrl),
    banco: lleno(mapa(e.cuentaBancaria).numeroCuenta),
    // La firma vale para el RUC con el que se firmó
    contrato: !!contrato.firmadoAt && contrato.ruc === e.ruc,
  }
}

/** Una cuenta suspendida se trata como rechazada: no compra y se le pide escribir a soporte. */
export function estadoEmpresa(empresa: unknown): EstadoCuenta {
  const estado = String(mapa(empresa).estadoAprobacion ?? '').trim().toUpperCase()
  if (estado === 'APPROVED') return 'APROBADO'
  if (estado === 'REJECTED' || estado === 'SUSPENDED') return 'RECHAZADO'
  return Object.values(pasosEmpresa(empresa)).every(Boolean) ? 'EN_REVISION' : 'INCOMPLETO'
}

/** Aviso de la cuenta de empresa mientras no está aprobada: el mismo en el panel, el catálogo y Mi Cuenta. */
export function avisoEmpresa(empresa: unknown): { ico: string; titulo: string; texto: string; revision: boolean } | null {
  const estado = estadoEmpresa(empresa)
  if (estado === 'EN_REVISION') return { ico: '⏳', titulo: 'Tu empresa está en revisión', texto: 'Ya enviaste todo. Te avisaremos cuando esté aprobada (≤24 h hábiles).', revision: true }
  if (estado === 'INCOMPLETO') return { ico: '📝', titulo: 'Te faltan datos', texto: 'Completa los 4 pasos. Al terminar, tu empresa pasa a revisión. Mientras tanto puedes ver el catálogo.', revision: false }
  return null
}

/** Fila «Contrato» de Mi Cuenta y del menú: dice si está firmado, no si la empresa está aprobada. */
export function filaContrato(empresa: unknown): { ico: string; texto: string } {
  return pasosEmpresa(empresa).contrato ? { ico: '✅', texto: 'Firmado' } : { ico: '📝', texto: 'Falta firmar' }
}

/** Fila «Documentación legal» de Mi Cuenta. */
export function filaDocumentos(empresa: unknown): { ico: string; texto: string } {
  const estado = estadoEmpresa(empresa)
  if (estado === 'APROBADO') return { ico: '✅', texto: 'Revisada por TunayWasi' }
  if (estado === 'RECHAZADO') return { ico: '❌', texto: String(mapa(empresa).estadoAprobacion).toUpperCase() === 'SUSPENDED' ? 'Cuenta suspendida' : 'Solicitud rechazada' }
  return pasosEmpresa(empresa).docs ? { ico: '⏳', texto: 'Enviada' } : { ico: '📝', texto: 'Falta enviar' }
}
