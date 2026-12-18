import React, { useEffect, useMemo, useState } from 'react'
import { useCaficultorContext } from './_shared/CafLayout'
import { fetchLogisticaCaficultor, fetchUbigeos, saveLogisticaCaficultor } from '../../service'
import { demoFetchLogisticaCaficultor, demoFetchUbigeos, demoSaveLogisticaCaficultor } from '../../demoService'
import type { AgenciaLogisticaONE, SaveLogisticaInput, UbigeoONE } from '../../types'
import ubigeoInei from '@/data/peru-ubigeo-inei.json'

// Configuración de envío del caficultor (SHP-03, business-rules §10), igual al mockup caficultor-settings
// (pestaña Envíos): «0 · Courier» (origen + agencias) y «1 · Reglas» (tiempos, envío gratis y vista previa).
// Se guarda en one_usuarios/{id}.caficultor.logistica y la usan calcularEnvio (src/one/envio.ts) y el checkout.
// La misma pieza se muestra en /mi-configuracion?tab=envio y en el drawer «Configurar envíos» de Inicio.
//
// Campos que se guardan (los de siempre, para no romper a quien los lee):
//   agencias                 → ids de las agencias que usa (recojo o domicilio)
//   agenciasActivas[id]      → el comprador puede RECOGER en esa agencia (lo lee el checkout)
//   agenciasPermiteDomicilio → también lleva a domicilio (legacy)
//   agenciasDetalle[id]      → nombre, dirección, horario, permiteRecojo, permiteDomicilio, días mín./máx.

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
const kgInp: React.CSSProperties = {
  width: 52, padding: '4px 6px', borderRadius: 5, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 14, fontFamily: 'Montserrat, sans-serif', textAlign: 'center', boxSizing: 'border-box',
}

const Paso: React.FC<{ txt: string; hecho?: boolean }> = ({ txt, hecho }) => (
  <div style={{
    width: 20, height: 20, borderRadius: '50%', background: hecho ? 'var(--tw-sage)' : 'var(--tw-terra)', color: '#fff',
    fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  }}>{txt}</div>
)

// Empresas de courier que se ofrecen cuando aún no hay agencias registradas para el distrito elegido
// (colección `ubigeos`). Sin dirección ni horario: solo el nombre de la empresa.
const COURIERS_GENERICOS: Array<{ id: string; nombre: string }> = [
  { id: 'olva', nombre: 'Olva Courier' },
  { id: 'shalom', nombre: 'Shalom' },
  { id: 'servientrega', nombre: 'Servientrega' },
]

interface AgenciaForm { activa: boolean; recojo: boolean; domicilio: boolean; diasMin: string; diasMax: string }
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

/** Lista de lugares: catálogo del INEI + los distritos que tienen agencias en `ubigeos`. */
function armarGeo(ubigeos: UbigeoONE[]): Geo {
  const geo: Geo = {}
  const add = (d: string, p: string, x?: string) => {
    geo[d] ??= {}; geo[d][p] ??= []
    if (x && !geo[d][p].includes(x)) geo[d][p].push(x)
  }
  for (const [d, provs] of Object.entries(GEO_BASE)) for (const [p, dists] of Object.entries(provs)) {
    add(d, p); for (const x of dists) add(d, p, x)
  }
  for (const u of ubigeos) if (u.departamento && u.provincia && u.distrito) add(u.departamento, u.provincia, u.distrito)
  return geo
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

/** Tarifa escrita por el caficultor. Vacío = a coordinar (0). */
const tarifaSoles = (t: string) => (t.trim() === '' ? 0 : parseFloat(t))
const tarifaValida = (t: string) => t.trim() === '' || parseFloat(t) >= 0

export const ConfigEnvioForm: React.FC<Props> = ({ compacto = false, onGuardado }) => {
  const { caficultorId, isDemo, toast } = useCaficultorContext()
  const [paso, setPaso] = useState<0 | 1>(0)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [ubigeos, setUbigeos] = useState<UbigeoONE[]>([])
  const [depto, setDepto] = useState('')
  const [prov, setProv] = useState('')
  const [dist, setDist] = useState('')
  const [provLibre, setProvLibre] = useState(false)
  const [distLibre, setDistLibre] = useState(false)
  const [agencias, setAgencias] = useState<Record<string, AgenciaForm>>({})
  const [guardadas, setGuardadas] = useState<Record<string, AgenciaInfo>>({})
  const [origenGuardado, setOrigenGuardado] = useState('')
  const [origenTextoGuardado, setOrigenTextoGuardado] = useState('')
  const [gratisAgencia, setGratisAgencia] = useState(false)
  const [gratisAgenciaKg, setGratisAgenciaKg] = useState('5')
  const [gratisDomicilio, setGratisDomicilio] = useState(false)
  const [gratisDomicilioKg, setGratisDomicilioKg] = useState('15')
  const [tarifaAgencia, setTarifaAgencia] = useState('')
  const [tarifaDomicilio, setTarifaDomicilio] = useState('')

  useEffect(() => {
    let vivo = true
    Promise.all([
      (isDemo ? demoFetchUbigeos() : fetchUbigeos()).catch(() => [] as UbigeoONE[]),
      isDemo ? demoFetchLogisticaCaficultor(caficultorId) : fetchLogisticaCaficultor(caficultorId),
    ]).then(([ubs, log]) => {
      if (!vivo) return
      setUbigeos(ubs)
      if (!log) return
      setDepto(log.departamento ?? ''); setProv(log.provincia ?? ''); setDist(log.distrito ?? '')
      setOrigenGuardado(claveOrigen(log.departamento ?? '', log.provincia ?? '', log.distrito ?? ''))
      setOrigenTextoGuardado(log.origenTexto ?? '')
      const form: Record<string, AgenciaForm> = {}
      const info: Record<string, AgenciaInfo> = {}
      const ids = new Set([...Object.keys(log.agenciasActivas ?? {}), ...(log.agencias ?? []), ...Object.keys(log.agenciasDetalle ?? {})])
      for (const id of ids) {
        const det = log.agenciasDetalle?.[id]
        const activa = (log.agencias ?? []).includes(id) || !!log.agenciasActivas?.[id]
        form[id] = {
          activa,
          recojo: det?.permiteRecojo ?? log.agenciasActivas?.[id] ?? true,
          domicilio: det?.permiteDomicilio ?? log.agenciasPermiteDomicilio?.[id] ?? false,
          diasMin: String(det?.diasMin ?? 2), diasMax: String(det?.diasMax ?? 4),
        }
        info[id] = { id, nombre: det?.nombre ?? log.agenciasMap?.[id] ?? id, direccion: det?.direccion, horario: det?.horario }
      }
      setAgencias(form)
      setGuardadas(info)
      if (log.gratisAgenciaActivo !== undefined) setGratisAgencia(log.gratisAgenciaActivo)
      if (log.gratisAgenciaKg !== undefined) setGratisAgenciaKg(String(log.gratisAgenciaKg))
      if (log.gratisDomicilioActivo !== undefined) setGratisDomicilio(log.gratisDomicilioActivo)
      if (log.gratisDomicilioKg !== undefined) setGratisDomicilioKg(String(log.gratisDomicilioKg))
      if (log.tarifaFijaAgenciaSoles) setTarifaAgencia(String(log.tarifaFijaAgenciaSoles))
      if (log.tarifaFijaDomicilioSoles) setTarifaDomicilio(String(log.tarifaFijaDomicilioSoles))
    }).catch(() => toast('No pudimos cargar tu configuración de envío', 'error'))
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [caficultorId, isDemo])

  const geo = useMemo(() => armarGeo(ubigeos), [ubigeos])
  const departamentos = useMemo(() => ordenar(Object.keys(geo)), [geo])
  const provincias = useMemo(() => ordenar(Object.keys(geo[depto] ?? {})), [geo, depto])
  const distritos = useMemo(() => ordenar(geo[depto]?.[prov] ?? []), [geo, depto, prov])

  // Registro de `ubigeos` del distrito elegido (agencias con dirección y horario)
  const ubigeoSel = useMemo(() => ubigeos.find(u =>
    norm(u.departamento) === norm(depto) && norm(u.provincia) === norm(prov) && norm(u.distrito) === norm(dist)), [ubigeos, depto, prov, dist])
  const hayOrigen = !!(depto.trim() && prov.trim() && dist.trim())

  // Agencias que se muestran: las del distrito elegido (o las empresas genéricas si el distrito no tiene
  // registro). Si el origen es el mismo que tenía guardado, también las que ya tenía activas (p. ej. una
  // agencia que ya no figura en la lista), para que pueda verlas y quitarlas. Al cambiar de distrito,
  // las agencias de otro distrito dejan de mostrarse y no se guardan.
  const mismoOrigen = hayOrigen && claveOrigen(depto, prov, dist) === origenGuardado
  const listaAgencias: AgenciaInfo[] = useMemo(() => {
    const m = new Map<string, AgenciaInfo>()
    if (ubigeoSel?.agencias?.length) for (const a of ubigeoSel.agencias) m.set(a.id, { id: a.id, nombre: a.nombre, direccion: a.direccion, horario: a.horario })
    else if (hayOrigen) for (const a of COURIERS_GENERICOS) m.set(a.id, mismoOrigen && guardadas[a.id] ? { ...guardadas[a.id], nombre: a.nombre } : a)
    if (mismoOrigen) for (const [id, f] of Object.entries(agencias)) if (f.activa && !m.has(id)) m.set(id, guardadas[id] ?? { id, nombre: id })
    return [...m.values()]
  }, [ubigeoSel, hayOrigen, mismoOrigen, agencias, guardadas])

  const ag = (id: string): AgenciaForm => agencias[id] ?? { activa: false, recojo: true, domicilio: false, diasMin: '2', diasMax: '4' }
  const setAg = (id: string, cambio: Partial<AgenciaForm>) => setAgencias(prev => ({ ...prev, [id]: { ...ag(id), ...cambio } }))
  const activas = listaAgencias.filter(a => ag(a.id).activa)
  const conDomicilio = activas.some(a => ag(a.id).domicilio)

  function elegirDepto(v: string) { setDepto(v); setProv(''); setDist(''); setProvLibre(false); setDistLibre(false) }
  function elegirProv(v: string) { setProv(v); setDist(''); setProvLibre(false); setDistLibre(false) }

  /** Devuelve el primer problema para guardar, o null. `todo`: también revisa el paso 1. */
  function problema(todo: boolean): string | null {
    if (!hayOrigen) return 'Indica desde dónde envías: departamento, provincia y distrito'
    if (!activas.length) return 'Activa al menos una agencia para que te puedan comprar con envío'
    for (const a of activas) if (!ag(a.id).recojo && !ag(a.id).domicilio) return `En ${a.nombre} marca recojo en agencia, domicilio o ambos`
    if (!todo) return null
    for (const a of activas) {
      const min = parseInt(ag(a.id).diasMin), max = parseInt(ag(a.id).diasMax)
      if (!(min > 0) || !(max >= min)) return `Revisa los días de entrega de ${a.nombre}`
    }
    if (gratisAgencia && !(parseFloat(gratisAgenciaKg) > 0)) return 'Indica desde cuántos kg el envío a agencia es gratis'
    if (gratisDomicilio && !(parseFloat(gratisDomicilioKg) > 0)) return 'Indica desde cuántos kg el envío a domicilio es gratis'
    if (!tarifaValida(tarifaAgencia) || !tarifaValida(tarifaDomicilio)) return 'Revisa las tarifas de envío'
    return null
  }

  async function guardar(todo: boolean): Promise<boolean> {
    const p = problema(todo)
    if (p) { toast(p, 'error'); return false }
    const agenciasMap: Record<string, string> = {}
    const agenciasActivas: Record<string, boolean> = {}
    const agenciasPermiteDomicilio: Record<string, boolean> = {}
    const agenciasDetalle: Record<string, AgenciaLogisticaONE> = {}
    for (const a of listaAgencias) {
      const f = ag(a.id)
      agenciasMap[a.id] = a.nombre
      agenciasActivas[a.id] = f.activa && f.recojo
      agenciasPermiteDomicilio[a.id] = f.activa && f.domicilio
      if (f.activa) {
        const min = parseInt(f.diasMin) > 0 ? parseInt(f.diasMin) : 2
        const max = parseInt(f.diasMax) >= min ? parseInt(f.diasMax) : Math.max(min, 4)
        agenciasDetalle[a.id] = {
          id: a.id, nombre: a.nombre,
          // Firestore no acepta undefined: solo se guardan si existen
          ...(a.direccion ? { direccion: a.direccion } : {}),
          ...(a.horario ? { horario: a.horario } : {}),
          permiteRecojo: f.recojo, permiteDomicilio: f.domicilio, diasMin: min, diasMax: max,
        }
      }
    }
    const kgA = parseFloat(gratisAgenciaKg), kgD = parseFloat(gratisDomicilioKg)
    const tA = tarifaSoles(tarifaAgencia), tD = tarifaSoles(tarifaDomicilio)
    const input: SaveLogisticaInput = {
      caficultorId,
      ubigeo: ubigeoSel?.id ?? codigoInei(depto, prov, dist) ?? `${slug(depto)}/${slug(prov)}/${slug(dist)}`,
      departamento: depto.trim(), provincia: prov.trim(), distrito: dist.trim(),
      agencias: activas.map(a => a.id),
      agenciasMap, agenciasActivas, agenciasPermiteDomicilio, agenciasDetalle,
      gratisAgenciaActivo: gratisAgencia, gratisAgenciaKg: kgA > 0 ? kgA : 5,
      gratisDomicilioActivo: gratisDomicilio, gratisDomicilioKg: kgD > 0 ? kgD : 15,
      // Vacío = a coordinar (0): el caficultor pone su propia tarifa, no hay monto por defecto
      tarifaFijaAgenciaSoles: tA, tarifaFijaDomicilioSoles: tD,
    }
    setGuardando(true)
    try {
      if (isDemo) await demoSaveLogisticaCaficultor(input)
      else await saveLogisticaCaficultor(input)
      // Lo guardado pasa a ser la referencia (origen y agencias) para lo que se muestre después
      setOrigenGuardado(claveOrigen(depto, prov, dist))
      setGuardadas(prev => ({ ...prev, ...Object.fromEntries(listaAgencias.map(x => [x.id, x])) }))
      return true
    } catch (e) {
      toast(e instanceof Error ? `No se pudo guardar: ${e.message}` : 'No se pudo guardar', 'error')
      return false
    } finally { setGuardando(false) }
  }

  if (cargando) return <p style={ayuda}>Cargando tu configuración de envío…</p>

  const chk = (checked: boolean, onChange: (v: boolean) => void, texto: React.ReactNode, disabled = false) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: checked && !disabled ? 'var(--tw-terra)' : 'var(--tw-text-muted)', cursor: disabled ? 'default' : 'pointer', lineHeight: 1.4 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} style={{ accentColor: 'var(--tw-terra)', margin: 0 }} />
      {texto}
    </label>
  )

  // ── Tabs de paso ─────────────────────────────────────────────────────────────
  const tabs = (
    <div role="tablist" style={{ display: 'flex', marginBottom: 16, border: '1px solid var(--tw-border)', borderRadius: 9, overflow: 'hidden' }}>
      {([[0, '0 · Courier'], [1, '1 · Reglas']] as const).map(([id, txt]) => {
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

  // ── Paso 0 · Courier ─────────────────────────────────────────────────────────
  const origen = (
    <div style={{ ...card, marginBottom: compacto ? 12 : 0 }}>
      <div style={cardTitle}><Paso txt="a" />Origen</div>
      <div style={{ display: 'grid', gridTemplateColumns: compacto ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 10 }}>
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
          onElegir={v => { setDist(v); setDistLibre(false) }} onLibre={() => { setDist(''); setDistLibre(true) }} onEscribir={setDist}
        />
      </div>
      {hayOrigen
        ? <div style={notaSage}>📍 Origen: <strong>{dist.trim()}, {prov.trim()}, {depto.trim()}</strong></div>
        : <div style={ayuda}>
            Elige el distrito desde donde despachas tus pedidos.
            {origenTextoGuardado && <> Tenías guardado «{origenTextoGuardado}»: completa los datos que falten.</>}
          </div>}
    </div>
  )

  const agenciasCard = (
    <div style={{ ...card, marginBottom: compacto ? 12 : 0 }}>
      <div style={cardTitle}><Paso txt="b" />Agencias y courier</div>
      {!hayOrigen && <div style={ayuda}>Primero elige tu origen: te mostramos las agencias de ese distrito.</div>}
      {hayOrigen && !ubigeoSel?.agencias?.length && (
        <div style={{ ...ayuda, marginTop: 0, marginBottom: 8 }}>
          Aún no tenemos registradas las agencias de {dist.trim()}. Marca las empresas con las que envías.
        </div>
      )}
      {listaAgencias.map(a => {
        const f = ag(a.id)
        const detalle = [a.direccion, a.horario].filter(Boolean).join(' · ')
        return (
          <div key={a.id} data-agencia={a.id} style={{ background: 'var(--tw-bg)', border: `1px solid ${f.activa ? 'var(--tw-terra)' : 'var(--tw-border)'}`, borderRadius: 8, overflow: 'hidden', marginBottom: 6 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', cursor: 'pointer', borderBottom: '1px solid var(--tw-border)' }}>
              <input
                type="checkbox" checked={f.activa} aria-label={a.nombre}
                onChange={e => setAg(a.id, { activa: e.target.checked, ...(e.target.checked && !f.recojo && !f.domicilio ? { recojo: true } : {}) })}
                style={{ accentColor: 'var(--tw-terra)', width: 16, height: 16, margin: 0 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{a.nombre}</div>
                {detalle && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{detalle}</div>}
              </div>
            </label>
            <div style={{ padding: '7px 12px', borderBottom: '1px solid var(--tw-border)' }}>
              {chk(f.activa && f.recojo, v => setAg(a.id, { recojo: v }), 'El comprador recoge en agencia', !f.activa)}
            </div>
            <div style={{ padding: '7px 12px' }}>
              {chk(f.activa && f.domicilio, v => setAg(a.id, { domicilio: v }), 'También llevo a domicilio', !f.activa)}
            </div>
          </div>
        )
      })}
    </div>
  )

  const paso0 = (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: compacto ? '1fr' : '1fr 1fr', gap: compacto ? 0 : 16, marginBottom: 12, alignItems: 'start' }}>
        {origen}
        {agenciasCard}
      </div>
      <button
        style={{ ...btnSage, opacity: guardando ? .6 : 1, cursor: guardando ? 'wait' : 'pointer' }} disabled={guardando}
        onClick={async () => { if (await guardar(false)) { toast('Origen y agencias guardados', 'ok'); setPaso(1) } }}
      >
        {guardando ? 'Guardando…' : 'Guardar y continuar →'}
      </button>
    </div>
  )

  // ── Paso 1 · Reglas ──────────────────────────────────────────────────────────
  const reglaFila = (
    titulo: string, sub: string, kg: string, setKg: (v: string) => void, activo: boolean, setActivo: (v: boolean) => void,
    tarifa: string, setTarifa: (v: string) => void, idBase: string,
  ) => (
    <div style={{ padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{titulo}</div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{sub}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Desde</span>
          <input id={`${idBase}-kg`} aria-label={`${titulo}: desde cuántos kg`} style={kgInp} inputMode="decimal" value={kg} onChange={e => setKg(e.target.value)} />
          <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>kg</span>
          <label style={{ position: 'relative', display: 'inline-block', width: 34, height: 18, cursor: 'pointer' }}>
            <input type="checkbox" role="switch" aria-label={titulo} checked={activo} onChange={e => setActivo(e.target.checked)} style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }} />
            <span style={{ position: 'absolute', inset: 0, borderRadius: 9, background: activo ? 'var(--tw-sage)' : 'var(--tw-border)', transition: 'background .2s' }} />
            <span style={{ position: 'absolute', top: 2, left: 2, width: 14, height: 14, borderRadius: '50%', background: '#fff', transition: 'transform .2s', transform: activo ? 'translateX(16px)' : 'none' }} />
          </label>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
        <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{activo ? 'Si no llega al mínimo, cobras S/' : 'Cobras S/'}</span>
        <input id={`${idBase}-tarifa`} aria-label={`${titulo}: tarifa en soles`} style={{ ...kgInp, width: 60 }} inputMode="decimal" placeholder={idBase.includes('domicilio') ? 'Ej. 25' : 'Ej. 15'} value={tarifa} onChange={e => setTarifa(e.target.value)} />
        <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Vacío = a coordinar</span>
      </div>
    </div>
  )

  const tA = tarifaSoles(tarifaAgencia), tD = tarifaSoles(tarifaDomicilio)
  const vistaPrevia = (
    <div>
      <div style={{ ...card, background: 'var(--tw-bg)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 6 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em' }}>Así verá el negocio:</div>
          <div style={{ fontSize: 8, fontWeight: 700, color: 'var(--tw-terra)', background: 'rgba(201,110,75,.1)', border: '1px solid rgba(201,110,75,.25)', borderRadius: 4, padding: '2px 7px', letterSpacing: '.04em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Ejemplo ilustrativo</div>
        </div>
        <div style={{ background: 'var(--tw-card)', border: '1px dashed var(--tw-border)', borderRadius: 9, padding: 12, marginBottom: 10 }}>
          <div style={{ fontSize: 8, color: 'var(--tw-terra)', fontWeight: 700, marginBottom: 2 }}>Tu finca · Tu región</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>Nombre de tu lote — Bolsa 1 kg</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tw-terra)', marginBottom: 8 }}>S/ XX.XX / kg</div>
          <div style={{ padding: '5px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600, marginBottom: 3, background: 'rgba(143,175,138,.12)', color: 'var(--tw-sage)', border: '1px solid rgba(143,175,138,.2)' }}>
            🚚 Agencia: {gratisAgencia ? `GRATIS desde ${gratisAgenciaKg} kg${tA > 0 ? ` · si no, S/ ${tA}` : ''}` : tA > 0 ? `S/ ${tA}` : 'a coordinar'}
          </div>
          {conDomicilio && (
            <div style={{ padding: '5px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600, background: 'rgba(201,110,75,.08)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.2)' }}>
              📦 Domicilio: {tD > 0 ? `S/ ${tD}` : 'a coordinar'}{gratisDomicilio ? ` · Gratis desde ${gratisDomicilioKg} kg` : ''}
            </div>
          )}
        </div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', textAlign: 'center', fontStyle: 'italic' }}>Así aparecerá cualquiera de tus lotes con esta configuración</div>
      </div>
      <div style={{ ...notaSage, color: 'var(--tw-text-muted)', fontSize: 9 }}>💡 Mantén el mínimo de agencia entre <strong>4 y 6 kg</strong> para maximizar conversión.</div>
    </div>
  )

  const paso1 = (
    <div style={{ display: 'grid', gridTemplateColumns: compacto ? '1fr' : 'minmax(0, 1fr) 280px', gap: 16 }}>
      <div>
        <div style={card}>
          <div style={cardTitle}><Paso txt="a" />Tiempos de entrega</div>
          {!activas.length && <div style={ayuda}>Activa al menos una agencia en «0 · Courier».</div>}
          {activas.map((a, i) => {
            const f = ag(a.id)
            return (
              <div key={a.id} style={{ paddingTop: i ? 10 : 0, marginTop: i ? 10 : 0, borderTop: i ? '1px solid var(--tw-border)' : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(201,110,75,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>🚚</div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{a.nombre}</div>
                    <div style={{ fontSize: 9, color: 'var(--tw-sage)', marginTop: 1 }}>← activo desde Paso 0</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={lbl} htmlFor={`dias-min-${a.id}`}>Días mínimos</label>
                    <input id={`dias-min-${a.id}`} style={inp} inputMode="numeric" value={f.diasMin} onChange={e => setAg(a.id, { diasMin: e.target.value })} />
                  </div>
                  <div>
                    <label style={lbl} htmlFor={`dias-max-${a.id}`}>Días máximos</label>
                    <input id={`dias-max-${a.id}`} style={inp} inputMode="numeric" value={f.diasMax} onChange={e => setAg(a.id, { diasMax: e.target.value })} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div style={card}>
          <div style={{ ...cardTitle, marginBottom: 4 }}><Paso txt="2" />Reglas de envío gratis</div>
          {reglaFila('Envío gratis a agencia', 'Si el pedido alcanza el mínimo', gratisAgenciaKg, setGratisAgenciaKg, gratisAgencia, setGratisAgencia, tarifaAgencia, setTarifaAgencia, 'gratis-agencia')}
          {reglaFila('Envío gratis a domicilio', 'Para pedidos grandes', gratisDomicilioKg, setGratisDomicilioKg, gratisDomicilio, setGratisDomicilio, tarifaDomicilio, setTarifaDomicilio, 'gratis-domicilio')}
          <p style={{ ...ayuda, marginTop: 8 }}>
            Lo que cobras de envío se suma al total del comprador y te llega con el pago del pedido. Si lo das gratis, el envío corre por tu cuenta.
          </p>
        </div>
        <button
          style={{ ...btnSage, opacity: guardando ? .6 : 1, cursor: guardando ? 'wait' : 'pointer' }} disabled={guardando}
          onClick={async () => { if (await guardar(true)) { toast('Configuración guardada', 'ok'); onGuardado?.() } }}
        >
          {guardando ? 'Guardando…' : 'Guardar configuración'}
        </button>
      </div>
      {vistaPrevia}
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
