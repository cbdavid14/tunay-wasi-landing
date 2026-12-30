// Interruptores de funciones y acceso a la app: todo vive en `configurations/features`.
//   compras, b2b, chatPedido, cotizaciones, muestras   booleano: encendida para todos
//   piloto: ['muestras', …]     funciones que solo ven las personas piloto (one_accesos.piloto)
//   acceso: 'lista' | 'abierto' quién puede entrar
//   ingresoWhatsapp: 'entrante' (la persona nos envía el código, sin costo) | 'enviado' (se lo enviamos)
//   versionMinimaAndroid        la lee solo la app; se cambia desde la consola
// Los medios de pago están aparte, en `configurations/pagos` (mediosPagoBase.ts).
// Si el documento no existe, aún no cargó o le falta un campo, vale el valor por defecto de aquí.
// Android y firestore.rules usan los mismos valores.
//
// Este archivo no importa nada (ni Firebase ni React) para poder probarlo con `node --test`.

export type FeatureONE = 'compras' | 'b2b' | 'chatPedido' | 'cotizaciones' | 'muestras'
export type FeaturesONE = Record<FeatureONE, boolean>
export type EstadoFuncion = 'off' | 'piloto' | 'todos'
export type ModoAcceso = 'lista' | 'abierto'
export type IngresoWhatsapp = 'entrante' | 'enviado'

/** Valores al lanzar. */
export const FEATURES_POR_DEFECTO: Readonly<FeaturesONE> = Object.freeze({
  compras: true,
  b2b: true,
  chatPedido: true,
  cotizaciones: false,
  muestras: false,
})

export const FEATURES_ONE = Object.keys(FEATURES_POR_DEFECTO) as FeatureONE[]
/** Las que se pueden abrir primero a un grupo piloto. */
export const FEATURES_CON_PILOTO: readonly FeatureONE[] = ['cotizaciones', 'muestras']

export interface ConfigFeatures {
  features: FeaturesONE
  piloto: FeatureONE[]
  acceso: ModoAcceso
  ingresoWhatsapp: IngresoWhatsapp
}

const objeto = (datos: unknown): Record<string, unknown> =>
  datos !== null && typeof datos === 'object' ? (datos as Record<string, unknown>) : {}

/** Solo se toma un campo si es booleano: cualquier otra cosa deja el valor por defecto. */
export function combinarFeatures(datos: unknown): FeaturesONE {
  const fuente = objeto(datos)
  const resultado = { ...FEATURES_POR_DEFECTO }
  for (const clave of FEATURES_ONE) {
    const valor = fuente[clave]
    if (typeof valor === 'boolean') resultado[clave] = valor
  }
  return resultado
}

export function leerConfigFeatures(datos: unknown): ConfigFeatures {
  const { piloto, acceso, ingresoWhatsapp } = objeto(datos)
  return {
    features: combinarFeatures(datos),
    piloto: Array.isArray(piloto) ? FEATURES_CON_PILOTO.filter(f => piloto.includes(f)) : [],
    acceso: acceso === 'lista' ? 'lista' : 'abierto',
    ingresoWhatsapp: ingresoWhatsapp === 'enviado' ? 'enviado' : 'entrante',
  }
}

/** Lo que ve una persona: lo encendido para todos y, si es piloto, también lo que está en piloto. */
export function featuresPara(config: ConfigFeatures, esPiloto: boolean): FeaturesONE {
  const r = { ...config.features }
  if (esPiloto) for (const f of config.piloto) r[f] = true
  return r
}

export function estadoFuncion(config: ConfigFeatures, f: FeatureONE): EstadoFuncion {
  return config.features[f] ? 'todos' : config.piloto.includes(f) ? 'piloto' : 'off'
}

/** Campos de `configurations/features` que cambian al poner `f` en `estado`. */
export function cambioDeFuncion(config: ConfigFeatures, f: FeatureONE, estado: EstadoFuncion): Record<string, unknown> {
  const sin = config.piloto.filter(x => x !== f)
  return { [f]: estado === 'todos', piloto: estado === 'piloto' ? [...sin, f] : sin }
}

/** Wasi atiende por WhatsApp. Como asistente dentro de la app está en pausa. */
export const WASI_EN_APP: boolean = false

// ─── Acceso: one_accesos/{uid} ───────────────────────────────────────────────

export type EstadoAcceso = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'
export type Puerta = 'entra' | 'espera' | 'rechazado'

/** ¿Puede usar la app? Un rechazado no entra ni con la app abierta. firestore.rules decide igual (tieneAcceso). */
export function puertaDe(modo: ModoAcceso, estado: EstadoAcceso | null): Puerta {
  if (estado === 'RECHAZADO') return 'rechazado'
  return modo === 'abierto' || estado === 'APROBADO' ? 'entra' : 'espera'
}
