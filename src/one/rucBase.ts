// Qué se le dice a la persona según lo que respondió SUNAT. Sin dependencias: se prueba con node --test.
import type { ResultadoRuc } from './habilitacionTostado'

export type EstadoRuc = 'vacio' | 'consultando' | 'ok' | 'manual' | 'error'

export interface RespuestaRuc { estado: EstadoRuc; mensaje: string; razonSocial?: string; direccion?: string }

/** `manual`: SUNAT no respondió; la persona escribe la razón social y el equipo la revisa. */
export function respuestaDeSunat(r: ResultadoRuc): RespuestaRuc {
  if (r.tipo === 'no_existe') {
    return { estado: 'error', mensaje: 'No encontramos este RUC en SUNAT. Revisa el número; si tu empresa es nueva, escríbenos.' }
  }
  if (r.tipo === 'sin_servicio') {
    return { estado: 'manual', mensaje: 'SUNAT no respondió. Escribe la razón social tal como figura en tu Ficha RUC; la revisaremos.' }
  }
  const d = r.datos
  if (!d.activo || !d.habido) {
    const situacion = [d.estado, d.condicion].filter(Boolean).join(' · ')
    return { estado: 'error', mensaje: `SUNAT indica: ${situacion || 'no habilitado'}. El RUC debe estar Activo y Habido.` }
  }
  return { estado: 'ok', mensaje: '✓ RUC activo y habido en SUNAT', razonSocial: d.razonSocial, direccion: d.direccion }
}
