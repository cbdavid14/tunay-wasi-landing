// Reparto por operación y comisión vigente, de configurations/comisiones. Sin Firebase, para probarlo suelto.
// El cobro y la barra de la portada salen del mismo commissionRate: lo que se muestra es lo que se cobra.
// Se cambia desde la consola de Firebase: commissionRate 0 = beta; 0.05 = 5 % + IGV.

export interface TramoReparto { key: string; label: string; detail: string; pct: number; color: string }
export interface Reparto { b2c: TramoReparto[]; b2b: TramoReparto[] }

const IGV = 1.18

export const COMISIONES_BETA = {
  betaMode: true,
  commissionRate: 0,
  postBetaCommissionRate: 0.05,
  b2c: [
    { key: 'caficultor', label: 'Caficultor y Finca', detail: 'Valor íntegro del lote, tueste y empaque con válvula desgasificadora.', pct: 85, color: '#c96e4b' },
    { key: 'igv', label: 'IGV (18% incluido)', detail: 'Impuesto incluido en el precio final según régimen del productor.', pct: 15, color: '#533b22' },
    { key: 'plataforma', label: 'Tunay Wasi (Beta 0%)', detail: 'Custodia Escrow y tecnología sin costo en beta (5% + IGV post-beta).', pct: 0, color: '#1f4d36' },
  ],
  b2b: [
    { key: 'caficultor', label: 'Caficultor y Finca', detail: '100% del valor del lote en grano verde (exonerado de IGV).', pct: 100, color: '#c96e4b' },
    { key: 'plataforma', label: 'Tunay Wasi (Beta 0%)', detail: 'Sin cuota por publicar (5% + IGV solo al concretar post-beta).', pct: 0, color: '#1f4d36' },
  ],
  producerShareFactorB2C: 1,
  producerShareFactorB2B: 1,
}

type Mapa = Record<string, unknown>
const mapa = (v: unknown): Mapa => v && typeof v === 'object' && !Array.isArray(v) ? v as Mapa : {}

/** commissionRate va de 0 a 1 (0.05 = 5 %). null si falta o no es válido. */
export function tasaValida(doc: unknown): number | null {
  const t = mapa(doc).commissionRate
  return typeof t === 'number' && Number.isFinite(t) && t >= 0 && t < 0.5 ? t : null
}

/** Porcentaje que se descuenta en cada cobro, con el IGV de la comisión: 0.05 → 5.9. */
export function comisionCobradaPct(doc: unknown): number | null {
  const t = tasaValida(doc)
  return t === null ? null : Math.round(t * IGV * 10000) / 100
}

function tramos(v: unknown): TramoReparto[] | null {
  if (!Array.isArray(v)) return null
  const l = v.map(mapa)
  const bien = l.every(x => ['key', 'label', 'detail'].every(k => typeof x[k] === 'string') &&
    typeof x.pct === 'number' && x.pct >= 0 && x.pct <= 100 && typeof x.color === 'string' && /^#[0-9a-f]{6}$/i.test(x.color))
  const suma = l.reduce((a, x) => a + Number(x.pct), 0)
  return bien && ['caficultor', 'plataforma'].every(k => l.some(x => x.key === k)) && Math.round(suma) === 100
    ? l as unknown as TramoReparto[] : null
}

/** La parte de TunayWasi sale de la comisión que se cobra; el caficultor recibe el resto. */
function ajustar(l: TramoReparto[], tasa: number): TramoReparto[] {
  const tw = Math.round(tasa * IGV * 100)
  const otros = l.filter(x => x.key !== 'caficultor' && x.key !== 'plataforma').reduce((a, x) => a + x.pct, 0)
  return l.map(x => x.key === 'caficultor' ? { ...x, pct: 100 - otros - tw }
    : x.key !== 'plataforma' ? x
    : tasa === 0 ? { ...x, pct: 0 }
    : { ...x, pct: tw, label: 'Tunay Wasi', detail: `Comisión de ${Math.round(tasa * 10000) / 100}% + IGV, solo al concretar la venta.` })
}

/** Reparto para la portada. Con el documento de la tienda anterior (sin commissionRate) usa el de la beta. */
export function leerReparto(doc: unknown): Reparto {
  const tasa = tasaValida(doc)
  const d: Mapa = tasa === null ? {} : mapa(doc)
  return {
    b2c: ajustar(tramos(d.b2c) ?? COMISIONES_BETA.b2c, tasa ?? 0),
    b2b: ajustar(tramos(d.b2b) ?? COMISIONES_BETA.b2b, tasa ?? 0),
  }
}
