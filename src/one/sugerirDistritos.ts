/** Distritos donde un caficultor puede dejar su envío cuando en el suyo no hay agencias registradas. */
export interface DistritoSugerido { codigo: string; provincia: string; distrito: string; agencias: number }

/** Primero los de su provincia, luego los de su departamento; antes los que tienen más agencias. No mide distancias. */
export function sugerirDistritos<T extends DistritoSugerido>(xs: T[], provincia: string, max = 3): T[] {
  const n = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const suya = (x: T) => Number(n(x.provincia) === n(provincia))
  return xs.filter(x => x.agencias > 0)
    .sort((a, b) => suya(b) - suya(a) || b.agencias - a.agencias || a.distrito.localeCompare(b.distrito, 'es'))
    .slice(0, max)
}
