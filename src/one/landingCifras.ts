// Cifras reales de las landings, que el job de pedidos publica cada hora en configurations/landing_cifras.
// Mientras no haya documento (o sin red) no se muestra ningún número: mejor nada que una cifra inventada.
import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../shared/firebase'

export interface LandingCifras {
  caficultoresEnCatalogo: number
  regiones: string[]
  cuposBeta: number
  cuposCaficultores: number
  cuposTomadosCaficultores: number
  cuposTomadosNegocios: number
}

const entero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null)

/** Valida el documento; con cualquier campo raro devuelve null y la landing no muestra cifras. */
export function leerCifras(data: Record<string, unknown> | undefined | null): LandingCifras | null {
  if (!data) return null
  const caf = entero(data.caficultoresEnCatalogo)
  const cupos = entero(data.cuposBeta)
  const cuposC = entero(data.cuposCaficultores)
  const tomC = entero(data.cuposTomadosCaficultores)
  const tomN = entero(data.cuposTomadosNegocios)
  if (caf === null || !cupos || !cuposC || tomC === null || tomN === null) return null
  const regiones = Array.isArray(data.regiones) ? data.regiones.filter((r): r is string => typeof r === 'string' && r.trim() !== '') : []
  return { caficultoresEnCatalogo: caf, regiones, cuposBeta: cupos, cuposCaficultores: cuposC, cuposTomadosCaficultores: Math.min(tomC, cuposC), cuposTomadosNegocios: Math.min(tomN, cupos) }
}

/** Cupos libres de caficultores, o null si aún no se sabe (no se muestra ningún número). */
export const cuposLibres = (c: LandingCifras | null) => c && c.cuposCaficultores - c.cuposTomadosCaficultores

let promesa: Promise<LandingCifras | null> | null = null

export function useLandingCifras(): LandingCifras | null {
  const [cifras, setCifras] = useState<LandingCifras | null>(null)
  useEffect(() => {
    let vivo = true
    promesa ??= getDoc(doc(db, 'configurations', 'landing_cifras'))
      .then(s => leerCifras(s.exists() ? s.data() : null))
      .catch(() => null)
    promesa.then(c => { if (vivo) setCifras(c) })
    return () => { vivo = false }
  }, [])
  return cifras
}
