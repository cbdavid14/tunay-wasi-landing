import React, { useEffect, useMemo, useState } from 'react'
import { useCaficultorContext } from './_shared/CafLayout'
import { fetchAgenciasDistrito, fetchDistritosConAgencias, fetchLogisticaCaficultor, saveLogisticaCaficultor } from '../../service'
import { demoFetchLogisticaCaficultor, demoFetchUbigeos, demoSaveLogisticaCaficultor } from '../../demoService'
import type { AgenciaLogisticaONE, LogisticaCaficultorONE, SaveLogisticaInput } from '../../types'
import { agenciaAutomatica, cafeDe, DIAS_ENTREGA, gratisDe, MAX_KG_COBRO, MAX_KG_DOMICILIO, type Cafe } from '../../envio'
import { sugerirDistritos, type DistritoSugerido } from '../../sugerirDistritos'
import ubigeoInei from '@/data/peru-ubigeo-inei.json'

// Configuración de envío del caficultor (SHP-03, business-rules §10), igual al mockup caficultor-settings
// (pestaña Envíos): «1 · Agencias» (origen + agencias) y «2 · Envío gratis» (opcional, por tipo de café).
// El precio lo pone la app: hasta MAX_KG_COBRO kg, el de la agencia; con más, se paga al recoger.
// Se guarda en one_usuarios/{id}.caficultor.logistica y la usan calcularEnvio (src/one/envio.ts) y el checkout.
// La misma pieza se muestra en /mi-configuracion?tab=envio y en el drawer «Configurar envíos» de Inicio.
//
// Campos que se guardan (los de siempre, para no romper a quien los lee):
//   agencias, agenciasActivas[id] → las que usa; el comprador recoge ahí
//   agenciasPermiteDomicilio      → solo Olva
//   gratisTostado* / gratisVerde* → envío gratis a agencia de cada café
//   gratisAgencia*                → lo mismo para apps anteriores, que solo conocen un número: vale si los dos cafés lo tienen
//   tarifaFija*Soles, gratisDomicilio* y precioDomicilioSoles ya no se configuran: se apagan al guardar el paso 2

const inp: React.CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase',
  letterSpacing: '.05em', display: 'block', marginBottom: 5,
}
const card: React.CSSProperties = {
  background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 10, padding: 14, marginBottom: 12,
}
const cardTitle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12,
}
const ayuda: React.CSSProperties = { fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5, margin: '4px 0 0' }
const notaSage: React.CSSProperties = {
  padding: '8px 10px', background: 'rgba(143,175,138,.06)', border: '1px solid rgba(143,175,138,.15)',
  borderRadius: 7, fontSize: 10, color: 'var(--tw-sage)', lineHeight: 1.5,
}
const btnSage: React.CSSProperties = {
  width: '100%', padding: 11, borderRadius: 8, border: 'none', background: 'var(--tw-sage)', color: '#fff',
  fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
}
const Paso: React.FC<{ txt: string; hecho?: boolean }> = ({ txt, hecho }) => (
  <div style={{
    width: 20, height: 20, borderRadius: '50%', background: hecho ? 'var(--tw-sage)' : 'var(--tw-terra)', color: '#fff',
    fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  }}>{txt}</div>
)

interface AgenciaInfo { id: string; nombre: string; direccion?: string; horario?: string }

const OTRO = '__otro'
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const slug = (t: string) => norm(t).replace(/[^a-z0-9]+/g, '-')
const claveOrigen = (d: string, p: string, x: string) => [d, p, x].map(norm).join('|')
const ordenar = (xs: Iterable<string>) => [...new Set(xs)].filter(x => x && x !== 'Otro').sort((a, b) => a.localeCompare(b, 'es'))

type Geo = Record<string, Record<string, string[]>>
// Catálogo de ubigeos del INEI: departamento → provincia → [código, distrito] (25 departamentos, 1874 distritos).
const INEI = ubigeoInei as unknown as Record<string, Record<string, Array<[string, string]>>>
const GEO_BASE: Geo = Object.fromEntries(Object.entries(INEI).map(([d, provs]) =>
  [d, Object.fromEntries(Object.entries(provs).map(([p, dists]) => [p, dists.map(([, x]) => x)]))]))

/** Código INEI del distrito (por ejemplo 080901 para Santa Ana, La Convención, Cusco), si está en el catálogo. */
function codigoInei(d: string, p: string, x: string): string | undefined {
  const buscar = <T,>(o: Record<string, T>, k: string) => Object.entries(o).find(([n]) => norm(n) === norm(k))?.[1]
  const provs = buscar(INEI, d)
  const dists = provs && buscar(provs, p)
  return dists?.find(([, n]) => norm(n) === norm(x))?.[0]
}

/** Provincia y distrito del catálogo del INEI para un código. */
function lugarInei(codigo: string): { prov: string; dist: string } | undefined {
  for (const provs of Object.values(INEI)) for (const [prov, dists] of Object.entries(provs)) {
    const d = dists.find(([c]) => c === codigo)
    if (d) return { prov, dist: d[1] }
  }
}

// Selector con opción «Otro (escribir)» para lugares que no están en la lista
const SelectLugar: React.FC<{
  id: string; etiqueta: string; opciones: string[]; valor: string; libre: boolean; deshabilitado?: boolean; permiteOtro?: boolean
  onElegir: (v: string) => void; onLibre: () => void; onEscribir: (v: string) => void
}> = ({ id, etiqueta, opciones, valor, libre, deshabilitado, permiteOtro = true, onElegir, onLibre, onEscribir }) => {
  const lista = !libre && valor && !opciones.includes(valor) ? [valor, ...opciones] : opciones
  return (
    <div>
      <label style={lbl} htmlFor={id}>{etiqueta}</label>
      <select
        id={id} style={inp} disabled={deshabilitado} value={libre ? OTRO : valor}
        onChange={e => e.target.value === OTRO ? onLibre() : onElegir(e.target.value)}
      >
        <option value="">Elige…</option>
        {lista.map(o => <option key={o} value={o}>{o}</option>)}
        {permiteOtro && <option value={OTRO}>Otro (escribir)</option>}
      </select>
      {libre && (
        <input
          style={{ ...inp, marginTop: 6 }} value={valor} aria-label={`${etiqueta} (escribir)`}
          onChange={e => onEscribir(e.target.value)} placeholder={`Escribe tu ${etiqueta.toLowerCase()}`}
        />
      )}
    </div>
  )
}

interface Props {
  /** Una sola columna, para el drawer de Inicio. */
  compacto?: boolean
  /** Se llama después de «Guardar configuración» (paso 1). */
  onGuardado?: () => void
}

const MARGEN_SOLES = 2       // = MARGEN_CENTS de lambda/cotizar-flete
const MAX_KG_PEDIDO = 1500   // = leerPedido en lambda/cotizar-flete
const CAFES: Record<Cafe, { nombre: string; sugeridoKg: number; precioKg: number; flete: [number, number][] }> = {
  // flete: la agencia más barata de Jaén a Lima, consultada el 29 dic 2026: [hasta kg, S/]
  tostado: { nombre: '☕ Tostado o molido', sugeridoKg: 3, precioKg: 75, flete: [[2, 12], [4, 17], [5, 18]] },
  verde: { nombre: '🌱 Verde', sugeridoKg: 10, precioKg: 28, flete: [[2, 12], [5, 17]] },
}
const costoAgencia = (cafe: Cafe, kg: number) => CAFES[cafe].flete.find(([hasta]) => kg <= hasta)?.[1] ?? Math.max(22, Math.ceil(1.2 * kg - 0.001))
/** Qué parte de la venta se va en el envío. Hasta 10 % conviene; hasta 20 % se revisa. */
const parteEnvio = (cafe: Cafe, kg: number) => costoAgencia(cafe, kg) / (CAFES[cafe].precioKg * kg)
function kgConviene(cafe: Cafe): number { let kg = 1; while (parteEnvio(cafe, kg) > 0.1) kg++; return kg }
const montoSoles = (n: number) => `S/ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const cercaDe = (n: number) => `~S/ ${n.toLocaleString('en-US')}`

/** Kilos enteros, mínimo 1. Si no escribió un número, se queda el anterior. */
const kgEntero = (texto: string, antes: number) => Math.min(MAX_KG_PEDIDO, Math.max(1, Math.round(Number(texto)) || antes))

export const ConfigEnvioForm: React.FC<Props> = ({ compacto = false, onGuardado }) => {
  const { caficultorId, isDemo, toast, productos } = useCaficultorContext()
  // Solo el café que vende; si aún no publica nada, los dos
  const cafes = useMemo<Cafe[]>(() => {
    const suyos = (['tostado', 'verde'] as const).filter(c => (productos ?? []).some(p => cafeDe(p) === c))
    return suyos.length ? suyos : ['tostado', 'verde']
  }, [productos])
  const [paso, setPaso] = useState<0 | 1>(0)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  // Agencias del distrito elegido (colección `ubigeos`); `intento` vuelve a pedirlas si falló
  const [delDistrito, setDelDistrito] = useState<{ estado: 'cargando' | 'listo' | 'error'; agencias: AgenciaInfo[] }>({ estado: 'listo', agencias: [] })
  const [intento, setIntento] = useState(0)
  // Distritos con agencias de su departamento, para sugerir dónde dejar el envío si en el suyo no hay
  const [sugeridos, setSugeridos] = useState<DistritoSugerido[]>([])
  // Empresas que escribió el caficultor porque no salen en su distrito
  const [escritas, setEscritas] = useState<AgenciaInfo[]>([])
  const [otraAgencia, setOtraAgencia] = useState('')
  const [depto, setDepto] = useState('')
  const [prov, setProv] = useState('')
  const [dist, setDist] = useState('')
  const [provLibre, setProvLibre] = useState(false)
  const [distLibre, setDistLibre] = useState(false)
  const [agencias, setAgencias] = useState<Record<string, boolean>>({})
  const [guardadas, setGuardadas] = useState<Record<string, AgenciaInfo>>({})
  const [origenGuardado, setOrigenGuardado] = useState('')
  const [origenTextoGuardado, setOrigenTextoGuardado] = useState('')
  const [gratis, setGratis] = useState<Record<Cafe, { activo: boolean; kg: number }>>({
    tostado: { activo: false, kg: CAFES.tostado.sugeridoKg }, verde: { activo: false, kg: CAFES.verde.sugeridoKg },
  })
  const [kgTexto, setKgTexto] = useState<{ cafe: Cafe; texto: string } | null>(null)   // mientras escribe
  const [vista, setVista] = useState<'bolsa' | Cafe>('bolsa')
  // Lo que tenía guardado: el paso 1 no cambia sus precios, solo el paso 2
  const [previa, setPrevia] = useState<LogisticaCaficultorONE | null>(null)

  useEffect(() => {
    let vivo = true
    ;(isDemo ? demoFetchLogisticaCaficultor(caficultorId) : fetchLogisticaCaficultor(caficultorId)).then(log => {
      if (!vivo) return
      if (!log) return
      setPrevia(log)
      setDepto(log.departamento ?? ''); setProv(log.provincia ?? ''); setDist(log.distrito ?? '')
      setOrigenGuardado(claveOrigen(log.departamento ?? '', log.provincia ?? '', log.distrito ?? ''))
      setOrigenTextoGuardado(log.origenTexto ?? '')
      const form: Record<string, boolean> = {}
      const info: Record<string, AgenciaInfo> = {}
      for (const id of new Set([...Object.keys(log.agenciasActivas ?? {}), ...(log.agencias ?? []), ...Object.keys(log.agenciasDetalle ?? {})])) {
        const det = log.agenciasDetalle?.[id]
        form[id] = (log.agencias ?? []).includes(id) || !!log.agenciasActivas?.[id]
        info[id] = { id, nombre: det?.nombre ?? log.agenciasMap?.[id] ?? id, direccion: det?.direccion, horario: det?.horario }
      }
      setAgencias(form)
      setGuardadas(info)
      const de = (cafe: Cafe) => {
        const g = gratisDe(log, cafe)
        return { activo: g.activo, kg: g.kg && (g.activo || log.gratisTostadoActivo !== undefined) ? kgEntero(String(Math.ceil(g.kg)), CAFES[cafe].sugeridoKg) : CAFES[cafe].sugeridoKg }
      }
      setGratis({ tostado: de('tostado'), verde: de('verde') })
    }).catch(() => toast('No pudimos cargar tu configuración de envío', 'error'))
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [caficultorId, isDemo])

  const departamentos = useMemo(() => ordenar(Object.keys(GEO_BASE)), [])
  const provincias = useMemo(() => ordenar(Object.keys(GEO_BASE[depto] ?? {})), [depto])
  const distritos = useMemo(() => ordenar(GEO_BASE[depto]?.[prov] ?? []), [depto, prov])

  const hayOrigen = !!(depto.trim() && prov.trim() && dist.trim())
  const inei = hayOrigen ? codigoInei(depto, prov, dist) : undefined

  useEffect(() => {
    if (!hayOrigen) { setDelDistrito({ estado: 'listo', agencias: [] }); return }
    let vivo = true
    setDelDistrito({ estado: 'cargando', agencias: [] })
    const pedido: Promise<AgenciaInfo[]> = isDemo
      ? demoFetchUbigeos().then(us => us.find(u => claveOrigen(u.departamento, u.provincia, u.distrito) === claveOrigen(depto, prov, dist))?.agencias ?? [])
      : inei ? fetchAgenciasDistrito(inei) : Promise.resolve([])
    pedido.then(xs => { if (vivo) setDelDistrito({ estado: 'listo', agencias: xs.map(({ id, nombre, direccion, horario }) => ({ id, nombre, direccion, horario })) }) })
      .catch(e => { console.error('[CafConfigEnvio] agencias del distrito', e); if (vivo) setDelDistrito({ estado: 'error', agencias: [] }) })
    return () => { vivo = false }
    // `inei` cambia con el lugar; los lugares escritos a mano no tienen código ni agencias registradas
  }, [inei, hayOrigen, isDemo, intento])

  const sinAgencias = hayOrigen && delDistrito.estado === 'listo' && !delDistrito.agencias.length
  const codigoDepto = Object.values(INEI[depto] ?? {})[0]?.[0]?.[0].slice(0, 2)
  useEffect(() => {
    setSugeridos([])
    if (!sinAgencias || !codigoDepto) return
    let vivo = true
    ;(isDemo ? demoFetchUbigeos().then(us => us.filter(u => norm(u.departamento) === norm(depto))) : fetchDistritosConAgencias(codigoDepto))
      .then(us => {
        const xs = us.map(u => {
          const l = lugarInei(u.id)
          return { codigo: u.id, provincia: l?.prov ?? u.provincia, distrito: l?.dist ?? u.distrito, agencias: u.agencias?.length ?? 0 }
        })
        if (vivo) setSugeridos(sugerirDistritos(xs, prov))
      })
      .catch(e => console.error('[CafConfigEnvio] distritos con agencias', e))   // sin sugerencias igual puede elegir otro o escribir una
    return () => { vivo = false }
  }, [sinAgencias, codigoDepto, prov, isDemo])

  // Agencias que se muestran: las del distrito elegido y las que escribió el caficultor. Si el origen es el
  // mismo que tenía guardado, también las que ya tenía activas (p. ej. una agencia que ya no figura en la
  // lista), para que pueda verlas y quitarlas. Al cambiar de distrito, las de otro distrito no se guardan.
  const mismoOrigen = hayOrigen && claveOrigen(depto, prov, dist) === origenGuardado
  const listaAgencias: AgenciaInfo[] = useMemo(() => {
    const m = new Map<string, AgenciaInfo>()
    for (const a of delDistrito.agencias) m.set(a.id, a)
    for (const a of escritas) if (!m.has(a.id)) m.set(a.id, a)
    if (mismoOrigen) for (const [id, activa] of Object.entries(agencias)) if (activa && !m.has(id)) m.set(id, guardadas[id] ?? { id, nombre: id })
    return [...m.values()]
  }, [delDistrito, escritas, mismoOrigen, agencias, guardadas])

  const setActiva = (id: string, activa: boolean) => setAgencias(prev => ({ ...prev, [id]: activa }))
  const activas = listaAgencias.filter(a => agencias[a.id])
  const hayOlva = activas.some(a => agenciaAutomatica(a)?.aDomicilio)
  // Lo que cambia al guardar para quien configuró sus envíos antes
  const avisos = [
    previa?.tarifaFijaAgenciaSoles || previa?.tarifaFijaDomicilioSoles
      ? `Hoy cobras una tarifa fija de S/ ${previa.tarifaFijaAgenciaSoles || previa.tarifaFijaDomicilioSoles}. Al guardar, quien compra pagará el precio real de la agencia y tú no pondrás la diferencia.` : '',
    previa?.gratisDomicilioActivo || Object.values(previa?.agenciasDetalle ?? {}).some(a => a.precioDomicilioSoles)
      ? 'Al guardar, la entrega a domicilio irá solo por Olva Courier y la pagará quien compra.' : '',
  ].filter(Boolean)

  function elegirDepto(v: string) { setEscritas([]); setDepto(v); setProv(''); setDist(''); setProvLibre(false); setDistLibre(false) }
  function elegirProv(v: string) { setEscritas([]); setProv(v); setDist(''); setProvLibre(false); setDistLibre(false) }

  function agregarOtra() {
    const nombre = otraAgencia.trim().replace(/\s+/g, ' ')
    if (nombre.length < 3) { toast('Escribe el nombre de la agencia', 'error'); return }
    const ya = listaAgencias.find(a => norm(a.nombre) === norm(nombre))
    const a = ya ?? { id: `otra-${slug(nombre)}`, nombre }
    if (!ya) setEscritas(prev => [...prev, a])
    setActiva(a.id, true)
    setOtraAgencia('')
  }

  /** `todo`: también guarda el envío gratis (paso 2). El paso 1 deja los precios como estaban. */
  async function guardar(todo: boolean): Promise<boolean> {
    const problema = !hayOrigen ? 'Indica en qué distrito dejas tus envíos'
      : !activas.length ? 'Activa al menos una agencia para que te puedan comprar con envío' : ''
    if (problema) { toast(problema, 'error'); return false }
    const agenciasMap: Record<string, string> = {}
    const agenciasActivas: Record<string, boolean> = {}
    const agenciasPermiteDomicilio: Record<string, boolean> = {}
    const agenciasDetalle: Record<string, AgenciaLogisticaONE> = {}
    for (const a of listaAgencias) {
      const activa = !!agencias[a.id]
      const antes = todo ? undefined : previa?.agenciasDetalle?.[a.id]
      const domicilio = agenciaAutomatica(a)?.aDomicilio ?? (!todo && !!(antes?.permiteDomicilio ?? previa?.agenciasPermiteDomicilio?.[a.id]))
      agenciasMap[a.id] = a.nombre
      agenciasActivas[a.id] = activa
      agenciasPermiteDomicilio[a.id] = activa && domicilio
      if (activa) {
        agenciasDetalle[a.id] = {
          id: a.id, nombre: a.nombre,
          // Firestore no acepta undefined: solo se guardan si existen
          ...(a.direccion ? { direccion: a.direccion } : {}),
          ...(a.horario ? { horario: a.horario } : {}),
          permiteRecojo: true, permiteDomicilio: domicilio, diasMin: DIAS_ENTREGA.min, diasMax: DIAS_ENTREGA.max,
          ...(antes?.precioDomicilioSoles ? { precioDomicilioSoles: antes.precioDomicilioSoles } : {}),
        }
      }
    }
    const { tostado, verde } = gratis
    const precios: Partial<SaveLogisticaInput> = !todo && previa ? {
      gratisTostadoActivo: previa.gratisTostadoActivo, gratisTostadoKg: previa.gratisTostadoKg,
      gratisVerdeActivo: previa.gratisVerdeActivo, gratisVerdeKg: previa.gratisVerdeKg,
      gratisAgenciaActivo: previa.gratisAgenciaActivo, gratisAgenciaKg: previa.gratisAgenciaKg,
      gratisDomicilioActivo: previa.gratisDomicilioActivo, gratisDomicilioKg: previa.gratisDomicilioKg,
      tarifaFijaAgenciaSoles: previa.tarifaFijaAgenciaSoles, tarifaFijaDomicilioSoles: previa.tarifaFijaDomicilioSoles,
    } : {
      gratisTostadoActivo: tostado.activo, gratisTostadoKg: tostado.kg, gratisVerdeActivo: verde.activo, gratisVerdeKg: verde.kg,
      gratisAgenciaActivo: tostado.activo && verde.activo, gratisAgenciaKg: Math.max(tostado.kg, verde.kg),
      gratisDomicilioActivo: false, tarifaFijaAgenciaSoles: 0, tarifaFijaDomicilioSoles: 0,
    }
    const input: SaveLogisticaInput = {
      caficultorId,
      ubigeo: inei ?? `${slug(depto)}/${slug(prov)}/${slug(dist)}`,
      departamento: depto.trim(), provincia: prov.trim(), distrito: dist.trim(),
      agencias: activas.map(a => a.id),
      agenciasMap, agenciasActivas, agenciasPermiteDomicilio, agenciasDetalle, ...precios,
    }
    setGuardando(true)
    try {
      if (isDemo) await demoSaveLogisticaCaficultor(input)
      else await saveLogisticaCaficultor(input)
      // Lo guardado pasa a ser la referencia (origen y agencias) para lo que se muestre después
      setPrevia({ ...input, origenTexto: `${input.distrito}, ${input.provincia}, ${input.departamento}` })
      setOrigenGuardado(claveOrigen(depto, prov, dist))
      setGuardadas(prev => ({ ...prev, ...Object.fromEntries(listaAgencias.map(x => [x.id, x])) }))
      return true
    } catch (e) {
      toast(e instanceof Error ? `No se pudo guardar: ${e.message}` : 'No se pudo guardar', 'error')
      return false
    } finally { setGuardando(false) }
  }

  if (cargando) return <p style={ayuda}>Cargando tu configuración de envío…</p>

  const sub: React.CSSProperties = { display: 'block', fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.4, marginTop: 2 }
  /** Fila que se toca para marcar una agencia o elegir cómo se cobra. */
  const opcion = (activa: boolean, onClick: () => void, titulo: string, detalle: React.ReactNode, id: string) => (
    <button
      key={id} type="button" data-opcion={id} aria-pressed={activa} onClick={onClick}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', padding: '11px 12px', marginBottom: 6, borderRadius: 8, textAlign: 'left', cursor: 'pointer',
        border: `1px solid ${activa ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif',
      }}
    >
      <span aria-hidden style={{
        width: 18, height: 18, borderRadius: 5, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff',
        background: activa ? 'var(--tw-terra)' : 'transparent', border: `1px solid ${activa ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
      }}>{activa ? '✓' : ''}</span>
      <span style={{ minWidth: 0 }}><b style={{ fontSize: 13 }}>{titulo}</b>{detalle}</span>
    </button>
  )

  const filaDistrito = (id: string, titulo: string, detalle: string, onClick: () => void) => (
    <button key={id} type="button" data-distrito={id} onClick={onClick} style={{
      display: 'block', width: '100%', padding: '11px 12px', marginBottom: 6, borderRadius: 8, textAlign: 'left', cursor: 'pointer',
      border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif',
    }}><b style={{ fontSize: 13 }}>{titulo}</b>{detalle && <small style={sub}>{detalle}</small>}</button>
  )

  // ── Tabs de paso ─────────────────────────────────────────────────────────────
  const tabs = (
    <div role="tablist" style={{ display: 'flex', marginBottom: 16, border: '1px solid var(--tw-border)', borderRadius: 9, overflow: 'hidden' }}>
      {([[0, '1 · Agencias'], [1, '2 · Envío gratis']] as const).map(([id, txt]) => {
        const activo = paso === id, hecho = id < paso
        return (
          <button
            key={id} role="tab" aria-selected={activo} onClick={() => setPaso(id)}
            style={{
              flex: 1, padding: '8px 4px', fontSize: 11, fontWeight: 700, cursor: 'pointer', border: 'none',
              borderRight: id === 0 ? '1px solid var(--tw-border)' : 'none', fontFamily: 'Montserrat, sans-serif',
              background: activo ? 'var(--tw-terra)' : hecho ? 'rgba(143,175,138,.1)' : 'var(--tw-card)',
              color: activo ? '#fff' : hecho ? 'var(--tw-sage)' : 'var(--tw-text-muted)',
            }}
          >{txt}</button>
        )
      })}
    </div>
  )

  // ── Agencias ─────────────────────────────────────────────────────────
  const origen = (
    <div style={{ ...card, marginBottom: compacto ? 12 : 0 }}>
      <div style={cardTitle}><Paso txt="a" />¿En qué distrito dejas tus envíos?</div>
      <div style={{ display: 'grid', gridTemplateColumns: compacto ? '1fr' : 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 10 }}>
        <SelectLugar
          id="envio-depto" etiqueta="Departamento" opciones={departamentos} valor={depto} libre={false} permiteOtro={false}
          onElegir={elegirDepto} onLibre={() => {}} onEscribir={() => {}}
        />
        <SelectLugar
          id="envio-prov" etiqueta="Provincia" opciones={provincias} valor={prov} libre={provLibre} deshabilitado={!depto}
          onElegir={elegirProv} onLibre={() => { setProv(''); setDist(''); setProvLibre(true); setDistLibre(true) }} onEscribir={setProv}
        />
        <SelectLugar
          id="envio-dist" etiqueta="Distrito" opciones={provLibre ? [] : distritos} valor={dist} libre={distLibre} deshabilitado={!prov && !provLibre}
          onElegir={v => { setEscritas([]); setDist(v); setDistLibre(false) }} onLibre={() => { setDist(''); setDistLibre(true) }} onEscribir={setDist}
        />
      </div>
      {hayOrigen
        ? <div style={notaSage}>📍 Dejas tus envíos en <strong>{dist.trim()}, {prov.trim()}, {depto.trim()}</strong></div>
        : <div style={ayuda}>
            Elige dónde entregas el paquete, aunque tu finca esté en otro distrito.
            {origenTextoGuardado && <> Tenías guardado «{origenTextoGuardado}»: completa los datos que falten.</>}
          </div>}
    </div>
  )

  const vacio = sinAgencias && !listaAgencias.length
  const agenciasCard = hayOrigen && (
    <div style={{ ...card, marginBottom: compacto ? 12 : 0 }}>
      <div style={cardTitle}><Paso txt="b" />{vacio ? 'Elige dónde dejas tus envíos' : 'Marca las agencias que usas'}</div>
      {!vacio && <div style={{ ...ayuda, marginTop: 0, marginBottom: 8 }}>Quien compra elegirá una de estas y por ahí harás el envío.</div>}
      {delDistrito.estado === 'cargando' && <div style={{ ...ayuda, marginTop: 0, marginBottom: 8 }}>Buscando agencias en {dist.trim()}…</div>}
      {delDistrito.estado === 'error' && (
        <div role="alert" style={{ ...ayuda, marginTop: 0, marginBottom: 8 }}>
          No pudimos cargar las agencias de {dist.trim()}.{' '}
          <button type="button" onClick={() => setIntento(n => n + 1)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 700, color: 'var(--tw-terra)', textDecoration: 'underline', cursor: 'pointer' }}>Reintentar</button>
        </div>
      )}
      {hayOrigen && delDistrito.estado === 'listo' && (
        <div style={{ ...ayuda, marginTop: 0, marginBottom: 8 }}>
          {delDistrito.agencias.length
            ? 'Confirma la dirección con la agencia antes de ir: puede haber cambiado.'
            : <>No tenemos agencias registradas en <strong>{dist.trim()}</strong>.{vacio && (sugeridos.length ? ' Puedes dejar tus envíos en uno de estos distritos:' : ' Elige otro distrito o escribe abajo la que usas.')}</>}
        </div>
      )}
      {vacio && sugeridos.length > 0 && <>
        {sugeridos.map(x => filaDistrito(x.codigo, x.distrito,
          `${norm(x.provincia) === norm(prov) ? 'En tu provincia' : `Provincia de ${x.provincia}`} · ${x.agencias} ${x.agencias === 1 ? 'agencia' : 'agencias'}`,
          () => { setEscritas([]); setProv(x.provincia); setProvLibre(false); setDist(x.distrito); setDistLibre(false) }))}
        {filaDistrito('otro', 'Otro distrito', '', () => document.getElementById('envio-dist')?.focus())}
      </>}
      {listaAgencias.map(a => {
        const detalle = [a.direccion, a.horario].filter(Boolean).join(' · ')
        return opcion(!!agencias[a.id], () => setActiva(a.id, !agencias[a.id]), a.nombre, <>
          {detalle && <small style={sub}>{detalle}</small>}
          <small style={{ ...sub, color: 'var(--tw-sage)', fontWeight: 600 }}>{agenciaAutomatica(a) ? 'Precio automático' : 'Precio referencial, se paga al recoger'}</small>
        </>, a.id)
      })}
      {activas.length > 0 && <div data-domicilio style={ayuda}>🏠 {hayOlva
        ? `Domicilio: sí, por Olva Courier, en pedidos de hasta ${MAX_KG_DOMICILIO} kg.`
        : 'Domicilio: no. Quien compra recoge en agencia. Para ofrecerlo, marca Olva Courier.'}</div>}
      {hayOrigen && delDistrito.estado !== 'cargando' && (
        <form onSubmit={e => { e.preventDefault(); agregarOtra() }} style={{ marginTop: 10 }}>
          <label style={lbl} htmlFor="envio-otra">{vacio ? `¿Sí hay una agencia en ${dist.trim()}?` : '¿Usas otra agencia?'}</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input id="envio-otra" style={{ ...inp, flex: 1, minWidth: 0 }} value={otraAgencia} maxLength={60} placeholder="Nombre de la empresa" onChange={e => setOtraAgencia(e.target.value)} />
            <button type="submit" style={{ padding: '8px 14px', borderRadius: 7, border: '1px solid var(--tw-terra)', background: 'none', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>Agregar</button>
          </div>
        </form>
      )}
    </div>
  )

  const paso0 = (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: compacto ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: compacto ? 0 : 16, marginBottom: 12, alignItems: 'start' }}>
        {origen}
        {agenciasCard}
      </div>
      <button
        style={{ ...btnSage, opacity: guardando || delDistrito.estado === 'cargando' ? .6 : 1, cursor: guardando ? 'wait' : 'pointer' }} disabled={guardando || delDistrito.estado === 'cargando'}
        onClick={async () => { if (await guardar(false)) { toast('Origen y agencias guardados', 'ok'); setPaso(1) } }}
      >
        {guardando ? 'Guardando…' : 'Guardar y continuar →'}
      </button>
    </div>
  )

  // ── Envío gratis ─────────────────────────────────────────────────────────────
  function vistaPrevia() {
    const ejemplos: Array<{ id: 'bolsa' | Cafe; nombre: string; cafe: Cafe; kg: number }> = [
      // Un pedido que no llega al envío gratis
      ...(cafes.includes('tostado') && gratis.tostado.kg > 1 ? [{ id: 'bolsa' as const, nombre: 'Bolsa 1 kg', cafe: 'tostado' as const, kg: 1 }] : []),
      ...cafes.map(cafe => ({ id: cafe, nombre: `${cafe === 'verde' ? 'Verde' : 'Tostado'} ${gratis[cafe].kg} kg`, cafe, kg: gratis[cafe].kg })),
    ]
    const e = ejemplos.find(x => x.id === vista) ?? ejemplos[0]
    const agencia = costoAgencia(e.cafe, e.kg), venta = CAFES[e.cafe].precioKg * e.kg
    const esGratis = gratis[e.cafe].activo && e.kg >= gratis[e.cafe].kg, cobra = e.kg <= MAX_KG_COBRO
    const envio = esGratis || !cobra ? 0 : agencia + MARGEN_SOLES
    const fila = (k: string, v: string, total = false) => (
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', fontSize: 12, color: total ? 'var(--tw-text)' : 'var(--tw-text-muted)', ...(total ? { borderTop: '1px solid var(--tw-border)', marginTop: 4, paddingTop: 9 } : {}) }}>
        <span>{k}</span><b style={{ color: total ? 'var(--tw-terra)' : 'var(--tw-text)', textAlign: 'right' }}>{v}</b>
      </div>
    )
    return (
      <div style={card} data-vista-previa>
        <div style={{ ...cardTitle, justifyContent: 'space-between' }}>
          Así lo verá quien compra
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-terra)' }}>Ejemplo</span>
        </div>
        {ejemplos.length > 1 && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {ejemplos.map(x => (
              <button key={x.id} type="button" aria-pressed={e.id === x.id} onClick={() => setVista(x.id)} style={{
                flex: 1, padding: '8px 4px', borderRadius: 7, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                border: `1px solid ${e.id === x.id ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: 'none', color: e.id === x.id ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
              }}>{x.nombre}</button>
            ))}
          </div>
        )}
        {fila('Café', montoSoles(venta))}
        {fila('Envío (Jaén → Lima)', esGratis ? 'Gratis' : cobra ? montoSoles(envio) : `S/ ${agencia} aprox., al recoger`)}
        {fila('Total a pagar', montoSoles(venta + envio), true)}
        <p style={{ ...ayuda, fontSize: 11, marginTop: 8 }}><b>Para ti:</b> {esGratis ? `Tú pagas la agencia al enviar, ${cercaDe(agencia)}.`
          : cobra ? `Pagas en la agencia al enviar y recibes los ${montoSoles(envio)} junto con tu venta.`
            : <>No pagas el envío. En la agencia marca <b>Pago en destino</b>.</>}</p>
      </div>
    )
  }

  const reglaGratis = (cafe: Cafe, i: number) => {
    const { activo, kg } = gratis[cafe], { nombre, precioKg } = CAFES[cafe]
    const parte = parteEnvio(cafe, kg), conviene = parte <= 0.1
    const cambiar = (c: Partial<{ activo: boolean; kg: number }>) => { setGratis(g => ({ ...g, [cafe]: { ...g[cafe], ...c } })); setVista(cafe) }
    const terminar = () => { if (kgTexto?.cafe === cafe) { cambiar({ kg: kgEntero(kgTexto.texto, kg) }); setKgTexto(null) } }
    return (
      <div key={cafe} data-gratis={cafe} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--tw-border)' : 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11, color: 'var(--tw-text-muted)' }}>
          <b style={{ flex: 1, minWidth: 130, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{nombre}</b>
          Gratis desde
          <input id={`gratis-${cafe}-kg`} type="number" min={1} max={MAX_KG_PEDIDO} step={1} inputMode="numeric" aria-label={`${nombre}: envío gratis desde cuántos kg`}
            value={kgTexto?.cafe === cafe ? kgTexto.texto : kg} onChange={e => setKgTexto({ cafe, texto: e.target.value })} onBlur={terminar} onKeyDown={e => { if (e.key === 'Enter') terminar() }}
            style={{ width: 56, padding: '4px 6px', borderRadius: 5, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif', textAlign: 'center', boxSizing: 'border-box' }} />
          kg
          <label style={{ position: 'relative', display: 'inline-block', width: 34, height: 18, cursor: 'pointer' }}>
            <input type="checkbox" role="switch" aria-label={`Dar envío gratis, ${nombre}`} checked={activo} onChange={e => cambiar({ activo: e.target.checked })} style={{ opacity: 0, width: '100%', height: '100%', margin: 0, position: 'absolute', zIndex: 1, cursor: 'pointer' }} />
            <span style={{ position: 'absolute', inset: 0, borderRadius: 9, background: activo ? 'var(--tw-sage)' : 'var(--tw-border)', transition: 'background .2s' }} />
            <span style={{ position: 'absolute', top: 2, left: 2, width: 14, height: 14, borderRadius: '50%', background: '#fff', transition: 'transform .2s', transform: activo ? 'translateX(16px)' : 'none' }} />
          </label>
        </div>
        <div data-consejo={cafe} style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)', padding: '7px 9px', marginTop: 8, borderRadius: 7, background: 'var(--tw-bg)', borderLeft: `3px solid ${conviene ? 'var(--tw-sage)' : 'var(--tw-terra)'}` }}>
          <b style={{ color: 'var(--tw-text)' }}>{conviene ? '✓ Te conviene' : parte <= 0.2 ? '⚠ Revisa tu ganancia' : '⚠ No te conviene'}:</b> vendes {cercaDe(precioKg * kg)} y el envío cuesta {cercaDe(costoAgencia(cafe, kg))}.{!conviene && ` Mejor desde ${kgConviene(cafe)} kg.`}
        </div>
      </div>
    )
  }

  const paso1 = (
    <div className={compacto ? undefined : 'envio-precio'} style={{ display: 'grid', gap: compacto ? 0 : 16, alignItems: 'start' }}>
      {/* En el celular la vista previa va debajo */}
      <style>{`.envio-precio { grid-template-columns: minmax(0, 1fr) 300px } @media (max-width: 860px) { .envio-precio { grid-template-columns: minmax(0, 1fr) } }`}</style>
      <div>
        {avisos.map(a => <div key={a} role="status" style={{ ...notaSage, fontSize: 11, marginBottom: 12 }}>{a}</div>)}
        <div style={card}>
          <div style={cardTitle}>🚚 Precio del envío</div>
          <div style={{ ...notaSage, fontSize: 11 }}>
            <b>Hasta {MAX_KG_COBRO} kg:</b> quien compra paga el envío en la app (Shalom u Olva).
            <br /><b>Más de {MAX_KG_COBRO} kg (u otras agencias):</b> lo paga en la agencia al recoger.
            <br /><b>A domicilio (Olva, hasta {MAX_KG_DOMICILIO} kg):</b> lo paga en la app.
          </div>
        </div>
        <div style={card}>
          <div style={cardTitle}>🎁 Envío gratis a agencia (opcional)</div>
          <div style={{ ...ayuda, marginTop: 0 }}>Tú asumes el costo del envío para atraer pedidos más grandes.</div>
          {cafes.map(reglaGratis)}
        </div>
        {compacto && vistaPrevia()}
        <button
          style={{ ...btnSage, opacity: guardando ? .6 : 1, cursor: guardando ? 'wait' : 'pointer' }} disabled={guardando}
          onClick={async () => { if (await guardar(true)) { toast('Configuración guardada', 'ok'); onGuardado?.() } }}
        >
          {guardando ? 'Guardando…' : 'Guardar configuración'}
        </button>
      </div>
      {!compacto && vistaPrevia()}
    </div>
  )

  return (
    <div>
      {tabs}
      {paso === 0 ? paso0 : paso1}
    </div>
  )
}

/** Pestaña «Envío» de /mi-configuracion. */
const TabEnvio: React.FC = () => <ConfigEnvioForm />

export default TabEnvio
