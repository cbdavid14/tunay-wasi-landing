// «Mi Finca» y la ficha pública del caficultor. Sin Firebase, para probarlo suelto.
// Los datos se guardan en one_usuarios/{uid}.caficultor (privado). Lo que ven los compradores es una copia
// en one_caficultores/{uid} con solo estos campos: nunca DNI, teléfono ni cuentas. Igual que FichaFinca.kt.

export const VARIEDADES_FINCA = ['Typica', 'Bourbon', 'Caturra', 'Catimor', 'Gesha', 'Pache', 'Pacamara', 'Sidra', 'Otra']
export const PROCESOS_FINCA = ['Lavado', 'Natural', 'Honey', 'Anaeróbico']
export const CERTS_FINCA = ['Orgánico', 'Comercio Justo', 'Rainforest Alliance', 'UTZ', 'Otra']
export const MAX_FINCA = { nombreFinca: 80, frase: 160, historia: 800, impacto: 400, fotos: 8, certs: 8 } as const

export interface CertFinca { nombre: string; url: string }
export interface DatosFinca {
  nombreFinca: string; region: string; provincia: string; distrito: string
  altitudMsnm: number; hectareas: number; cultivaDesde: number
  variedades: string[]; procesos: string[]
  portadaUrl: string; foto: string; perfilVisible: boolean
  frase: string; historia: string; impacto: string; fotosFinca: string[]
  certificaciones: CertFinca[]
}

/** Lo que lee cualquiera en one_caficultores/{uid}. Con `visible: false` no lleva los datos de la finca. */
export interface FichaCaficultor {
  uid: string; nombre: string; visible: boolean; certsVerificadas: string[]
  nombreFinca?: string; region?: string; provincia?: string; distrito?: string
  altitudMsnm?: number; hectareas?: number; cultivaDesde?: number
  variedades?: string[]; procesos?: string[]
  portadaUrl?: string; foto?: string; frase?: string; historia?: string; impacto?: string; fotos?: string[]
  scoreConfianza?: number; totalCalificaciones?: number
}

type Mapa = Record<string, unknown>
const mapa = (v: unknown): Mapa => v && typeof v === 'object' && !Array.isArray(v) ? v as Mapa : {}
const texto = (...v: unknown[]): string => (v.find(x => typeof x === 'string' && x.trim()) as string | undefined)?.trim() ?? ''
const numero = (...v: unknown[]): number => (v.find(x => typeof x === 'number' && Number.isFinite(x) && x > 0) as number | undefined) ?? 0
const unicos = (l: string[]) => [...new Set(l.map(x => x.trim()).filter(Boolean))]
const lista = (...v: unknown[]): string[] => {
  for (const x of v) {
    const l = Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : typeof x === 'string' ? x.split(',') : []
    if (unicos(l).length) return unicos(l)
  }
  return []
}
/** Solo fotos subidas por la plataforma. */
export const esFotoPropia = (u: string) => /^https:\/\/res\.cloudinary\.com\/\S{1,300}$/.test(u)
const foto = (...v: unknown[]) => v.find((x): x is string => typeof x === 'string' && esFotoPropia(x)) ?? ''
const variedad = (v: string) => v === 'Geisha' ? 'Gesha' : v
const PROCESO: Record<string, string> = { lavado: 'Lavado', natural: 'Natural', honey: 'Honey', anaerobico: 'Anaeróbico', 'anaeróbico': 'Anaeróbico' }
const CERT_ANTERIOR: Record<string, string> = { organico: 'Orgánico', comercio_justo: 'Comercio Justo', rainforest: 'Rainforest Alliance', utz: 'UTZ' }

/** Lee «Mi Finca» de one_usuarios/{uid}, también lo que guardaban las versiones anteriores de la web y la app. */
export function leerFinca(usuario: unknown): DatosFinca {
  const todo = mapa(usuario), c = mapa(todo.caficultor)
  // Una vez guardada con este formulario ya no se miran los campos anteriores: si no, lo borrado volvería
  const nuevo = typeof c.perfilVisible === 'boolean'
  const u = nuevo ? {} : todo, f = mapa(u.finca)
  const certs = [c.certificaciones, u.certificaciones].find(x => Array.isArray(x) && x.length) as unknown[] | undefined
  const altitudes = [numero(f.altitudMin), numero(f.altitudMax)].filter(Boolean)
  const certAnterior = nuevo ? undefined : CERT_ANTERIOR[texto(c.certificacion)]
  return {
    nombreFinca: texto(c.nombreFinca, f.nombre),
    region: texto(c.region, f.departamento),
    provincia: texto(c.provincia, f.provincia),
    distrito: texto(c.distrito, f.distrito),
    altitudMsnm: numero(c.altitudMsnm) || (altitudes.length ? Math.round(altitudes.reduce((a, b) => a + b, 0) / altitudes.length) : 0),
    hectareas: numero(c.hectareas, f.hectareas),
    cultivaDesde: numero(c.cultivaDesde),
    variedades: unicos(lista(c.variedades, f.variedades).map(variedad)),
    procesos: unicos(lista(c.proceso, f.procesos).map(p => PROCESO[p.toLowerCase()] ?? p)),
    portadaUrl: foto(c.portadaUrl, u.tiendaPortadaUrl),
    foto: foto(c.foto, u.foto),
    perfilVisible: c.perfilVisible !== false,
    frase: texto(c.frase, u.tiendaDescripcion).slice(0, MAX_FINCA.frase),
    historia: texto(c.historia, u.tiendaHistoria).slice(0, MAX_FINCA.historia),
    impacto: texto(c.impacto).slice(0, MAX_FINCA.impacto),
    fotosFinca: lista(c.fotosFinca).filter(esFotoPropia).slice(0, MAX_FINCA.fotos),
    certificaciones: (certs ?? (certAnterior ? [certAnterior] : []))
      .map(x => typeof x === 'string' ? { nombre: x.trim(), url: '' } : { nombre: texto(mapa(x).nombre), url: texto(mapa(x).url) })
      .filter(x => x.nombre).slice(0, MAX_FINCA.certs),
  }
}

/** Campos para un update() de one_usuarios/{uid}. */
export function camposFinca(d: DatosFinca): Record<string, unknown> {
  const c = {
    nombreFinca: d.nombreFinca.trim().slice(0, MAX_FINCA.nombreFinca), region: d.region, provincia: d.provincia, distrito: d.distrito,
    altitudMsnm: d.altitudMsnm, hectareas: d.hectareas, cultivaDesde: d.cultivaDesde,
    // Texto separado por comas: así los leen el catálogo y las versiones anteriores de la app
    variedades: d.variedades.join(', '), proceso: d.procesos.join(', '),
    portadaUrl: d.portadaUrl, foto: d.foto, perfilVisible: d.perfilVisible,
    frase: d.frase.trim(), historia: d.historia.trim(), impacto: d.impacto.trim(),
    fotosFinca: d.fotosFinca, certificaciones: d.certificaciones,
  }
  return Object.fromEntries(Object.entries(c).map(([k, v]) => [`caficultor.${k}`, v]))
}

/** Lo obligatorio que falta para aparecer ante los compradores. */
export function faltaParaPublicar(d: DatosFinca): string[] {
  return [
    !d.nombreFinca.trim() && 'el nombre de la finca',
    !(d.region && d.distrito) && 'la ubicación',
    !d.altitudMsnm && 'la altitud',
    !d.variedades.length && 'una variedad',
  ].filter((x): x is string => !!x)
}

/** Copia pública del caficultor, o null si TunayWasi todavía no lo aprueba. */
export function fichaPublica(uid: string, usuario: unknown, verificadas: string[] = []): FichaCaficultor | null {
  const u = mapa(usuario), c = mapa(u.caficultor)
  if (u.rol !== 'seller' || c.activo !== true || typeof u.nombre !== 'string') return null
  const d = leerFinca(usuario)
  const base = {
    uid, nombre: u.nombre, visible: d.perfilVisible && !faltaParaPublicar(d).length,
    // Solo el admin agrega certificaciones aquí; el caficultor las pierde si las quita de Mi Finca
    certsVerificadas: verificadas.filter(v => d.certificaciones.some(x => x.nombre === v)),
  }
  if (!base.visible) return base
  return {
    ...base,
    nombreFinca: d.nombreFinca.slice(0, MAX_FINCA.nombreFinca), region: d.region, provincia: d.provincia, distrito: d.distrito,
    altitudMsnm: d.altitudMsnm, hectareas: d.hectareas, cultivaDesde: d.cultivaDesde,
    variedades: d.variedades, procesos: d.procesos, portadaUrl: d.portadaUrl, foto: d.foto,
    frase: d.frase, historia: d.historia, impacto: d.impacto, fotos: d.fotosFinca,
    ...(numero(c.scoreConfianza) && numero(c.totalCalificaciones)
      ? { scoreConfianza: c.scoreConfianza as number, totalCalificaciones: c.totalCalificaciones as number } : {}),
  }
}

/** true si las dos fichas dicen lo mismo (sin importar el orden de los campos). */
export function fichasIguales(a: unknown, b: unknown): boolean {
  const o = (x: unknown) => JSON.stringify(Object.entries(mapa(x)).sort(([p], [q]) => p < q ? -1 : 1))
  return o(a) === o(b)
}

export function aniosCultivando(f: Pick<FichaCaficultor, 'cultivaDesde'>, anio = new Date().getFullYear()): number {
  return f.cultivaDesde && f.cultivaDesde <= anio ? anio - f.cultivaDesde : 0
}

/** Destacados de la portada: visibles y con al menos un lote en venta. Primero los mejor calificados. */
export function destacados(fichas: FichaCaficultor[], lotesDe: (uid: string) => number, max = 6): FichaCaficultor[] {
  return fichas.filter(f => f.visible && lotesDe(f.uid) > 0)
    .sort((a, b) => (b.scoreConfianza ?? 0) - (a.scoreConfianza ?? 0) ||
      (b.totalCalificaciones ?? 0) - (a.totalCalificaciones ?? 0) || a.nombre.localeCompare(b.nombre))
    .slice(0, max)
}
