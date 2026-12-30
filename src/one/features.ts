// Interruptores y acceso en vivo. Una sola suscripción compartida a `configurations/features` y otra
// a `one_accesos/{uid}` de quien tiene la sesión. Mientras no carga valen los valores por defecto.
import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { collection, doc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { auth, db } from '@/shared/firebase'
import { FEATURES_POR_DEFECTO, featuresPara, leerConfigFeatures, puertaDe } from './featuresBase'
import type { ConfigFeatures, EstadoAcceso, FeaturesONE, Puerta } from './featuresBase'

export { FEATURES_POR_DEFECTO }
export type { FeatureONE, FeaturesONE } from './featuresBase'

/** Lo que puede hacer quien tiene la sesión. `ver*`: además la ve si ya tiene algo suyo ahí, aunque esté apagada. */
export interface FeaturesUsuario extends FeaturesONE {
  verMuestras: boolean
  verCotizaciones: boolean
}

interface Acceso { estado: EstadoAcceso | null; piloto: boolean }
interface EstadoVivo {
  config: ConfigFeatures
  cargada: boolean
  uid: string | null
  /** undefined: aún no se lee */
  acceso: Acceso | undefined
  propias: { muestras: boolean; cotizaciones: boolean }
}

const SIN_NADA = { muestras: false, cotizaciones: false }
let vivo: EstadoVivo = { config: leerConfigFeatures(undefined), cargada: false, uid: null, acceso: undefined, propias: SIN_NADA }
const oyentes = new Set<() => void>()
let suscrito = false

function publicar(cambio: Partial<EstadoVivo>) {
  vivo = { ...vivo, ...cambio }
  oyentes.forEach(o => o())
}

async function tieneAlguna(coleccion: string, campos: string[], uid: string): Promise<boolean> {
  const listas = await Promise.all(campos.map(c => getDocs(query(collection(db, coleccion), where(c, '==', uid), limit(1)))))
  return listas.some(l => !l.empty)
}

/** Con la función apagada, quien ya tiene muestras u ofertas las sigue viendo para terminarlas. */
function cargarPropias(uid: string) {
  const f = featuresPara(vivo.config, !!vivo.acceso?.piloto)
  const pedir = (clave: keyof typeof SIN_NADA, coleccion: string, campos: string[]) => {
    if (f[clave] || vivo.propias[clave]) return
    tieneAlguna(coleccion, campos, uid)
      .then(si => { if (si && vivo.uid === uid) publicar({ propias: { ...vivo.propias, [clave]: true } }) })
      .catch(err => console.warn(`[features] No se pudo revisar ${coleccion}`, err))
  }
  pedir('muestras', 'one_muestras', ['buyerId', 'caficultorId'])
  pedir('cotizaciones', 'one_cotizaciones', ['negocioId', 'caficultorId'])
}

function iniciar() {
  if (suscrito) return
  suscrito = true
  onSnapshot(
    doc(db, 'configurations', 'features'),
    snap => {
      publicar({ config: leerConfigFeatures(snap.exists() ? snap.data() : undefined), cargada: true })
      if (vivo.uid) cargarPropias(vivo.uid)
    },
    err => {
      console.warn('[features] No se pudo leer configurations/features', err)
      publicar({ cargada: true })
    },
  )
  let dejar: (() => void) | undefined
  onAuthStateChanged(auth, user => {
    dejar?.()
    dejar = undefined
    publicar({ uid: user?.uid ?? null, acceso: undefined, propias: SIN_NADA })
    if (!user) return
    dejar = onSnapshot(
      doc(db, 'one_accesos', user.uid),
      snap => {
        publicar({ acceso: { estado: snap.exists() ? snap.data().estado ?? null : null, piloto: snap.data()?.estado === 'APROBADO' && snap.data()?.piloto === true } })
        cargarPropias(user.uid)
      },
      err => {
        console.warn('[features] No se pudo leer el acceso', err)
        publicar({ acceso: { estado: null, piloto: false } })
      },
    )
  })
}

function useVivo(): EstadoVivo {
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

/** Ya se leyó el documento al menos una vez (antes de eso valen los valores por defecto). */
export function featuresCargadas(): boolean {
  return vivo.cargada && (vivo.uid === null || vivo.acceso !== undefined)
}

/** Hook: interruptores en vivo de quien tiene la sesión. */
export function useFeatures(): FeaturesUsuario {
  const { config, acceso, propias } = useVivo()
  const f = featuresPara(config, !!acceso?.piloto)
  return { ...f, verMuestras: f.muestras || propias.muestras, verCotizaciones: f.cotizaciones || propias.cotizaciones }
}

/** Hook: configuración completa, para el admin. */
export function useConfigFeatures(): { config: ConfigFeatures; cargada: boolean } {
  const { config, cargada } = useVivo()
  return { config, cargada }
}

/** Caficultores que invita la primera etapa. */
export const CUPOS_CAFICULTORES = 20

/** Hook: cómo se comprueba el celular al entrar por WhatsApp. */
export const useIngresoWhatsapp = () => useVivo().config.ingresoWhatsapp

/** Hook: ¿se entra por lista de espera? Las landings invitan a anotarse en vez de comprar o vender ya. */
export function useEnLista(): boolean {
  const { config, cargada } = useVivo()
  return cargada && config.acceso === 'lista'
}

/** Hook: ¿quien tiene la sesión debe esperar? Cambia solo cuando el admin lo aprueba. */
export function useEnEspera(): boolean {
  const { config, cargada, acceso } = useVivo()
  return cargada && config.acceso === 'lista' && acceso?.estado !== 'APROBADO'
}

/** Hook: ¿el admin marcó como piloto a quien tiene la sesión? */
export const useEsPiloto = (): boolean => !!useVivo().acceso?.piloto

/**
 * Hook: ¿puede entrar? 'cargando' hasta leer la configuración y su acceso. La primera vez que entra alguien
 * con el registro terminado queda anotado como PENDIENTE en one_accesos, para que el admin lo vea.
 */
export function usePuerta(usuario: { uid: string; nombre?: string; rol?: string } | null): Puerta | 'cargando' {
  const { config, cargada, uid, acceso } = useVivo()
  const registrado = !!usuario?.rol && usuario.uid === uid
  const falta = registrado && acceso?.estado === null
  useEffect(() => {
    if (!falta || !usuario?.rol || usuario.rol === 'admin') return
    setDoc(doc(db, 'one_accesos', usuario.uid), {
      uid: usuario.uid,
      nombre: (usuario.nombre ?? '').slice(0, 120),
      rol: usuario.rol,
      via: auth.currentUser?.providerData.some(p => p.providerId === 'google.com') ? 'google' : 'whatsapp',
      estado: 'PENDIENTE',
      piloto: false,
      creadoAt: serverTimestamp(),
    }).catch(err => console.warn('[accesos] No se pudo anotar en la lista', err))
  }, [falta, usuario?.uid, usuario?.rol, usuario?.nombre])
  if (!cargada || acceso === undefined) return 'cargando'
  return puertaDe(config.acceso, acceso.estado)
}
