// Limpia la lista de agencias por distrito (colección `ubigeos`, exportada de producción) y deja una sola
// ficha por empresa y dirección, en el distrito que dice su dirección.
//   node scripts/logistica/limpiar-agencias.mjs <export.json> <salida.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Misma empresa cargada con otro id o nombre. Movil Bus y Movil Carga son marcas de la misma empresa.
const EMPRESAS = {
  olva: ['olva', 'Olva Courier'], olva_courier: ['olva', 'Olva Courier'],
  civa: ['civa', 'Civa Cargo'], civa_cargo: ['civa', 'Civa Cargo'],
  marvisur: ['marvisur', 'Expreso Marvisur'], expreso_marvisur: ['marvisur', 'Expreso Marvisur'],
  movilbus: ['movil_carga', 'Movil Carga'], movil_carga: ['movil_carga', 'Movil Carga'],
}
export const norm = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function limpiar(ubigeos, inei) {
  const lugares = new Map() // código → lugar
  for (const [departamento, provs] of Object.entries(inei)) for (const [provincia, ds] of Object.entries(provs))
    for (const [id, distrito] of ds) lugares.set(id, { id, departamento, provincia, distrito })
  const cambios = [], sinLugar = []
  // El distrito escrito junto a la dirección manda sobre el código, si existe uno solo con ese nombre en la zona.
  const ubicar = s => {
    const porCodigo = lugares.get(s.ubigeo)
    if (porCodigo && norm(porCodigo.distrito) === norm(s.distrito)) return porCodigo
    const mismos = [...lugares.values()].filter(l => norm(l.distrito) === norm(s.distrito))
    const zona = mismos.filter(l => norm(l.provincia) === norm(s.provincia))
    const hallado = zona.length === 1 ? zona[0] : mismos.length === 1 ? mismos[0] : null
    return hallado ?? porCodigo ?? null
  }
  const salida = new Map()
  for (const u of ubigeos) for (const a of u.agencias ?? []) {
    const [id, nombre] = EMPRESAS[a.id] ?? [a.id, a.nombre]
    const sedes = [...(a.sedes_destino ?? [])]
    if (a.direccion && !sedes.some(s => norm(s.direccion) === norm(a.direccion))) sedes.push({ ...u, ubigeo: u._id, direccion: a.direccion, horario: a.horario })
    // Sin dirección: la empresa atiende el distrito, pero no hay un local registrado (Chirinos, La Coipa…).
    if (!a.direccion) sedes.push({ ...u, ubigeo: u._id, direccion: undefined, horario: undefined })
    for (const s of sedes) {
      const l = ubicar(s)
      if (!l) { sinLugar.push(`${nombre} · ${s.distrito} (${s.ubigeo})`); continue }
      if (l.id !== s.ubigeo) cambios.push(`${nombre} · ${s.direccion}: ${s.ubigeo} → ${l.id} ${l.distrito}`)
      if (!salida.has(l.id)) salida.set(l.id, { ...l, agencias: [] })
      const { agencias } = salida.get(l.id)
      if (!agencias.some(x => x.id === id)) agencias.push({ id, nombre, ...(s.direccion ? { direccion: s.direccion } : {}), ...(s.horario ? { horario: s.horario } : {}) })
    }
  }
  for (const u of salida.values()) u.agencias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return { distritos: [...salida.values()].sort((a, b) => a.id.localeCompare(b.id)), cambios: [...new Set(cambios)], sinLugar: [...new Set(sinLugar)] }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , entrada, destino] = process.argv
  const inei = JSON.parse(readFileSync(new URL('../../src/data/peru-ubigeo-inei.json', import.meta.url), 'utf8'))
  const r = limpiar(JSON.parse(readFileSync(entrada, 'utf8')), inei)
  writeFileSync(destino, '[\n' + r.distritos.map(d => '  ' + JSON.stringify(d)).join(',\n') + '\n]\n')
  console.log(`${r.distritos.length} distritos, ${r.distritos.reduce((n, d) => n + d.agencias.length, 0)} agencias`)
  console.log('Cambiadas de distrito:', r.cambios, '\nSin distrito:', r.sinLugar)
}
