// Sin uso: configuración con tarifa fija, días y domicilio por agencia, y envío gratis a domicilio. Fuera del MVP; la pantalla
// actual es CafConfigEnvio.tsx. Se conserva por si se retoma.
import React, { useEffect, useMemo, useState } from 'react'
import { useCaficultorContext } from './_shared/CafLayout'
import { fetchAgenciasDistrito, fetchDistritosConAgencias, fetchLogisticaCaficultor, saveLogisticaCaficultor } from '../../service'
import { demoFetchLogisticaCaficultor, demoFetchUbigeos, demoSaveLogisticaCaficultor } from '../../demoService'
import type { AgenciaLogisticaONE, SaveLogisticaInput, ProductoONE } from '../../types'
import { agenciaAutomatica, DIAS_ENTREGA, MAX_KG_COBRO, MAX_KG_DOMICILIO, solesEnvio } from '../../envio'
import { sugerirDistritos, type DistritoSugerido } from '../../sugerirDistritos'
import ubigeoInei from '@/data/peru-ubigeo-inei.json'

// Configuración de envío del caficultor (SHP-03, business-rules §10), igual al mockup caficultor-settings
// (pestaña Envíos): «1 · Agencias» (origen + agencias) y «2 · Precio» (automático o tarifa fija, vista previa
// y opciones avanzadas). La tarifa fija vale para pedidos de hasta MAX_KG_COBRO kg; el envío gratis, desde los kg que ponga.
// Se guarda en one_usuarios/{id}.caficultor.logistica y la usan calcularEnvio (src/one/envio.ts) y el checkout.
// La misma pieza se muestra en /mi-configuracion?tab=envio y en el drawer «Configurar envíos» de Inicio.
//
// Campos que se guardan (los de siempre, para no romper a quien los lee):
//   agencias                 → ids de las agencias que usa (recojo o domicilio)
//   agenciasActivas[id]      → el comprador puede RECOGER en esa agencia (lo lee el checkout)
//   agenciasPermiteDomicilio → también lleva a domicilio (legacy)
//   agenciasDetalle[id]      → nombre, dirección, horario, permiteRecojo, permiteDomicilio, días mín./máx. y
//                              precioDomicilioSoles. Además de Olva, una sola agencia lleva a domicilio, siempre con precio
//   tarifaFija*Soles         → 0 = precio automático (no hay tarifa fija)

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

interface AgenciaForm { activa: boolean; domicilio: boolean; precioDom: string; diasMin: string; diasMax: string }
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

// Vista previa. `agencia`: precio de Shalom Jaén → Lima consultado el 29 dic 2026.
const EJEMPLOS = {
  bolsa: { nombre: 'Bolsa de 1 kg', kg: 1, cafe: 7600, agencia: 1200 },
  pack: { nombre: 'Pack de 3 kg', kg: 3, cafe: 22800, agencia: 1800 },
  saco: { nombre: 'Saco de 60 kg', kg: 60, cafe: 168000, agencia: 7200 },
}
const MARGEN_CENTS = 200
const MAX_KG_PEDIDO = 1500   // = leerPedido en lambda/cotizar-flete

type Cafe = 'tostado' | 'verde'
const esVerde = (p: ProductoONE) => ['verde', 'verde_grano', 'cafe_verde'].includes(p.tipoCafe ?? '')

/** Si conviene dar el envío gratis desde esos kg. Precios consultados el 29 dic 2026 a Lima. Verde a S/ 28 el kilo y tostado a S/ 75. */
function consejoGratis(modo: 'agencia' | 'domicilio', cafe: Cafe, kg: number): { conviene: boolean; texto: string } {
  if (modo === 'domicilio') {
    if (cafe === 'verde') return { conviene: false, texto: 'casi nunca te conviene. 60 kg: vendes S/ 1,680 y el envío te cuesta S/ 610 (36 %). 500 kg: te cuesta S/ 5,010.' }
    if (kg >= 4) return { conviene: false, texto: 'depende de tu zona. 5 kg: vendes S/ 375 y el envío te cuesta S/ 29 (8 %) desde Chanchamayo o S/ 60 (16 %) desde Jaén.' }
    return { conviene: false, texto: 'no te conviene. 1 kg: vendes S/ 75 y el envío te cuesta S/ 20 (27 %) desde Jaén.' }
  }
  if (cafe === 'verde') {
    if (kg >= 15) return { conviene: true, texto: 'te conviene. 15 kg: vendes S/ 420 y el envío te cuesta S/ 22 (5 %). 60 kg: vendes S/ 1,680 y te cuesta S/ 72 (4 %).' }
    if (kg >= 5) return { conviene: false, texto: 'revisa tu ganancia. 5 kg: vendes S/ 140 y el envío te cuesta S/ 17 (12 %). Te conviene más desde 15 kg.' }
    return { conviene: false, texto: 'no te conviene. 3 kg: vendes S/ 84 y el envío te cuesta S/ 17 (20 %). Mejor desde 15 kg.' }
  }
  if (kg >= 3) return { conviene: true, texto: 'te conviene. 3 kg: vendes S/ 225 y el envío te cuesta S/ 17 (8 %).' }
  if (kg >= 1) return { conviene: false, texto: 'revisa tu ganancia. 1 kg: vendes S/ 75 y el envío te cuesta S/ 12 (16 %). Mejor desde 3 kg.' }
  return { conviene: false, texto: 'no te conviene. 250 g: vendes S/ 19 y el envío te cuesta S/ 10 (53 %). Mejor desde 3 kg.' }
}

/** Tarifa escrita por el caficultor. Vacío = 0. */
const tarifaSoles = (t: string) => (t.trim() === '' ? 0 : parseFloat(t))
const kgValido = (t: string) => parseFloat(t) >= 0.25 && parseFloat(t) <= MAX_KG_PEDIDO
const tarifaValida = (t: string) => t.trim() === '' || parseFloat(t) >= 0

export const ConfigEnvioForm: React.FC<Props> = ({ compacto = false, onGuardado }) => {
  const { caficultorId, isDemo, toast, productos } = useCaficultorContext()
  // Consejo según el café que vende; si aún no publica nada, los dos
  const cafes = useMemo<Cafe[]>(() => {
    const suyos = (['tostado', 'verde'] as const).filter(c => (productos ?? []).some(p => esVerde(p) === (c === 'verde')))
    return suyos.length ? suyos : ['tostado', 'verde']
  }, [productos])
  // Desde cuántos kg se sugiere. Con café verde, más: 3 kg de verde no pagan el envío
  const KG_AGENCIA = cafes.includes('verde') ? '15' : '3', KG_DOMICILIO = cafes.includes('verde') ? '15' : '5'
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
  const [agencias, setAgencias] = useState<Record<string, AgenciaForm>>({})
  const [guardadas, setGuardadas] = useState<Record<string, AgenciaInfo>>({})
  const [origenGuardado, setOrigenGuardado] = useState('')
  const [origenTextoGuardado, setOrigenTextoGuardado] = useState('')
  const [gratisAgencia, setGratisAgencia] = useState(false)
  const [kgAgencia, setGratisAgenciaKg] = useState<string | null>(null)   // null: el sugerido
  const [gratisDomicilio, setGratisDomicilio] = useState(false)
  const [kgDomicilio, setGratisDomicilioKg] = useState<string | null>(null)
  const gratisAgenciaKg = kgAgencia ?? KG_AGENCIA, gratisDomicilioKg = kgDomicilio ?? KG_DOMICILIO
  const [tarifaAgencia, setTarifaAgencia] = useState('')
  const [tarifaDomicilio, setTarifaDomicilio] = useState('')
  const [precio, setPrecio] = useState<'auto' | 'fija'>('auto')
  const [vista, setVista] = useState<'bolsa' | 'otro'>('bolsa')
  const [avanzado, setAvanzado] = useState(false)

  useEffect(() => {
    let vivo = true
    ;(isDemo ? demoFetchLogisticaCaficultor(caficultorId) : fetchLogisticaCaficultor(caficultorId)).then(log => {
      if (!vivo) return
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
          domicilio: det?.permiteDomicilio ?? log.agenciasPermiteDomicilio?.[id] ?? false,
          precioDom: det?.precioDomicilioSoles ? String(det.precioDomicilioSoles) : '',
          diasMin: String(det?.diasMin ?? 2), diasMax: String(det?.diasMax ?? 4),
        }
        info[id] = { id, nombre: det?.nombre ?? log.agenciasMap?.[id] ?? id, direccion: det?.direccion, horario: det?.horario }
      }
      // Antes se podían marcar varias a domicilio: queda una, la que tenga precio o la primera
      const propias = [...ids].filter(id => form[id].activa && form[id].domicilio && !agenciaAutomatica(info[id]))
      const queda = propias.find(id => form[id].precioDom) ?? propias[0]
      for (const id of ids) if (id !== queda) form[id].domicilio = false
      setAgencias(form)
      setGuardadas(info)
      const gratis = (activo: boolean | undefined, kg: number | undefined, setActivo: (v: boolean) => void, setKg: (v: string) => void) => {
        setActivo(!!activo)
        if (activo && kg) setKg(String(kg))
      }
      gratis(log.gratisAgenciaActivo, log.gratisAgenciaKg, setGratisAgencia, setGratisAgenciaKg)
      gratis(log.gratisDomicilioActivo, log.gratisDomicilioKg, setGratisDomicilio, setGratisDomicilioKg)
      if (log.tarifaFijaAgenciaSoles || log.tarifaFijaDomicilioSoles) setPrecio('fija')
      if (log.tarifaFijaAgenciaSoles) setTarifaAgencia(String(log.tarifaFijaAgenciaSoles))
      if (log.tarifaFijaDomicilioSoles) setTarifaDomicilio(String(log.tarifaFijaDomicilioSoles))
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
    if (mismoOrigen) for (const [id, f] of Object.entries(agencias)) if (f.activa && !m.has(id)) m.set(id, guardadas[id] ?? { id, nombre: id })
    return [...m.values()]
  }, [delDistrito, escritas, mismoOrigen, agencias, guardadas])

  const ag = (id: string): AgenciaForm => agencias[id] ?? { activa: false, domicilio: false, precioDom: '', diasMin: '2', diasMax: '4' }
  const setAg = (id: string, cambio: Partial<AgenciaForm>) => setAgencias(prev => ({ ...prev, [id]: { ...ag(id), ...cambio } }))
  const activas = listaAgencias.filter(a => ag(a.id).activa)
  // Qué pasa con el domicilio según lo que marcó: así lo sabe antes de recibir pedidos
  const hayOlva = activas.some(a => agenciaAutomatica(a)?.aDomicilio)
  const domPropia = activas.find(a => !agenciaAutomatica(a) && ag(a.id).domicilio)
  const tarifaDom = precio === 'fija' ? tarifaSoles(tarifaDomicilio) || 0 : 0   // con tarifa fija a domicilio, manda esa
  const precioPropia = domPropia ? tarifaDom || Math.max(0, parseFloat(ag(domPropia.id).precioDom) || 0) : 0
  /** Quién lleva las entregas a domicilio; sin agencia no se ofrecen. */
  const agDomicilio = hayOlva ? 'Olva Courier' : domPropia?.nombre
  const textoDomicilio = hayOlva ? `Domicilio: sí, por Olva Courier, en pedidos de hasta ${MAX_KG_DOMICILIO} kg.`
    : domPropia ? precioPropia
      ? `Domicilio: sí, por ${domPropia.nombre}, a ${solesEnvio(Math.round(precioPropia * 100))} en pedidos de hasta ${MAX_KG_COBRO} kg.`
      : `Domicilio: falta el precio de ${domPropia.nombre}. Escríbelo en Opciones avanzadas para ofrecerlo.`
      : 'Domicilio: no lo ofreces, quien compra recoge en agencia. Para ofrecerlo, marca Olva Courier o en Opciones avanzadas indica qué agencia tuya lo entrega y a qué precio.'
  /** Solo una agencia lleva a domicilio además de Olva: así el caficultor sabe siempre por cuál va. */
  const marcarDomicilio = (id: string, v: boolean) => setAgencias(prev => ({
    ...Object.fromEntries(Object.entries(prev).map(([k, f]) => [k, { ...f, domicilio: false }])), [id]: { ...ag(id), domicilio: v },
  }))

  function elegirDepto(v: string) { setEscritas([]); setDepto(v); setProv(''); setDist(''); setProvLibre(false); setDistLibre(false) }
  function elegirProv(v: string) { setEscritas([]); setProv(v); setDist(''); setProvLibre(false); setDistLibre(false) }

  function agregarOtra() {
    const nombre = otraAgencia.trim().replace(/\s+/g, ' ')
    if (nombre.length < 3) { toast('Escribe el nombre de la agencia', 'error'); return }
    const ya = listaAgencias.find(a => norm(a.nombre) === norm(nombre))
    const a = ya ?? { id: `otra-${slug(nombre)}`, nombre }
    if (!ya) setEscritas(prev => [...prev, a])
    setAg(a.id, { activa: true })
    setOtraAgencia('')
  }

  /** Devuelve el primer problema para guardar, o null. `todo`: también revisa el paso «Precio». */
  function problema(todo: boolean): string | null {
    if (!hayOrigen) return 'Indica en qué distrito dejas tus envíos'
    if (!activas.length) return 'Activa al menos una agencia para que te puedan comprar con envío'
    if (!todo) return null
    for (const a of activas) {
      const min = parseInt(ag(a.id).diasMin), max = parseInt(ag(a.id).diasMax)
      if (!(min > 0) || !(max >= min)) return `Revisa los días de entrega de ${a.nombre}`
    }
    // También con el interruptor apagado: si no, se guardaría otro número sin avisar
    if (!kgValido(gratisAgenciaKg)) return parseFloat(gratisAgenciaKg) > MAX_KG_PEDIDO ? `Gratis a agencia: máximo ${MAX_KG_PEDIDO} kg` : 'Gratis a agencia: mínimo 0.25 kg'
    if (agDomicilio && !kgValido(gratisDomicilioKg)) return parseFloat(gratisDomicilioKg) > MAX_KG_PEDIDO ? `Gratis a domicilio: máximo ${MAX_KG_PEDIDO} kg` : 'Gratis a domicilio: mínimo 0.25 kg'
    if (domPropia && !precioPropia) return `Escribe el precio a domicilio de ${domPropia.nombre}`
    if (precio === 'fija' && !(tarifaSoles(tarifaAgencia) > 0)) return 'Escribe tu tarifa fija por pedido'
    if (precio === 'fija' && !tarifaValida(tarifaDomicilio)) return 'Revisa la tarifa a domicilio'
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
      agenciasActivas[a.id] = f.activa
      const auto = agenciaAutomatica(a)
      const domicilio = auto ? auto.aDomicilio : f.domicilio   // Olva: según el destino
      agenciasPermiteDomicilio[a.id] = f.activa && domicilio
      if (f.activa) {
        const min = auto ? DIAS_ENTREGA.min : parseInt(f.diasMin) > 0 ? parseInt(f.diasMin) : 2
        const max = auto ? DIAS_ENTREGA.max : parseInt(f.diasMax) >= min ? parseInt(f.diasMax) : Math.max(min, 4)
        agenciasDetalle[a.id] = {
          id: a.id, nombre: a.nombre,
          // Firestore no acepta undefined: solo se guardan si existen
          ...(a.direccion ? { direccion: a.direccion } : {}),
          ...(a.horario ? { horario: a.horario } : {}),
          permiteRecojo: true, permiteDomicilio: domicilio, diasMin: min, diasMax: max,
          ...(!auto && f.domicilio && parseFloat(f.precioDom) > 0 ? { precioDomicilioSoles: parseFloat(f.precioDom) } : {}),
        }
      }
    }
    const kg = (t: string, sugerido: string) => kgValido(t) ? parseFloat(t) : parseFloat(sugerido)
    const tarifa = (t: string) => precio === 'fija' && tarifaValida(t) ? tarifaSoles(t) : 0
    const input: SaveLogisticaInput = {
      caficultorId,
      ubigeo: inei ?? `${slug(depto)}/${slug(prov)}/${slug(dist)}`,
      departamento: depto.trim(), provincia: prov.trim(), distrito: dist.trim(),
      agencias: activas.map(a => a.id),
      agenciasMap, agenciasActivas, agenciasPermiteDomicilio, agenciasDetalle,
      gratisAgenciaActivo: gratisAgencia, gratisAgenciaKg: kg(gratisAgenciaKg, KG_AGENCIA),
      gratisDomicilioActivo: gratisDomicilio && !!agDomicilio, gratisDomicilioKg: kg(gratisDomicilioKg, KG_DOMICILIO),
      tarifaFijaAgenciaSoles: tarifa(tarifaAgencia), tarifaFijaDomicilioSoles: tarifa(tarifaDomicilio),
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
      {([[0, '1 · Agencias'], [1, '2 · Precio']] as const).map(([id, txt]) => {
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
        return opcion(ag(a.id).activa, () => setAg(a.id, { activa: !ag(a.id).activa }), a.nombre, <>
          {detalle && <small style={sub}>{detalle}</small>}
          <small style={{ ...sub, color: 'var(--tw-sage)', fontWeight: 600 }}>{agenciaAutomatica(a) ? 'Precio automático' : 'Precio referencial, se paga al recoger'}</small>
        </>, a.id)
      })}
      {activas.length > 0 && <div data-domicilio style={ayuda}>🏠 {textoDomicilio}</div>}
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

  // ── Precio ───────────────────────────────────────────────────────────────────
  const fija = precio === 'fija'
  const tarifaCents = Math.round((tarifaSoles(tarifaAgencia) || 0) * 100)
  const hayAutomatica = activas.some(agenciaAutomatica)

  function vistaPrevia() {
    const e = EJEMPLOS[vista === 'bolsa' ? 'bolsa' : fija ? 'pack' : 'saco']
    const chico = e.kg <= MAX_KG_COBRO
    const gratis = gratisAgencia && kgValido(gratisAgenciaKg) && e.kg >= parseFloat(gratisAgenciaKg)
    const sinTarifa = fija && !(tarifaCents > 0)
    const cobra = chico && (fija || hayAutomatica)
    const envio = gratis || !cobra ? 0 : fija ? tarifaCents : e.agencia + MARGEN_CENTS
    const falta = e.agencia - tarifaCents
    const nota = gratis && !chico ? `Tú pagas la agencia: ${solesEnvio(e.agencia)} aprox. por Shalom, la más barata.`
      : gratis ? 'Tú pagas el envío en la agencia. No se te devuelve.'
      : !cobra ? <>No pagas el envío. En la agencia marca <b>Pago en destino</b>: quien compra lo paga al recoger.</>
        : fija ? <>Pagas la agencia y recibes {solesEnvio(tarifaCents)} con tu pago. En este envío la agencia cobra {solesEnvio(e.agencia)} aprox.{falta > 0 && <b> Tú pones {solesEnvio(falta)}.</b>}</>
          : <>Pagas la agencia al despachar y recibes los {solesEnvio(envio)} completos junto con tu pago.</>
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
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          {([['bolsa', EJEMPLOS.bolsa], ['otro', fija ? EJEMPLOS.pack : EJEMPLOS.saco]] as const).map(([v, x]) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} style={{
              flex: 1, padding: '8px 4px', borderRadius: 7, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
              border: `1px solid ${vista === v ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: 'none', color: vista === v ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
            }}>{x.nombre}</button>
          ))}
        </div>
        {fila('Café', solesEnvio(e.cafe))}
        {fila('Envío Jaén → Lima', gratis ? 'Gratis' : sinTarifa ? 'Escribe tu tarifa' : cobra ? solesEnvio(envio) : `${solesEnvio(e.agencia)} aprox.`)}
        {!cobra && !gratis && fila('Cómo se paga el envío', 'En la agencia, al recoger')}
        {fila('Paga ahora en la app', solesEnvio(e.cafe + envio), true)}
        {!sinTarifa && <p style={{ ...ayuda, fontSize: 11, marginTop: 8 }}><b>Para ti:</b> {nota}</p>}
      </div>
    )
  }

  const reglaGratis = (modo: 'agencia' | 'domicilio', titulo: string, kg: string, setKg: (v: string) => void, activo: boolean, setActivo: (v: boolean) => void, idBase: string, sugerido: string, detalle = 'Lo pagas tú', puede = true) => {
    return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--tw-text)' }}>
        {titulo}<small style={{ ...sub, fontWeight: 400 }}>{detalle}</small>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, fontSize: 11, color: 'var(--tw-text-muted)' }}>
        Desde
        <input id={`${idBase}-kg`} type="number" min={0.25} max={MAX_KG_PEDIDO} step={0.25} aria-label={`${titulo}: desde cuántos kg`} style={kgInp} inputMode="decimal" value={kg} onChange={e => setKg(e.target.value)} />
        kg
        <label style={{ position: 'relative', display: 'inline-block', width: 34, height: 18, cursor: puede ? 'pointer' : 'not-allowed', opacity: puede ? 1 : .5 }}>
          <input type="checkbox" role="switch" aria-label={titulo} checked={activo} disabled={!puede} onChange={e => setActivo(e.target.checked)} style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }} />
          <span style={{ position: 'absolute', inset: 0, borderRadius: 9, background: activo ? 'var(--tw-sage)' : 'var(--tw-border)', transition: 'background .2s' }} />
          <span style={{ position: 'absolute', top: 2, left: 2, width: 14, height: 14, borderRadius: '50%', background: '#fff', transition: 'transform .2s', transform: activo ? 'translateX(16px)' : 'none' }} />
        </label>
      </div>
      {puede && !kgValido(kg)
        ? <small role="alert" style={{ flexBasis: '100%', fontSize: 11, color: 'var(--tw-error)' }}>
            {parseFloat(kg) > MAX_KG_PEDIDO ? `El máximo es ${MAX_KG_PEDIDO} kg.` : 'Escribe desde cuántos kg, mínimo 0.25.'}
          </small>
        : puede && !activo && kg !== sugerido && <small style={{ flexBasis: '100%', fontSize: 11, color: 'var(--tw-terra)' }}>Está apagado. Actívalo para dar el envío gratis.</small>}
      {puede && kgValido(kg) && cafes.map(cafe => {
        const consejo = consejoGratis(modo, cafe, parseFloat(kg))
        return (
          <div key={cafe} data-consejo={`${modo}-${cafe}`} style={{ flexBasis: '100%', fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)', padding: '7px 9px', borderRadius: 7, background: 'var(--tw-bg)', borderLeft: `3px solid ${consejo.conviene ? 'var(--tw-sage)' : 'var(--tw-terra)'}` }}>
            <b style={{ color: 'var(--tw-text)' }}>{consejo.conviene ? '✓' : '⚠'} Café {cafe}:</b> {consejo.texto}
          </div>
        )
      })}
    </div>
    )
  }

  const campoTarifa = (id: string, etiqueta: string, valor: string, setValor: (v: string) => void, ej: string) => (
    <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12, fontWeight: 600, color: 'var(--tw-text)', padding: '6px 2px' }}>
      {etiqueta}
      <span style={{ whiteSpace: 'nowrap' }}>S/ <input id={id} type="number" min={0} step={0.5} inputMode="decimal" placeholder={ej} style={{ ...kgInp, width: 70 }} value={valor} onChange={e => setValor(e.target.value)} /></span>
    </label>
  )

  const resumen = [
    gratisAgencia ? `Envío gratis a agencia desde ${gratisAgenciaKg} kg` : '',
    gratisDomicilio && agDomicilio ? `Envío gratis a domicilio desde ${gratisDomicilioKg} kg` : '',
  ].filter(Boolean).join(' · ') || 'Días de entrega, domicilio y envío gratis'
  const subtitulo: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', margin: '16px 0 4px' }

  const paso1 = (
    <div className={compacto ? undefined : 'envio-precio'} style={{ display: 'grid', gap: compacto ? 0 : 16, alignItems: 'start' }}>
      {/* En el celular la vista previa va debajo */}
      <style>{`.envio-precio { grid-template-columns: minmax(0, 1fr) 300px } @media (max-width: 860px) { .envio-precio { grid-template-columns: minmax(0, 1fr) } }`}</style>
      <div>
        <div style={card}>
          <div style={cardTitle}><Paso txt="a" />Precio del envío</div>
          {opcion(!fija, () => { setPrecio('auto'); setVista('bolsa') }, 'Calcular el precio por mí', <small style={sub}>Recomendado. No tienes que saber cuánto cuesta cada envío.</small>, 'auto')}
          {opcion(fija, () => { setPrecio('fija'); setVista('bolsa') }, 'Cobrar una tarifa fija', <small style={sub}>Solo para pedidos de hasta {MAX_KG_COBRO} kg. Si la agencia cobra más, tú pagas la diferencia.</small>, 'fija')}
          {fija && campoTarifa('tarifa-agencia', 'Tarifa por pedido', tarifaAgencia, setTarifaAgencia, '15')}
          {fija && campoTarifa('tarifa-domicilio', 'A domicilio (opcional)', tarifaDomicilio, setTarifaDomicilio, '25')}
          {fija && tarifaSoles(tarifaDomicilio) > 0 && <div style={ayuda}>{agDomicilio ? `La entrega va por ${agDomicilio}.` : 'Para cobrarla, marca Olva Courier o, en Opciones avanzadas, qué agencia tuya entrega a domicilio.'}</div>}
          <div style={{ ...notaSage, fontSize: 11, marginTop: 8 }}>
            <b>Hasta {MAX_KG_COBRO} kg:</b> {fija ? 'quien compra paga tu tarifa en la app, con cualquier agencia.' : 'con Shalom y Olva, quien compra paga el envío en la app.'}
            <br /><b>{fija ? `Más de ${MAX_KG_COBRO} kg:` : `Más de ${MAX_KG_COBRO} kg, o con otras agencias:`}</b> ve un precio referencial y paga al recoger{gratisAgencia && ', salvo que le toque envío gratis'}.
          </div>
          {!fija && <p style={{ ...ayuda, fontSize: 11, marginTop: 8 }}>Para que los negocios te pidan muestras necesitas una tarifa fija.</p>}
        </div>
        {compacto && vistaPrevia()}
        <details style={card} open={avanzado} onToggle={e => setAvanzado(e.currentTarget.open)}>
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>Opciones avanzadas<small style={{ ...sub, fontWeight: 400 }}>{resumen}</small></summary>
          <div style={subtitulo}>Días de entrega y domicilio</div>
          {!activas.length && <p style={ayuda}>Marca al menos una agencia en «1 · Agencias».</p>}
          {activas.map(a => {
            const f = ag(a.id), auto = agenciaAutomatica(a)
            return (
              <div key={a.id} data-dias={a.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--tw-border)', fontSize: 12, color: 'var(--tw-text)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: auto ? 0 : 8 }}>{a.nombre}{auto && <span style={{ fontSize: 11, color: 'var(--tw-sage)' }}>Automático</span>}</div>
                {auto ? <>
                  <small style={sub}>Llega en {DIAS_ENTREGA.min} a {DIAS_ENTREGA.max} días hábiles aprox.</small>
                  <small style={sub}>{auto.aDomicilio ? 'Recojo en agencia y entrega a domicilio, según el destino.' : 'Solo recojo en agencia.'}</small>
                </> : <>
                  <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 8 }}>
                    <div>
                      <label style={lbl} htmlFor={`dias-min-${a.id}`}>Días mínimos</label>
                      <input id={`dias-min-${a.id}`} style={inp} inputMode="numeric" value={f.diasMin} onChange={e => setAg(a.id, { diasMin: e.target.value })} />
                    </div>
                    <div>
                      <label style={lbl} htmlFor={`dias-max-${a.id}`}>Días máximos</label>
                      <input id={`dias-max-${a.id}`} style={inp} inputMode="numeric" value={f.diasMax} onChange={e => setAg(a.id, { diasMax: e.target.value })} />
                    </div>
                  </div>
                  {chk(f.domicilio, v => marcarDomicilio(a.id, v), <span>También entrega a domicilio
                    <small style={sub}>{hayOlva ? 'Se usa si Olva no llega.' : `Olva no está marcada: tus entregas a domicilio irán por ${a.nombre}.`}</small></span>)}
                  {f.domicilio && (tarifaDom > 0 ? <div style={ayuda}>Cobras tu tarifa a domicilio, {solesEnvio(Math.round(tarifaDom * 100))}.</div> : <>
                    {campoTarifa(`precio-dom-${a.id}`, 'Precio a domicilio', f.precioDom, v => setAg(a.id, { precioDom: v }), '20')}
                    {parseFloat(f.precioDom) > 0 ? <div style={ayuda}>Por pedido de hasta {MAX_KG_COBRO} kg. Quien compra lo paga en la app.</div>
                      : <div role="alert" style={{ ...ayuda, color: 'var(--tw-terra)' }}>Escribe el precio para ofrecer la entrega a domicilio.</div>}
                  </>)}
                </>}
              </div>
            )
          })}
          <div style={subtitulo}>Envío gratis por cantidad</div>
          {reglaGratis('agencia', 'Envío gratis a agencia', gratisAgenciaKg, setGratisAgenciaKg, gratisAgencia, setGratisAgencia, 'gratis-agencia', KG_AGENCIA)}
          {reglaGratis('domicilio', 'Envío gratis a domicilio', gratisDomicilioKg, setGratisDomicilioKg, gratisDomicilio && !!agDomicilio, setGratisDomicilio, 'gratis-domicilio', KG_DOMICILIO,
            agDomicilio ? `Lo pagas tú. Lo lleva ${agDomicilio}` : 'Primero marca Olva Courier o una agencia que entregue a domicilio', !!agDomicilio)}
          <p style={{ ...ayuda, fontSize: 11, marginTop: 8 }}>Ejemplos de Jaén a Lima, con café tostado a S/ 75 el kilo y verde a S/ 28. El envío gratis vale para todo tu café y va por la agencia más barata que llegue al destino; si quien compra prefiere otra, la paga.</p>
        </details>
        <button
          style={{ ...btnSage, opacity: guardando ? .6 : 1, cursor: guardando ? 'wait' : 'pointer' }} disabled={guardando}
          onClick={async () => {
            if (await guardar(true)) { toast('Configuración guardada', 'ok'); onGuardado?.() }
            else if (problema(true)?.match(/días|gratis|Gratis|precio a domicilio/)) setAvanzado(true)
          }}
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
