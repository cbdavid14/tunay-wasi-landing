// Qué cambió al editar un lote y en qué estado queda. Sin dependencias: lo prueba scripts/interruptores/edicion-lote.test.mjs
type Datos = Record<string, unknown>

/** Se guardan sin sacar el lote del catálogo. Todo lo demás vuelve a revisión. */
const SIN_REVISION = ['precioBaseKgCents', 'pricingMode', 'kgDisponibles', 'formatosDisponibles', 'formatosEmpacado', 'pesosVentaKg', 'pedidoMin', 'muestras']

const igual = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** El lote guardado ya tiene ese valor (en objetos, compara solo los campos del formulario). */
function yaGuardado(real: unknown, nuevo: unknown): boolean {
  if (nuevo && typeof nuevo === 'object' && !Array.isArray(nuevo)) {
    const r = (real ?? {}) as Datos
    return Object.entries(nuevo).every(([k, v]) => igual(r[k], v))
  }
  return igual(real, nuevo)
}

/**
 * Campos que la persona cambió. `antes` es lo que daba el formulario al abrirse: así un dato antiguo que el
 * formulario no sabe mostrar no se pisa con un valor por defecto.
 */
export function cambiosDelLote(antes: Datos, ahora: Datos, guardado: Datos): Datos {
  return Object.fromEntries(Object.entries(ahora).filter(([k, v]) => !igual(antes[k], v) && !yaGuardado(guardado[k], v)))
}

/** Campos cambiados que obligan a revisar otra vez. El peso del saco sale de los pesos de venta: no cuenta. */
export function camposPorRevisar(cambios: Datos, antes: Datos): string[] {
  return Object.keys(cambios).filter(k => {
    if (SIN_REVISION.includes(k)) return false
    if (k !== 'empaque') return true
    const sinPeso = (e: unknown) => ({ ...(e as Datos), pesoSaco: null })
    return !igual(sinPeso(antes.empaque), sinPeso(cambios.empaque))
  })
}

/** Estado tras guardar un lote que ya pasó revisión (activo, agotado o pausado). */
export function estadoTrasEditar(actual: string, porRevisar: boolean, kgLibres: number): string {
  if (porRevisar) return 'en_revision'
  if (actual === 'pausado') return 'pausado'
  return kgLibres > 0 ? 'activo' : 'agotado'
}
