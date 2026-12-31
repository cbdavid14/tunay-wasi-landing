// Lectura de configurations/lotes. Sin Firebase, para probarlo suelto.
import { kgDeFormato, MAX_PESO_KG } from './pesos.ts'

export interface OpcionesLote {
  variedades: string[]
  notasVerde: string[]
  notasTostado: string[]
  /** Pesos sugeridos del café verde, en kilos. */
  pesosVerdeKg: number[]
  /** Tamaños sugeridos del tostado; también los de un lote antiguo que no dice en qué tamaños se vende. */
  presentaciones: string[]
}

/** Respaldo si el documento no existe o no hay red. */
export const OPCIONES_BASE: OpcionesLote = {
  variedades: ['Typica', 'Bourbon', 'Caturra', 'Catimor', 'Gesha', 'Pache', 'Pacamara', 'SL28', 'Mundo Novo'],
  notasVerde: ['Herbáceo', 'Floral', 'Cítrico', 'Tropical', 'Caña dulce', 'Nuez verde', 'Almendrado', 'Terroso'],
  notasTostado: ['Durazno', 'Panela', 'Chocolate', 'Floral', 'Cítrico', 'Caramelo', 'Nuez', 'Vainilla', 'Fresa', 'Miel'],
  pesosVerdeKg: [5, 10, 30, 46, 60],
  presentaciones: ['250g', '500g', '1kg'],
}

const textos = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string').map(x => x.trim()).filter(Boolean))] : []

/** Cada lista vacía o mal escrita usa su respaldo; las demás se respetan. */
export function leerOpcionesLote(d: Record<string, unknown> | null | undefined): OpcionesLote {
  const o = <T,>(lista: T[], base: T[]) => lista.length ? lista : base
  const pesos = Array.isArray(d?.pesosVerdeKg) ? d.pesosVerdeKg.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= MAX_PESO_KG) : []
  return {
    variedades: o(textos(d?.variedades), OPCIONES_BASE.variedades),
    notasVerde: o(textos(d?.notasVerde), OPCIONES_BASE.notasVerde),
    notasTostado: o(textos(d?.notasTostado), OPCIONES_BASE.notasTostado),
    pesosVerdeKg: o([...new Set(pesos)].sort((a, b) => a - b), OPCIONES_BASE.pesosVerdeKg),
    presentaciones: o(textos(d?.presentaciones).filter(f => kgDeFormato(f) !== null), OPCIONES_BASE.presentaciones),
  }
}
