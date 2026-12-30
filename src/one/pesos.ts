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

export const PESOS_SUGERIDOS = [5, 10, 30, 46, 60]
export const PESOS_INICIALES = [5, 10, 60]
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

/** El cotizador de envío solo conoce los formatos de siempre: los demás pesos van en kilos. */
export function paraCotizar<T extends { presentacion: string; qty: number }>(it: T): T {
  const kg = kgDeFormato(it.presentacion)
  return conocido(it.presentacion) || kg === null || !Number.isInteger(kg) ? it : { ...it, presentacion: '1kg', qty: kg * it.qty }
}
