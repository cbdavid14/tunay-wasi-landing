// Opciones que se ofrecen al registrar un lote. Salen de configurations/lotes; la app Android lee el mismo documento.
// Son solo sugerencias para elegir: nunca se guardan ni se muestran como dato de un lote si el caficultor no las marca.
import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../shared/firebase'
import { leerOpcionesLote, OPCIONES_BASE, type OpcionesLote } from './opcionesLoteBase'

let actuales = OPCIONES_BASE
let promesa: Promise<OpcionesLote> | null = null

/** Últimas opciones leídas; mientras cargan, las de respaldo. */
export const opcionesLote = () => actuales

export function useOpcionesLote(): OpcionesLote {
  const [opciones, setOpciones] = useState(actuales)
  useEffect(() => {
    let vivo = true
    promesa ??= getDoc(doc(db, 'configurations', 'lotes'))
      .then(s => (actuales = leerOpcionesLote(s.exists() ? s.data() : null)))
      .catch(() => { promesa = null; return actuales })
    promesa.then(o => { if (vivo) setOpciones(o) })
    return () => { vivo = false }
  }, [])
  return opciones
}
