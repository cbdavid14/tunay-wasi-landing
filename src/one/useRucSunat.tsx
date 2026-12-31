// Consulta el RUC en SUNAT al completar los 11 dígitos y entrega la razón social y la dirección fiscal.
import { useEffect, useRef, useState } from 'react'
import { errorFormatoRuc } from './documentos'
import { consultarRuc } from './habilitacionTostado'
import { respuestaDeSunat, type RespuestaRuc } from './rucBase'

interface Opciones {
  prefijos?: readonly string[]
  /** RUC que la persona ya había guardado: no se vuelve a consultar mientras no lo cambie. */
  guardado?: string | null
  isDemo?: boolean
  /** Con los datos de SUNAT; con textos vacíos cuando cambia un RUC que se había completado solo. */
  onDatos: (d: { razonSocial: string; direccion: string }) => void
}

const VACIO: RespuestaRuc = { estado: 'vacio', mensaje: '' }

export function useRucSunat(rucEscrito: string, { prefijos, guardado, isDemo, onDatos }: Opciones) {
  const ruc = rucEscrito.trim()
  const [respuesta, setRespuesta] = useState<{ ruc: string; r: RespuestaRuc } | null>(null)
  const onDatosRef = useRef(onDatos)
  onDatosRef.current = onDatos
  const completado = useRef('')   // RUC cuyos datos puso SUNAT
  const cambiado = useRef(false)
  if (ruc !== guardado) cambiado.current = true
  const errorFormato = ruc.length === 11 ? errorFormatoRuc(ruc, prefijos) : null
  const consultar = ruc.length === 11 && !errorFormato && cambiado.current

  useEffect(() => {
    if (completado.current && completado.current !== ruc) {
      completado.current = ''
      onDatosRef.current({ razonSocial: '', direccion: '' })
    }
    if (!consultar) return
    let vigente = true
    const pedido = isDemo
      ? Promise.resolve({ tipo: 'ok' as const, datos: { razonSocial: 'EMPRESA DEMO S.A.C.', direccion: 'AV. DEMO 123', activo: true, habido: true } })
      : consultarRuc(ruc)
    void pedido.then(res => {
      if (!vigente) return
      const r = respuestaDeSunat(res)
      setRespuesta({ ruc, r })
      if (r.estado === 'ok') {
        completado.current = ruc
        onDatosRef.current({ razonSocial: r.razonSocial ?? '', direccion: r.direccion ?? '' })
      }
    })
    return () => { vigente = false }
  }, [ruc, consultar, isDemo])

  const actual: RespuestaRuc = errorFormato ? { estado: 'error', mensaje: errorFormato }
    : !consultar ? VACIO
    : respuesta?.ruc === ruc ? respuesta.r
    : { estado: 'consultando', mensaje: 'Consultando SUNAT…' }
  return {
    ...actual,
    /** No se puede continuar: RUC incorrecto o consulta en curso. */
    bloquea: actual.estado === 'error' || actual.estado === 'consultando',
  }
}

const COLOR = { vacio: 'var(--tw-text-muted)', consultando: 'var(--tw-text-muted)', ok: '#6d9767', manual: 'var(--tw-terra)', error: '#c85046' }

export function AvisoRuc({ estado, mensaje }: Pick<RespuestaRuc, 'estado' | 'mensaje'>) {
  if (!mensaje) return null
  return (
    <div role={estado === 'error' ? 'alert' : 'status'} style={{ fontSize: 12, lineHeight: 1.4, color: COLOR[estado], margin: '2px 0 10px', fontFamily: 'Montserrat, sans-serif' }}>
      {mensaje}
    </div>
  )
}
