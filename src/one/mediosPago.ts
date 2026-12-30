// Medios de pago en vivo (configurations/pagos): una sola suscripción para toda la web.
import { useEffect, useState } from 'react'
import { doc, getDoc, onSnapshot, runTransaction } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { CULQI_CONFIGURADO } from '@/features/checkout/adapters/culqiAdapter'
import { anotarCambio } from './accesosService'
import { useEsPiloto } from './features'
import { leerPagos, medioValido, mediosPara, pagosDeLaTienda } from './mediosPagoBase'
import type { ConfigPagos, MedioPago, RolPago } from './mediosPagoBase'

interface EstadoPagos { pagos: ConfigPagos; cargado: boolean }
let vivo: EstadoPagos = { pagos: leerPagos(undefined), cargado: false }
const oyentes = new Set<() => void>()
let suscrito = false
const ref = () => doc(db, 'configurations', 'pagos')

function iniciar() {
  if (suscrito) return
  suscrito = true
  const publicar = (e: EstadoPagos) => { vivo = e; oyentes.forEach(o => o()) }
  onSnapshot(ref(),
    s => publicar({ pagos: leerPagos(s.data()), cargado: true }),
    err => { console.warn('[pagos] No se pudo leer configurations/pagos', err); publicar({ ...vivo, cargado: true }) })
}

export function usePagos(): EstadoPagos {
  const [v, setV] = useState(vivo)
  useEffect(() => {
    iniciar()
    const oyente = () => setV(vivo)
    oyentes.add(oyente)
    oyente()
    return () => { oyentes.delete(oyente) }
  }, [])
  return v
}

/** Medios que puede elegir el comprador y `valido`, que cambia uno que ya no está por el primero que sí. */
export function useMediosPago(rol: RolPago, totalCents?: number) {
  const { pagos, cargado } = usePagos()
  const esPiloto = useEsPiloto()
  const medios = mediosPara(pagos, { rol, totalCents, esPiloto, culqiListo: CULQI_CONFIGURADO })
  return { pagos, cargado, medios, valido: (m?: MedioPago) => medioValido(medios, m) }
}

export async function leerPagosDeLaTienda() {
  const [y, t] = await Promise.all(['yapePlin', 'transferencia'].map(id => getDoc(doc(db, 'configurations', id))))
  return pagosDeLaTienda(y.data(), t.data())
}

/** Admin: cambia un medio y deja un registro por cada texto, todo en la misma operación. */
export async function cambiarMedio<M extends MedioPago>(medio: M, cambios: Partial<ConfigPagos[M]>, textos: string[]): Promise<void> {
  await runTransaction(db, async tx => {
    let rastro = {}
    for (const t of textos) rastro = anotarCambio(tx, t)
    tx.set(ref(), { [medio]: cambios, ...rastro }, { merge: true })
  })
}
