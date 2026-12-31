// Tamaños en que se vende cada lote y sus kilos. Sin Firebase, para probarlo suelto.
// El café verde se vende en los pesos que define cada caficultor (pesosVentaKg); la app usa las mismas reglas.

const KG: Record<string, number> = {
  '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60,
}
const conocido = (f: string) => Object.prototype.hasOwnProperty.call(KG, f)

/** Kilos de una unidad del formato: '250g', '45kg', '1saco'… null si no se entiende. */
export function kgDeFormato(formato: string | undefined): number | null {
  if (!formato) return null
  if (conocido(formato)) return KG[formato]
  const m = /^(\d{1,5}(?:\.\d{1,3})?)(k?g)$/.exec(formato)
  const kg = m ? Number(m[1]) / (m[2] === 'g' ? 1000 : 1) : 0
  return kg > 0 ? kg : null
}

/** Hasta 15 kg se nombra por su peso; más arriba es un saco. */
export const etiquetaPeso = (kg: number) => kg < 1 ? `${kg * 1000} g` : kg < 15 ? `${kg} kg` : `Saco ${kg} kg`

export function etiquetaFormato(formato: string | undefined): string {
  const kg = kgDeFormato(formato)
  return kg === null ? formato ?? '' : etiquetaPeso(kg)
}

export const MAX_PESO_KG = 100
export const MAX_PESOS = 6

export const pesoValido = (kg: unknown): kg is number => typeof kg === 'number' && Number.isInteger(kg) && kg >= 1 && kg <= MAX_PESO_KG

interface LoteConPesos { pesosVentaKg?: unknown; pesoSacoKg?: unknown; empaque?: unknown }

/** Pesos en que se vende un lote verde, de menor a mayor. Los lotes de antes: 5, 10 y el peso de su saco (60 si no lo dice). */
export function pesosVerde(p: LoteConPesos): number[] {
  const propios = Array.isArray(p.pesosVentaKg) ? p.pesosVentaKg.filter(pesoValido) : []
  const saco = [Number(p.pesoSacoKg), kgDeFormato((p.empaque as { pesoSaco?: string } | undefined)?.pesoSaco)].find(pesoValido) ?? 60
  return [...new Set(propios.length ? propios : [5, 10, saco])].sort((a, b) => a - b).slice(0, MAX_PESOS)
}

/** Nombre del formato que se guarda en el carrito y el pedido. 46 y 60 conservan su nombre de siempre. */
export const formatoDePeso = (kg: number) => kg === 46 ? '1quintal' : kg === 60 ? '1saco' : `${kg}kg`

/** Cómo guardan los tamaños del tostado la web (modalidadVenta, formatos*) y las versiones anteriores de la app (modalidad, presentaciones). */
interface LoteConTamanos {
  precioBaseKgCents: number
  modalidadVenta?: unknown; modalidad?: unknown
  formatosDisponibles?: unknown; formatosEmpacado?: unknown; presentaciones?: unknown
}
export interface TamanoLote { formato: string; kg: number; cents: number }

/** Bolsas con el precio que puso el caficultor a cada una, o null si el lote se vende a granel. */
function bolsas(p: LoteConTamanos): TamanoLote[] | null {
  if ((p.modalidadVenta ?? p.modalidad) !== 'empacado') return null
  const web = Array.isArray(p.formatosEmpacado) ? p.formatosEmpacado.map(b => ({ formato: b?.peso, cents: Math.round(Number(b?.precioUnd) * 100) })) : null
  const app = Array.isArray(p.presentaciones) ? p.presentaciones.map(b => ({ formato: b?.talla, cents: Number(b?.precioCents) })) : []
  return (web ?? app).flatMap(({ formato, cents }) => {
    const kg = typeof formato === 'string' ? kgDeFormato(formato) : null
    return kg !== null && cents > 0 ? [{ formato, kg, cents }] : []
  }).sort((a, b) => a.kg - b.kg)
}

/** Precio de una unidad: el que el caficultor puso a esa bolsa o, a granel, su precio por kilo. */
export function precioDeFormato(p: LoteConTamanos, formato: string): number {
  return bolsas(p)?.find(b => b.formato === formato)?.cents ?? Math.round(p.precioBaseKgCents * (kgDeFormato(formato) ?? 1))
}

/** Tamaños del tostado: los que declaró el caficultor. `sinDeclarar` son los de la configuración, solo para lotes antiguos que no lo dicen. */
export function tamanosTostado(p: LoteConTamanos, sinDeclarar: string[]): TamanoLote[] {
  const propias = bolsas(p)
  if (propias?.length) return propias
  const declarados = Array.isArray(p.formatosDisponibles) ? p.formatosDisponibles.filter(f => typeof f === 'string' && kgDeFormato(f) !== null) as string[] : []
  return [...new Set(declarados.length ? declarados : sinDeclarar)]
    .map(formato => ({ formato, kg: kgDeFormato(formato)!, cents: precioDeFormato(p, formato) })).sort((a, b) => a.kg - b.kg)
}

/** «2 KG» → «2kg»; null si no es un tamaño que se entienda. */
export function normalizarFormato(t: string): string | null {
  const f = t.toLowerCase().replace(/\s+/g, '').replace(',', '.').replace(/(gr|grs|gramos)$/, 'g').replace(/(kgs|kilos?)$/, 'kg')
  return kgDeFormato(f) === null ? null : f
}

/** El cotizador de envío solo conoce los formatos de siempre: los demás pesos van en kilos. */
/** Precio corto sin mentir: «52» o «12.50». */
export const solesCorto = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0)

/** Formato con que entra al carrito si no se eligió uno: 1 kg si el lote lo vende así, o el menor que vende. */
export function formatoInicial(p: LoteConPesos & LoteConTamanos & { tipoCafe?: string }, sinDeclarar: string[]): string {
  const formatos = /verde/.test(p.tipoCafe ?? '') ? pesosVerde(p).map(formatoDePeso) : tamanosTostado(p, sinDeclarar).map(t => t.formato)
  return formatos.includes('1kg') ? '1kg' : formatos[0] ?? '1kg'
}

export function paraCotizar<T extends { presentacion: string; qty: number }>(it: T): T {
  const kg = kgDeFormato(it.presentacion)
  if (conocido(it.presentacion) || kg === null) return it
  // Bolsas que no llegan al kilo exacto (100 g): el mismo peso en medidas de 250 g, redondeado hacia arriba
  return Number.isInteger(kg) ? { ...it, presentacion: '1kg', qty: kg * it.qty } : { ...it, presentacion: '250g', qty: Math.ceil(kg * it.qty / 0.25 - 1e-9) }
}
