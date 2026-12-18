// Sello de la empresa B2B (B2B-05b en la doc de reglas de negocio).
// "Empresa verificada por TunayWasi" solo con empresa.estadoAprobacion === 'APPROVED'.
// Antes, la empresa se valida con su primer pedido: el checkout guarda RUC y Ficha RUC
// y el job nocturno (o el admin) decide.

export type SelloEmpresa = 'POR_VALIDAR' | 'EN_VALIDACION' | 'VERIFICADA' | 'RECHAZADA' | 'SUSPENDIDA'

interface EmpresaLike {
  estadoAprobacion?: string | null
  ruc?: string | null
  fichaRucUrl?: string | null
}

export function selloEmpresa(empresa: EmpresaLike | null | undefined): SelloEmpresa {
  const estado = (empresa?.estadoAprobacion ?? '').toString().trim().toUpperCase()
  if (estado === 'APPROVED') return 'VERIFICADA'
  if (estado === 'REJECTED') return 'RECHAZADA'
  if (estado === 'SUSPENDED') return 'SUSPENDIDA'
  // PENDING_APPROVAL o sin estado: depende de si ya envió RUC y Ficha RUC en su primer pedido
  return empresa?.ruc && empresa?.fichaRucUrl ? 'EN_VALIDACION' : 'POR_VALIDAR'
}

export const SELLO_EMPRESA: Record<SelloEmpresa, { ico: string; etiqueta: string; detalle: string; color: string; fondo: string; borde: string }> = {
  POR_VALIDAR: {
    ico: '📝', etiqueta: 'Empresa por validar',
    detalle: 'Tu empresa se valida con tu primer pedido: ahí envías tu RUC y tu Ficha RUC.',
    color: '#c9a060', fondo: 'rgba(201,160,96,.12)', borde: 'rgba(201,160,96,.2)',
  },
  EN_VALIDACION: {
    ico: '⏳', etiqueta: 'Empresa en validación',
    detalle: 'Estamos revisando tu RUC y tu Ficha RUC. Te avisaremos cuando tu empresa quede verificada.',
    color: '#c9a060', fondo: 'rgba(201,160,96,.12)', borde: 'rgba(201,160,96,.2)',
  },
  VERIFICADA: {
    ico: '✅', etiqueta: 'Empresa verificada por TunayWasi', detalle: '',
    color: '#25a855', fondo: 'rgba(37,168,85,.12)', borde: 'rgba(37,168,85,.2)',
  },
  RECHAZADA: {
    ico: '❌', etiqueta: 'Validación rechazada', detalle: 'Revisa el motivo o escríbenos a soporte.',
    color: '#e74c3c', fondo: 'rgba(231,76,60,.1)', borde: 'rgba(231,76,60,.2)',
  },
  SUSPENDIDA: {
    ico: '⛔', etiqueta: 'Cuenta suspendida', detalle: 'Escríbenos a soporte.',
    color: '#e74c3c', fondo: 'rgba(231,76,60,.1)', borde: 'rgba(231,76,60,.2)',
  },
}

/** Fila de RUC: "verificado" solo si la empresa está verificada. */
export function textoRucEmpresa(sello: SelloEmpresa, ruc: string): { ico: string; texto: string } {
  if (!ruc) return { ico: '⚠️', texto: 'RUC pendiente · se pide en tu primer pedido' }
  if (sello === 'VERIFICADA') return { ico: '✅', texto: `RUC: ${ruc} verificado` }
  if (sello === 'EN_VALIDACION') return { ico: '⏳', texto: `RUC: ${ruc} en validación` }
  return { ico: '⚠️', texto: `RUC: ${ruc} sin verificar` }
}
