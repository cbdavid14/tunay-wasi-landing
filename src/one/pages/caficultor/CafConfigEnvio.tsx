import React, { useEffect, useMemo, useState } from 'react'
import { useCaficultorContext } from './_shared/CafLayout'
import { fetchLogisticaCaficultor, fetchUbigeos, saveLogisticaCaficultor } from '../../service'
import { demoFetchLogisticaCaficultor, demoFetchUbigeos, demoSaveLogisticaCaficultor } from '../../demoService'
import type { AgenciaLogisticaONE, SaveLogisticaInput, UbigeoONE } from '../../types'

// Configuración de envío del caficultor (SHP-03, business-rules §10).
// Se guarda en one_usuarios/{id}.caficultor.logistica y la usa calcularEnvio (src/one/envio.ts) en el checkout.

const inp: React.CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 7, border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase',
  letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const sec: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700, color: 'var(--tw-text)',
  margin: '18px 0 10px', paddingBottom: 6, borderBottom: '1px solid var(--tw-border)',
}
const card: React.CSSProperties = {
  border: '1px solid var(--tw-border)', borderRadius: 9, padding: 12, background: 'var(--tw-card)', marginBottom: 8,
}
const ayuda: React.CSSProperties = { fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.5, margin: '4px 0 0' }

const AGENCIAS_BASE: Array<{ id: string; nombre: string }> = [
  { id: 'olva', nombre: 'Olva Courier' },
  { id: 'shalom', nombre: 'Shalom' },
  { id: 'servientrega', nombre: 'Servientrega' },
]

interface AgenciaForm { activa: boolean; domicilio: boolean; diasMin: string; diasMax: string }

const slug = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')

const TabEnvio: React.FC = () => {
  const { caficultorId, isDemo, toast } = useCaficultorContext()
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [ubigeos, setUbigeos] = useState<UbigeoONE[]>([])
  const [depto, setDepto] = useState('')
  const [prov, setProv] = useState('')
  const [dist, setDist] = useState('')
  const [agencias, setAgencias] = useState<Record<string, AgenciaForm>>({})
  const [gratisAgencia, setGratisAgencia] = useState(false)
  const [gratisAgenciaKg, setGratisAgenciaKg] = useState('5')
  const [gratisDomicilio, setGratisDomicilio] = useState(false)
  const [gratisDomicilioKg, setGratisDomicilioKg] = useState('15')
  const [tarifaAgencia, setTarifaAgencia] = useState('15')
  const [tarifaDomicilio, setTarifaDomicilio] = useState('25')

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
      const form: Record<string, AgenciaForm> = {}
      const ids = new Set([...Object.keys(log.agenciasActivas ?? {}), ...(log.agencias ?? [])])
      for (const id of ids) {
        const det = log.agenciasDetalle?.[id]
        form[id] = {
          activa: log.agenciasActivas?.[id] ?? (log.agencias ?? []).includes(id),
          domicilio: det?.permiteDomicilio ?? log.agenciasPermiteDomicilio?.[id] ?? false,
          diasMin: String(det?.diasMin ?? 2), diasMax: String(det?.diasMax ?? 4),
        }
      }
      setAgencias(form)
      if (log.gratisAgenciaActivo !== undefined) setGratisAgencia(log.gratisAgenciaActivo)
      if (log.gratisAgenciaKg !== undefined) setGratisAgenciaKg(String(log.gratisAgenciaKg))
      if (log.gratisDomicilioActivo !== undefined) setGratisDomicilio(log.gratisDomicilioActivo)
      if (log.gratisDomicilioKg !== undefined) setGratisDomicilioKg(String(log.gratisDomicilioKg))
      if (log.tarifaFijaAgenciaSoles !== undefined) setTarifaAgencia(String(log.tarifaFijaAgenciaSoles))
      if (log.tarifaFijaDomicilioSoles !== undefined) setTarifaDomicilio(String(log.tarifaFijaDomicilioSoles))
    }).catch(() => toast('No pudimos cargar tu configuración de envío', 'error'))
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [caficultorId, isDemo])

  const departamentos = useMemo(() => [...new Set(ubigeos.map(u => u.departamento))].sort(), [ubigeos])
  const provincias = useMemo(() => [...new Set(ubigeos.filter(u => u.departamento === depto).map(u => u.provincia))].sort(), [ubigeos, depto])
  const distritos = useMemo(() => ubigeos.filter(u => u.departamento === depto && u.provincia === prov), [ubigeos, depto, prov])
  const ubigeoSel = distritos.find(u => u.distrito === dist)
  const conLista = ubigeos.length > 0

  // Agencias a mostrar: las del distrito (si hay lista) + las de siempre + las que ya tenía guardadas.
  const listaAgencias = useMemo(() => {
    const m = new Map<string, string>()
    for (const a of ubigeoSel?.agencias ?? []) m.set(a.id, a.nombre)
    for (const a of AGENCIAS_BASE) if (!m.has(a.id)) m.set(a.id, a.nombre)
    for (const id of Object.keys(agencias)) if (!m.has(id)) m.set(id, id)
    return [...m.entries()].map(([id, nombre]) => ({ id, nombre }))
  }, [ubigeoSel, agencias])

  const ag = (id: string): AgenciaForm => agencias[id] ?? { activa: false, domicilio: false, diasMin: '2', diasMax: '4' }
  const setAg = (id: string, cambio: Partial<AgenciaForm>) => setAgencias(prev => ({ ...prev, [id]: { ...ag(id), ...cambio } }))

  async function guardar() {
    if (!depto.trim() || !prov.trim() || !dist.trim()) { toast('Indica desde dónde envías: departamento, provincia y distrito', 'error'); return }
    const activas = listaAgencias.filter(a => ag(a.id).activa)
    if (!activas.length) { toast('Activa al menos una agencia para que te puedan comprar con envío', 'error'); return }
    for (const a of activas) {
      const min = parseInt(ag(a.id).diasMin), max = parseInt(ag(a.id).diasMax)
      if (!(min > 0) || !(max >= min)) { toast(`Revisa los días de entrega de ${a.nombre}`, 'error'); return }
    }
    const kgA = parseFloat(gratisAgenciaKg), kgD = parseFloat(gratisDomicilioKg)
    const tA = parseFloat(tarifaAgencia), tD = parseFloat(tarifaDomicilio)
    if (gratisAgencia && !(kgA > 0)) { toast('Indica desde cuántos kg el envío a agencia es gratis', 'error'); return }
    if (gratisDomicilio && !(kgD > 0)) { toast('Indica desde cuántos kg el envío a domicilio es gratis', 'error'); return }
    if (!(tA >= 0) || !(tD >= 0)) { toast('Revisa las tarifas de envío', 'error'); return }

    const agenciasMap: Record<string, string> = {}
    const agenciasActivas: Record<string, boolean> = {}
    const agenciasPermiteDomicilio: Record<string, boolean> = {}
    const agenciasDetalle: Record<string, AgenciaLogisticaONE> = {}
    for (const a of listaAgencias) {
      const f = ag(a.id)
      agenciasMap[a.id] = a.nombre
      agenciasActivas[a.id] = f.activa
      agenciasPermiteDomicilio[a.id] = f.activa && f.domicilio
      if (f.activa) {
        agenciasDetalle[a.id] = {
          id: a.id, nombre: a.nombre, permiteDomicilio: f.domicilio,
          diasMin: parseInt(f.diasMin), diasMax: parseInt(f.diasMax),
        }
      }
    }
    const input: SaveLogisticaInput = {
      caficultorId,
      ubigeo: ubigeoSel?.id ?? `${slug(depto)}/${slug(prov)}/${slug(dist)}`,
      departamento: depto.trim(), provincia: prov.trim(), distrito: dist.trim(),
      agencias: activas.map(a => a.id),
      agenciasMap, agenciasActivas, agenciasPermiteDomicilio, agenciasDetalle,
      gratisAgenciaActivo: gratisAgencia, gratisAgenciaKg: kgA || 5,
      gratisDomicilioActivo: gratisDomicilio, gratisDomicilioKg: kgD || 15,
      tarifaFijaAgenciaSoles: tA, tarifaFijaDomicilioSoles: tD,
    }
    setGuardando(true)
    try {
      if (isDemo) await demoSaveLogisticaCaficultor(input)
      else await saveLogisticaCaficultor(input)
      toast('Configuración de envío guardada', 'ok')
    } catch (e) {
      toast(e instanceof Error ? `No se pudo guardar: ${e.message}` : 'No se pudo guardar', 'error')
    } finally { setGuardando(false) }
  }

  if (cargando) return <p style={ayuda}>Cargando tu configuración de envío…</p>

  const chk = (checked: boolean, onChange: (v: boolean) => void, texto: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--tw-text)', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /> {texto}
    </label>
  )

  return (
    <div>
      <div style={sec}>Desde dónde envías</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        <div>
          <span style={lbl}>Departamento</span>
          {conLista
            ? <select style={inp} value={depto} onChange={e => { setDepto(e.target.value); setProv(''); setDist('') }}>
                <option value="">Elige…</option>
                {departamentos.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            : <input style={inp} value={depto} onChange={e => setDepto(e.target.value)} placeholder="Cusco" />}
        </div>
        <div>
          <span style={lbl}>Provincia</span>
          {conLista
            ? <select style={inp} value={prov} disabled={!depto} onChange={e => { setProv(e.target.value); setDist('') }}>
                <option value="">Elige…</option>
                {provincias.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            : <input style={inp} value={prov} onChange={e => setProv(e.target.value)} placeholder="La Convención" />}
        </div>
        <div>
          <span style={lbl}>Distrito</span>
          {conLista
            ? <select style={inp} value={dist} disabled={!prov} onChange={e => setDist(e.target.value)}>
                <option value="">Elige…</option>
                {distritos.map(u => <option key={u.id} value={u.distrito}>{u.distrito}</option>)}
              </select>
            : <input style={inp} value={dist} onChange={e => setDist(e.target.value)} placeholder="Santa Ana" />}
        </div>
      </div>

      <div style={sec}>Agencias con las que envías</div>
      {listaAgencias.map(a => {
        const f = ag(a.id)
        return (
          <div key={a.id} style={{ ...card, opacity: f.activa ? 1 : 0.75 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {chk(f.activa, v => setAg(a.id, { activa: v }), a.nombre)}
              {f.activa && chk(f.domicilio, v => setAg(a.id, { domicilio: v }), 'También entrega a domicilio')}
            </div>
            {f.activa && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                  <span style={lbl}>Días hábiles, mínimo</span>
                  <input style={inp} inputMode="numeric" value={f.diasMin} onChange={e => setAg(a.id, { diasMin: e.target.value })} />
                </div>
                <div style={{ flex: 1 }}>
                  <span style={lbl}>Máximo</span>
                  <input style={inp} inputMode="numeric" value={f.diasMax} onChange={e => setAg(a.id, { diasMax: e.target.value })} />
                </div>
              </div>
            )}
          </div>
        )
      })}

      <div style={sec}>Cuánto paga el comprador por el envío</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <div style={card}>
          <span style={lbl}>Recojo en agencia (S/)</span>
          <input style={inp} inputMode="decimal" value={tarifaAgencia} onChange={e => setTarifaAgencia(e.target.value)} />
          <div style={{ marginTop: 8 }}>{chk(gratisAgencia, setGratisAgencia, 'Gratis desde cierto peso')}</div>
          {gratisAgencia && (
            <div style={{ marginTop: 6 }}>
              <span style={lbl}>Gratis desde (kg)</span>
              <input style={inp} inputMode="decimal" value={gratisAgenciaKg} onChange={e => setGratisAgenciaKg(e.target.value)} />
            </div>
          )}
        </div>
        <div style={card}>
          <span style={lbl}>Entrega a domicilio (S/)</span>
          <input style={inp} inputMode="decimal" value={tarifaDomicilio} onChange={e => setTarifaDomicilio(e.target.value)} />
          <div style={{ marginTop: 8 }}>{chk(gratisDomicilio, setGratisDomicilio, 'Gratis desde cierto peso')}</div>
          {gratisDomicilio && (
            <div style={{ marginTop: 6 }}>
              <span style={lbl}>Gratis desde (kg)</span>
              <input style={inp} inputMode="decimal" value={gratisDomicilioKg} onChange={e => setGratisDomicilioKg(e.target.value)} />
            </div>
          )}
        </div>
      </div>
      <p style={ayuda}>
        Lo que cobras de envío se suma al total del comprador y te llega con el pago del pedido.
        Si lo das gratis, el envío corre por tu cuenta. En pedidos de café verde (B2B) el flete se coordina aparte.
      </p>

      <button
        onClick={guardar}
        disabled={guardando}
        style={{
          marginTop: 14, padding: '10px 18px', borderRadius: 8, border: 'none', background: 'var(--tw-sage)',
          color: '#fff', fontSize: 12, fontWeight: 700, cursor: guardando ? 'wait' : 'pointer', fontFamily: 'Montserrat, sans-serif',
        }}
      >
        {guardando ? 'Guardando…' : 'Guardar configuración de envío'}
      </button>
    </div>
  )
}

export default TabEnvio
