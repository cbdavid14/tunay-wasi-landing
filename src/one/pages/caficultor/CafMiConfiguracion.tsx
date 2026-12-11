import React, { useState, useEffect, type ReactNode } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { db } from '../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { updateDireccionesNegocio } from '../../service'
import type { UsuarioONE, DireccionEnvioONE } from '../../types'

// ─── Estilos base ─────────────────────────────────────────────────────────────
const inpStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 7,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const secTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6,
  borderBottom: '1px solid var(--tw-border)',
}
const btnPrimary: React.CSSProperties = {
  padding: '8px 16px', borderRadius: 8, border: 'none',
  background: 'var(--tw-sage)', color: '#fff',
  fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}
const btnGhost: React.CSSProperties = {
  padding: '8px 16px', borderRadius: 8,
  border: '1px solid var(--tw-border)', background: 'transparent',
  color: 'var(--tw-text)', fontSize: 11, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}

// ─── Tabs disponibles ─────────────────────────────────────────────────────────
const TABS: Array<{ id: 'cobros' | 'envio' | 'direcciones' | 'notif' | 'seguridad'; icon: ReactNode; label: string }> = [
  { id: 'cobros',      icon: <NavIcon name="card" size={12} />,   label: 'Cobros' },
  { id: 'envio',       icon: <NavIcon name="truck" size={12} />,  label: 'Envío' },
  { id: 'direcciones', icon: <NavIcon name="pin" size={12} />,    label: 'Direcciones' },
  { id: 'notif',       icon: <NavIcon name="bell" size={12} />,   label: 'Notific.' },
  { id: 'seguridad',   icon: <NavIcon name="lock" size={12} />,   label: 'Seguridad' },
]
type TabId = (typeof TABS)[number]['id']

// ─── Tab: Cobros ──────────────────────────────────────────────────────────────
const TabCobros: React.FC = () => {
  const { caficultorId, toast } = useCaficultorContext()
  const [usuario, setUsuario] = useState<UsuarioONE | null>(null)
  const [cci,       setCci]       = useState('')
  const [yape,      setYape]      = useState('')
  const [banco,     setBanco]     = useState('')
  const [cuenta,    setCuenta]    = useState('')
  const [guardando, setGuardando] = useState(false)
  const [ini,       setIni]       = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'one_usuarios', caficultorId))
      .then(snap => { if (snap.exists()) setUsuario(snap.data() as UsuarioONE) })
      .catch(() => {})
  }, [caficultorId])

  useEffect(() => {
    if (!ini && usuario) {
      setCci(usuario.caficultor?.cci ?? '')
      setYape(usuario.caficultor?.numeroYape ?? '')
      setBanco(usuario.caficultor?.banco ?? '')
      setCuenta(usuario.caficultor?.numeroCuenta ?? '')
      setIni(true)
    }
  }, [usuario, ini])

  async function guardar() {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', caficultorId), {
        'caficultor.cci':          cci || null,
        'caficultor.numeroYape':   yape || null,
        'caficultor.banco':        banco || null,
        'caficultor.numeroCuenta': cuenta || null,
      })
      toast('Datos de cobro guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
    }
  }

  const sinCci = !cci

  return (
    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, maxWidth: 520 }}>

        {sinCci && (
          <div style={{
            padding: '10px 14px', borderRadius: 10, marginBottom: 16,
            background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)',
            fontSize: 11, color: 'var(--tw-text)',
          }}>
            ⚠️ Aún no registraste tu CCI. Sin él no podemos pagarte tus ventas.
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <div style={secTitle}>💳 Cobros</div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>CCI de tu cuenta *</label>
            <input
              style={inpStyle}
              value={cci}
              onChange={e => setCci(e.target.value)}
              placeholder="00219100XXXXXXXXXX25"
            />
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>
              Cuenta a tu nombre, 20 dígitos.
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Número Yape (opcional)</label>
            <input style={inpStyle} value={yape} onChange={e => setYape(e.target.value)} placeholder="+51 9XX XXX XXX" />
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Banco (opcional)</label>
            <select
              style={{ ...inpStyle, cursor: 'pointer' } as React.CSSProperties}
              value={banco}
              onChange={e => setBanco(e.target.value)}
            >
              <option value="">Seleccionar banco</option>
              {['BCP','Interbank','BBVA','Scotiabank','Banbif','Pichincha','GN BANK'].map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Número de cuenta (opcional)</label>
            <input style={inpStyle} value={cuenta} onChange={e => setCuenta(e.target.value)} placeholder="191-XXXXXXXXX-X-XX" />
          </div>

          <div style={{
            fontSize: 9, color: 'var(--tw-text-muted)',
            marginBottom: 12, lineHeight: 1.6,
          }}>
            TunayWasi envía los pagos confirmados a tu CCI dentro de las 24h.
          </div>
        </div>

        <div style={{
          fontSize: 9, color: 'var(--tw-text-muted)', padding: '8px 12px',
          background: 'rgba(143,175,138,.06)', border: '1px solid rgba(143,175,138,.15)',
          borderRadius: 7, marginBottom: 16, lineHeight: 1.6,
        }}>
          🚚 La configuración de envíos (origen, agencias, tarifas) se gestiona en la pestaña <strong>Envíos</strong>.
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button style={btnGhost} onClick={() => setIni(false)}>Cancelar</button>
          <button
            style={{ ...btnPrimary, opacity: guardando ? .6 : 1, cursor: guardando ? 'not-allowed' : 'pointer' }}
            onClick={guardar}
            disabled={guardando}
          >
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {/* Consejos */}
      <div style={{
        width: 220, flexShrink: 0,
        background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
        borderRadius: 10, padding: 14,
      }}>
        <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>
          💡 Consejos
        </div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', lineHeight: 1.7 }}>
          <div style={{ marginBottom: 8 }}>✅ <strong>Yape activo</strong> permite que los negocios confirmen sus pedidos más rápido.</div>
          <div style={{ marginBottom: 8 }}>🏦 El <strong>CCI</strong> es donde recibes el pago una vez que TunayWasi confirma la entrega.</div>
          <div>🚚 Configura tus agencias y tarifas en la pestaña <strong>Envíos</strong>.</div>
        </div>
      </div>
    </div>
  )
}

// ─── Tab: Envío — wizard 4 pasos ──────────────────────────────────────────────

const DEPART = ['Amazonas','Ayacucho','Cajamarca','Cusco','Huánuco','Junín','Puno','San Martín','Ucayali']
const PROVINCIAS: Record<string, string[]> = {
  Cajamarca: ['Cajamarca','Chota','Cutervo','Jaén','San Marcos','San Ignacio'],
  Cusco:     ['Cusco','La Convención','Calca','Urubamba','Quispicanchis'],
  Puno:      ['Puno','San Román','Azángaro','Melgar','Carabaya'],
  'San Martín': ['Moyobamba','San Martín','Lamas','Tocache','Bellavista'],
  Junín:     ['Satipo','Chanchamayo','Junín','Tarma'],
}
const DISTRITOS: Record<string, string[]> = {
  'La Convención': ['Echarate','Quillabamba','Santa Ana','Vilcabamba'],
  Jaén:            ['Jaén','Colasay','Huabal','Las Pirias'],
  Cajamarca:       ['Cajamarca','Baños del Inca','Llacanora'],
  Satipo:          ['Satipo','Mazamari','Pangoa'],
}

interface AgenciaConfig {
  nombre: string
  dir: string
  activa: boolean
  recogeAgencia: boolean
  domicilio: boolean
}

const AGENCIAS_INIT: AgenciaConfig[] = [
  { nombre: 'OLVA Courier',  dir: 'Av. Principal 234 · Lun–Sáb 8am–6pm', activa: true,  recogeAgencia: true, domicilio: true  },
  { nombre: 'GRT Express',   dir: 'Jr. Bolívar 89 · Lun–Dom 7am–8pm',    activa: true,  recogeAgencia: true, domicilio: false },
  { nombre: 'Shalom',        dir: 'Av. Comercio 128 · Lun–Sáb 7am–7pm',  activa: false, recogeAgencia: false, domicilio: false },
]

const STEPS = [
  { id: 0, label: '0 · Origen' },
  { id: 1, label: '1 · Lote'   },
  { id: 2, label: '2 · Courier'},
  { id: 3, label: '3 · Reglas' },
]

// sub-estilos propios del wizard
const cfgCard: React.CSSProperties = {
  background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 10, padding: 14, marginBottom: 12,
}
const cfgStepBadge = (done: boolean): React.CSSProperties => ({
  width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
  background: done ? 'var(--tw-sage)' : 'var(--tw-terra)',
  color: '#fff', fontSize: 9, fontWeight: 700,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
})
const cfgLbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.05em', display: 'block', marginBottom: 5,
}
const cfgInp: React.CSSProperties = {
  width: '100%', background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '7px 10px', fontSize: 12, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}

// ── Paso 0 ────────────────────────────────────────────────────────────────────
interface Paso0Props {
  depto: string; setDepto: (v: string) => void
  prov:  string; setProv:  (v: string) => void
  dist:  string; setDist:  (v: string) => void
  agencias: AgenciaConfig[]; setAgencias: (a: AgenciaConfig[]) => void
  onNext: () => void
}

const Paso0: React.FC<Paso0Props> = ({ depto, setDepto, prov, setProv, dist, setDist, agencias, setAgencias, onNext }) => {
  const provList = PROVINCIAS[depto] ?? []
  const distList = DISTRITOS[prov]  ?? []
  const origenStr = [dist, prov, depto].filter(Boolean).join(', ')

  function toggleAgencia(i: number, field: 'activa' | 'recogeAgencia' | 'domicilio') {
    setAgencias(agencias.map((a, idx) => idx === i ? { ...a, [field]: !a[field] } : a))
  }

  const geoList: React.CSSProperties = {
    background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
    borderRadius: 8, overflow: 'hidden', marginBottom: 10,
  }
  const geoRow = (sel: boolean): React.CSSProperties => ({
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '9px 12px', cursor: 'pointer', fontSize: 11,
    borderBottom: '1px solid var(--tw-border)',
    background: sel ? 'rgba(201,110,75,.06)' : 'transparent',
  })
  const checkCircle = (on: boolean): React.CSSProperties => ({
    width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
    border: `1.5px solid ${on ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: 9, color: on ? 'var(--tw-terra)' : 'transparent',
  })
  const checkBox = (on: boolean): React.CSSProperties => ({
    width: 14, height: 14, borderRadius: 3, flexShrink: 0,
    border: `1.5px solid ${on ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: 8, color: on ? 'var(--tw-terra)' : 'transparent',
  })

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16 }}>
      <div>
        {/* 0a Distrito de origen */}
        <div style={cfgCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>
            <div style={cfgStepBadge(false)}>0a</div>
            Distrito de origen
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 10 }}>
            {/* Departamento */}
            <div>
              <div style={{ ...cfgLbl }}>Departamento</div>
              <div style={geoList}>
                {DEPART.map(d => (
                  <div key={d} style={{ ...geoRow(depto === d), borderBottom: d === DEPART[DEPART.length - 1] ? 'none' : '1px solid var(--tw-border)' }} onClick={() => { setDepto(d); setProv(''); setDist('') }}>
                    <span style={{ fontWeight: 600, color: depto === d ? 'var(--tw-terra)' : 'var(--tw-text)' }}>{d}</span>
                    {depto === d && <span style={{ fontSize: 12, color: 'var(--tw-terra)', fontWeight: 700 }}>✓</span>}
                  </div>
                ))}
              </div>
            </div>
            {/* Provincia */}
            <div>
              <div style={cfgLbl}>Provincia</div>
              <div style={geoList}>
                {provList.length === 0
                  ? <div style={{ padding: '9px 12px', fontSize: 10, color: 'var(--tw-text-muted)' }}>— Selecciona departamento</div>
                  : provList.map((p, i) => (
                    <div key={p} style={{ ...geoRow(prov === p), borderBottom: i === provList.length - 1 ? 'none' : '1px solid var(--tw-border)' }} onClick={() => { setProv(p); setDist('') }}>
                      <span style={{ fontWeight: 600, color: prov === p ? 'var(--tw-terra)' : 'var(--tw-text)' }}>{p}</span>
                      {prov === p && <span style={{ fontSize: 12, color: 'var(--tw-terra)', fontWeight: 700 }}>✓</span>}
                    </div>
                  ))
                }
              </div>
            </div>
            {/* Distrito */}
            <div>
              <div style={cfgLbl}>Distrito</div>
              <div style={geoList}>
                {distList.length === 0
                  ? <div style={{ padding: '9px 12px', fontSize: 10, color: 'var(--tw-text-muted)' }}>— Selecciona provincia</div>
                  : distList.map((d, i) => (
                    <div key={d} style={{ ...geoRow(dist === d), borderBottom: i === distList.length - 1 ? 'none' : '1px solid var(--tw-border)' }} onClick={() => setDist(d)}>
                      <span style={{ fontWeight: 600, color: dist === d ? 'var(--tw-terra)' : 'var(--tw-text)' }}>{d}</span>
                      {dist === d && <span style={{ fontSize: 12, color: 'var(--tw-terra)', fontWeight: 700 }}>✓</span>}
                    </div>
                  ))
                }
              </div>
            </div>
          </div>
          {origenStr && (
            <div style={{ padding: '8px 10px', background: 'rgba(143,175,138,.06)', border: '1px solid rgba(143,175,138,.15)', borderRadius: 7, fontSize: 10, color: 'var(--tw-sage)' }}>
              📍 Origen: <strong>{origenStr}</strong>
            </div>
          )}
        </div>

        {/* 0b Agencias */}
        <div style={cfgCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>
            <div style={cfgStepBadge(false)}>0b</div>
            Agencias disponibles
          </div>
          {agencias.map((ag, i) => (
            <div key={ag.nombre} style={{ background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 8, overflow: 'hidden', marginBottom: 6 }}>
              {/* Header agencia */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', cursor: 'pointer', borderBottom: '1px solid var(--tw-border)' }} onClick={() => toggleAgencia(i, 'activa')}>
                <div style={checkCircle(ag.activa)}>{ag.activa ? '✓' : ''}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{ag.nombre}</div>
                  <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{ag.dir}</div>
                </div>
              </div>
              {/* Opciones */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderBottom: '1px solid var(--tw-border)', cursor: 'pointer', background: ag.recogeAgencia ? 'rgba(201,110,75,.03)' : 'transparent' }} onClick={() => toggleAgencia(i, 'recogeAgencia')}>
                <div style={checkBox(ag.recogeAgencia)}>{ag.recogeAgencia ? '✓' : ''}</div>
                <span style={{ fontSize: 10, color: ag.recogeAgencia ? 'var(--tw-terra)' : 'var(--tw-text-muted)', flex: 1 }}>El comprador recoge en agencia</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', cursor: 'pointer', background: ag.domicilio ? 'rgba(201,110,75,.03)' : 'transparent' }} onClick={() => toggleAgencia(i, 'domicilio')}>
                <div style={checkBox(ag.domicilio)}>{ag.domicilio ? '✓' : ''}</div>
                <span style={{ fontSize: 10, color: ag.domicilio ? 'var(--tw-terra)' : 'var(--tw-text-muted)', flex: 1 }}>También llevo a domicilio</span>
              </div>
            </div>
          ))}
        </div>

        <button style={{ ...btnPrimary, width: '100%', padding: '11px 20px', fontSize: 12 }} onClick={onNext}>
          Guardar y continuar →
        </button>
      </div>

      {/* Panel derecho: qué desbloquea */}
      <div>
        <div style={{ background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 10 }}>
            Qué desbloquea este paso
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { n: '1', t: 'Paso 1 — Precio por lote',    s: 'Asocia cada lote a estas agencias' },
              { n: '2', t: 'Paso 2 — Courier y modalidad', s: 'El negocio verá exactamente tus opciones' },
              { n: '3', t: 'Paso 3 — Umbrales gratis',    s: 'Reglas aplican por cada agencia activa' },
            ].map(r => (
              <div key={r.n} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ width: 24, height: 24, borderRadius: 6, background: 'rgba(201,110,75,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flexShrink: 0, fontWeight: 700, color: 'var(--tw-terra)' }}>{r.n}</div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{r.t}</div>
                  <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2 }}>{r.s}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Pasos 1-3 ─────────────────────────────────────────────────────────────────
interface Paso1Props {
  step: number
  agencias: AgenciaConfig[]
  onGuardar: () => void
}

const Paso1a3: React.FC<Paso1Props> = ({ step, agencias, onGuardar }) => {
  const [precio, setPrecio]           = useState('46.50')
  const [diasMin, setDiasMin]         = useState('2')
  const [diasMax, setDiasMax]         = useState('4')
  const [gratisDesdeMini, setGratisDesdeMini]   = useState('5')
  const [gratisDesdeDom,  setGratisDesdeDom]    = useState('15')
  const [freeAgencia,  setFreeAgencia]  = useState(true)
  const [freeDomicilio,setFreeDomicilio]= useState(true)

  const agActivas = agencias.filter(a => a.activa)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16 }}>
      <div>
        {/* Paso 1: Lote */}
        <div style={cfgCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>
            <div style={cfgStepBadge(step > 1)}>1</div>
            Lote publicado
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--tw-border)' }}>
            <div style={{ width: 44, height: 44, borderRadius: 10, background: 'linear-gradient(135deg,rgba(201,110,75,.2),rgba(143,175,138,.15))', border: '1px solid rgba(143,175,138,.3)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <div style={{ fontSize: 7, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '.05em' }}>SCA</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tw-sage)', lineHeight: 1 }}>86</div>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>Gesha Lavado · Finca La Estrella</div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 2 }}>Cusco · Proceso Lavado</div>
            </div>
          </div>
          <label style={cfgLbl}>Precio publicado (S/ por kg)</label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: 'var(--tw-text-muted)', fontWeight: 700 }}>S/</span>
            <input style={{ ...cfgInp, paddingLeft: 28 }} type="number" value={precio} step="0.50" onChange={e => setPrecio(e.target.value)} />
          </div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>Visible en el catálogo para negocios</div>
        </div>

        {/* Paso 2: Courier */}
        <div style={cfgCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>
            <div style={cfgStepBadge(step > 2)}>2</div>
            Courier
          </div>
          {agActivas.map(ag => (
            <div key={ag.nombre}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--tw-border)' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(201,110,75,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tw-terra)', flexShrink: 0 }}><NavIcon name="truck" size={18} /></div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{ag.nombre}</div>
                  <div style={{ fontSize: 9, color: 'var(--tw-sage)', marginTop: 1 }}>← activo desde Paso 0</div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={cfgLbl}>Días mínimos</label>
                  <input style={cfgInp} type="number" value={diasMin} onChange={e => setDiasMin(e.target.value)} />
                </div>
                <div>
                  <label style={cfgLbl}>Días máximos</label>
                  <input style={cfgInp} type="number" value={diasMax} onChange={e => setDiasMax(e.target.value)} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Paso 3: Reglas */}
        <div style={cfgCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>
            <div style={cfgStepBadge(false)}>3</div>
            Reglas de envío gratis
          </div>
          {[
            { label: 'Envío gratis a agencia',   sub: 'Si el pedido alcanza el mínimo', val: gratisDesdeMini, setVal: setGratisDesdeMini, on: freeAgencia,   setOn: setFreeAgencia   },
            { label: 'Envío gratis a domicilio',  sub: 'Para pedidos grandes',           val: gratisDesdeDom,  setVal: setGratisDesdeDom,  on: freeDomicilio, setOn: setFreeDomicilio },
          ].map(r => (
            <div key={r.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--tw-border)' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{r.label}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{r.sub}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Desde</span>
                <input style={{ width: 48, background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 5, padding: '4px 6px', fontSize: 11, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', textAlign: 'center' }} type="number" value={r.val} onChange={e => r.setVal(e.target.value)} />
                <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>kg</span>
                <div onClick={() => r.setOn(!r.on)} style={{ width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer', background: r.on ? 'var(--tw-sage)' : 'var(--tw-border)', position: 'relative', transition: 'background .2s' }}>
                  <div style={{ position: 'absolute', top: 2, left: r.on ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left .2s' }} />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button style={{ ...btnPrimary, width: '100%', padding: '11px 20px', fontSize: 12 }} onClick={onGuardar}>
          Guardar configuración
        </button>
      </div>

      {/* Panel derecho: preview */}
      <div>
        <div style={{ background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 10, padding: 14, marginBottom: 12 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 10 }}>
            Así verá el negocio:
          </div>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 9, padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 8, color: 'var(--tw-terra)', fontWeight: 700, marginBottom: 2 }}>Finca La Estrella · Cusco</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>Gesha Lavado — Bolsa 1 kg</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tw-terra)', marginBottom: 8 }}>S/ {precio} / kg</div>
            {freeAgencia  && <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600, background: 'rgba(143,175,138,.12)', color: 'var(--tw-sage)', border: '1px solid rgba(143,175,138,.2)', marginBottom: 3 }}>🚚 Agencia: GRATIS desde {gratisDesdeMini} kg</div>}
            {freeDomicilio && <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600, background: 'rgba(201,110,75,.08)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.2)' }}>📦 Domicilio: S/ 25 · Gratis desde {gratisDesdeDom} kg</div>}
          </div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', textAlign: 'center' }}>Vista previa del catálogo</div>
        </div>

        <div style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
            Impacto en tu margen
          </div>
          <div style={{ marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid #2a2a2a' }}>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Si pide {gratisDesdeMini} kg (mínimo agencia):</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#f4ece1' }}>Absorbes S/ 3.00 / kg</div>
            <div style={{ fontSize: 10, marginTop: 1, color: '#7fbe96' }}>Neto real: S/ {(parseFloat(precio || '0') - 3).toFixed(2)} / kg</div>
          </div>
          <div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Si pide {gratisDesdeDom} kg (mínimo domicilio):</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#f4ece1' }}>Absorbes S/ 1.67 / kg</div>
            <div style={{ fontSize: 10, marginTop: 1, color: '#f0c060' }}>Neto real: S/ {(parseFloat(precio || '0') - 1.67).toFixed(2)} / kg</div>
          </div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 10, fontStyle: 'italic', lineHeight: 1.5 }}>
            💡 Mantén el mínimo de agencia entre <strong>4 y 6 kg</strong> para maximizar conversión.
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Componente raíz del tab Envío ─────────────────────────────────────────────
const TabEnvio: React.FC = () => {
  const { toast } = useCaficultorContext()
  const [step,     setStep]     = useState(0)
  const [depto,    setDepto]    = useState('Cusco')
  const [prov,     setProv]     = useState('La Convención')
  const [dist,     setDist]     = useState('Quillabamba')
  const [agencias, setAgencias] = useState<AgenciaConfig[]>(AGENCIAS_INIT)

  return (
    <div>
      {/* Step tabs */}
      <div style={{ display: 'flex', marginBottom: 16, border: '1px solid var(--tw-border)', borderRadius: 9, overflow: 'hidden' }}>
        {STEPS.map(s => {
          const isActive = step === s.id
          const isDone   = s.id < step
          return (
            <div
              key={s.id}
              onClick={() => setStep(s.id)}
              style={{
                flex: 1, textAlign: 'center', padding: '7px 4px',
                fontSize: 10, fontWeight: 700, cursor: 'pointer',
                color: isActive ? '#fff' : isDone ? 'var(--tw-sage)' : 'var(--tw-text-muted)',
                borderRight: s.id < 3 ? '1px solid var(--tw-border)' : 'none',
                background: isActive ? 'var(--tw-terra)' : isDone ? 'rgba(143,175,138,.1)' : 'var(--tw-card)',
                fontFamily: 'Montserrat, sans-serif',
                transition: 'background .15s, color .15s',
              }}
            >
              {s.label}
            </div>
          )
        })}
      </div>

      {step === 0
        ? <Paso0 depto={depto} setDepto={setDepto} prov={prov} setProv={setProv} dist={dist} setDist={setDist} agencias={agencias} setAgencias={setAgencias} onNext={() => setStep(1)} />
        : <Paso1a3 step={step} agencias={agencias} onGuardar={() => toast('✅ Configuración guardada', 'ok')} />
      }
    </div>
  )
}


// ─── Tab: Direcciones ─────────────────────────────────────────────────────────
const TIPO_ICON: Record<string, string> = { local: '🏪', domicilio: '🏠', almacen: '🏭' }

function newDirEmpty(): DireccionEnvioONE {
  return { id: crypto.randomUUID(), tipo: 'local', nombre: '', direccion: '', distrito: '', provincia: '', departamento: '', codigoPostal: '', referencia: '', telefono: '', esPrincipal: false }
}

const TabDirecciones: React.FC = () => {
  const { caficultorId, toast } = useCaficultorContext()
  const [dirs, setDirs]       = useState<DireccionEnvioONE[]>([])
  const [loaded, setLoaded]   = useState(false)
  const [editando, setEditando] = useState<DireccionEnvioONE | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!caficultorId || loaded) return
    import('../../../shared/firebase').then(({ db: fdb }) =>
      import('firebase/firestore').then(({ doc: fDoc, getDoc: fGet }) =>
        fGet(fDoc(fdb, 'one_usuarios', caficultorId)).then(snap => {
          const data = snap.data() as UsuarioONE | undefined
          setDirs((data?.negocio as any)?.direcciones ?? [])
          setLoaded(true)
        })
      )
    )
  }, [caficultorId, loaded])

  async function guardar(lista: DireccionEnvioONE[]) {
    setGuardando(true)
    try {
      await updateDireccionesNegocio(caficultorId, lista)
      setDirs(lista)
      toast('Dirección guardada', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
      setEditando(null)
    }
  }

  function eliminar(id: string) {
    const nueva = dirs.filter(d => d.id !== id)
    void guardar(nueva)
  }

  const dirCard: React.CSSProperties = {
    background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
    borderRadius: 10, padding: '12px 14px', marginBottom: 8,
    display: 'flex', alignItems: 'flex-start', gap: 10,
  }
  const ghostSm: React.CSSProperties = {
    padding: '4px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600,
    border: '1px solid var(--tw-border)', background: 'transparent',
    color: 'var(--tw-text)', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
  }
  const inp: React.CSSProperties = { width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid var(--tw-border)', background: 'var(--tw-input, var(--tw-card))', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif', boxSizing: 'border-box' }

  return (
    <div style={{ maxWidth: 620 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>
          {dirs.length} {dirs.length === 1 ? 'dirección registrada' : 'direcciones registradas'}
        </div>
        <button onClick={() => setEditando(newDirEmpty())} style={{ ...btnPrimary, fontSize: 10, padding: '6px 12px' }}>
          + Agregar dirección
        </button>
      </div>

      {dirs.map(d => (
        <div key={d.id} style={dirCard}>
          <div style={{ fontSize: 20 }}>{TIPO_ICON[d.tipo] ?? '📦'}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{d.nombre || '(sin nombre)'}</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{[d.direccion, d.distrito, d.provincia].filter(Boolean).join(', ')}</div>
            {d.esPrincipal && (
              <span style={{ display: 'inline-block', marginTop: 4, fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', background: 'rgba(143,175,138,.15)', padding: '1px 6px', borderRadius: 4 }}>
                Principal
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button style={ghostSm} onClick={() => setEditando({ ...d })}>Editar</button>
            {!d.esPrincipal && (
              <button style={{ ...ghostSm, color: '#ef4444', borderColor: 'rgba(239,68,68,.3)' }} onClick={() => eliminar(d.id)}>
                Eliminar
              </button>
            )}
          </div>
        </div>
      ))}

      {dirs.length === 0 && !editando && (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--tw-text-muted)', fontSize: 11 }}>
          Sin direcciones registradas aún.
        </div>
      )}

      {editando && (
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 16, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>{dirs.find(d => d.id === editando.id) ? 'Editar dirección' : 'Nueva dirección'}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Nombre del punto</div><input style={inp} value={editando.nombre} onChange={e => setEditando(p => p && ({ ...p, nombre: e.target.value }))} placeholder="Almacén principal" /></div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Tipo</div>
              <select style={inp} value={editando.tipo} onChange={e => setEditando(p => p && ({ ...p, tipo: e.target.value }))}>
                <option value="local">Local / Tienda</option>
                <option value="domicilio">Domicilio</option>
                <option value="almacen">Almacén</option>
              </select>
            </div>
          </div>
          <div style={{ marginBottom: 8 }}><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Dirección</div><input style={inp} value={editando.direccion} onChange={e => setEditando(p => p && ({ ...p, direccion: e.target.value }))} placeholder="Av. Los Eucaliptos 456" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Distrito</div><input style={inp} value={editando.distrito} onChange={e => setEditando(p => p && ({ ...p, distrito: e.target.value }))} placeholder="San Isidro" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Provincia</div><input style={inp} value={editando.provincia} onChange={e => setEditando(p => p && ({ ...p, provincia: e.target.value }))} placeholder="Lima" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Departamento</div><input style={inp} value={editando.departamento} onChange={e => setEditando(p => p && ({ ...p, departamento: e.target.value }))} placeholder="Lima" /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Teléfono</div><input style={inp} value={editando.telefono} onChange={e => setEditando(p => p && ({ ...p, telefono: e.target.value }))} placeholder="999 999 999" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Referencia</div><input style={inp} value={editando.referencia} onChange={e => setEditando(p => p && ({ ...p, referencia: e.target.value }))} placeholder="Frente al parque" /></div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--tw-text)', marginBottom: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={editando.esPrincipal} onChange={e => setEditando(p => p && ({ ...p, esPrincipal: e.target.checked }))} />
            Marcar como dirección principal
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              disabled={guardando || !editando.nombre.trim() || !editando.direccion.trim()}
              onClick={() => {
                const idx = dirs.findIndex(d => d.id === editando.id)
                const nueva = idx >= 0 ? dirs.map((d, i) => i === idx ? editando : d) : [...dirs, editando]
                void guardar(nueva)
              }}
              style={{ ...btnPrimary, fontSize: 10, padding: '7px 14px', opacity: guardando ? 0.6 : 1 }}
            >
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
            <button onClick={() => setEditando(null)} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 10, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Tab: Notificaciones ──────────────────────────────────────────────────────
interface NotifItem { id: string; label: string; sub: string; on: boolean }

const NOTIFS_INIT: NotifItem[] = [
  { id: 'pedido',    label: 'Nuevo pedido recibido',      sub: 'Cuando un negocio hace un pedido nuevo',    on: true  },
  { id: 'pago',      label: 'Pago verificado',             sub: 'Cuando el admin confirma el voucher',       on: true  },
  { id: 'entregado', label: 'Pedido entregado confirmado', sub: 'Cuando el negocio confirma la recepción',   on: true  },
  { id: 'msg',       label: 'Mensaje de un negocio',       sub: 'Consultas o reclamos de clientes',          on: true  },
  { id: 'valor',     label: 'Valoración recibida',         sub: 'Cuando un negocio valora tu café',          on: true  },
  { id: 'stock',     label: 'Stock bajo',                  sub: 'Cuando un lote queda con menos de 5 kg',    on: false },
  { id: 'push',      label: 'Push (app Android)',          sub: 'Notificaciones en el móvil',                on: true  },
]

const TabNotificaciones: React.FC = () => {
  const [notifs, setNotifs] = useState<NotifItem[]>(NOTIFS_INIT)

  function toggle(id: string) {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, on: !n.on } : n))
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <div style={{ ...secTitle, display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="bell" size={14} />Notificaciones</div>
      {notifs.map(n => (
        <div
          key={n.id}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 0', borderBottom: '1px solid var(--tw-border)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{n.label}</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{n.sub}</div>
          </div>
          <div
            onClick={() => toggle(n.id)}
            style={{
              width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer',
              background: n.on ? 'var(--tw-sage)' : 'var(--tw-border)',
              position: 'relative', transition: 'background .2s',
            }}
          >
            <div style={{
              position: 'absolute', top: 2,
              left: n.on ? 18 : 2,
              width: 16, height: 16, borderRadius: '50%',
              background: '#fff', transition: 'left .2s',
            }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Tab: Seguridad ───────────────────────────────────────────────────────────
const TabSeguridad: React.FC = () => (
  <div style={{ maxWidth: 520 }}>
    <div style={{ ...secTitle, display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="lock" size={14} />Seguridad</div>
    {[
      { label: 'Correo electrónico',    val: '•••@•••.com' },
      { label: 'Contraseña',            val: '••••••••' },
      { label: 'Verificación en 2 pasos', val: 'No activada' },
    ].map(r => (
      <div key={r.label} style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 0', borderBottom: '1px solid var(--tw-border)',
      }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{r.label}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{r.val}</span>
          <button style={{
            padding: '4px 10px', borderRadius: 6,
            border: '1px solid var(--tw-border)', background: 'transparent',
            color: 'var(--tw-text)', fontSize: 10, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
          }}>
            Cambiar
          </button>
        </div>
      </div>
    ))}
    <div style={{ marginTop: 20 }}>
      <button style={{
        padding: '8px 16px', borderRadius: 8,
        border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.05)',
        color: '#ef4444', fontSize: 11, fontWeight: 600,
        cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
      }}>
        Cerrar sesión en todos los dispositivos
      </button>
    </div>
  </div>
)

// ─── Vista principal ──────────────────────────────────────────────────────────
const ConfigView: React.FC = () => {
  const [tab, setTab] = useState<TabId>('cobros')

  return (
    <div>
      {/* Tabs */}
      <div style={{
        display: 'flex', borderBottom: '1px solid var(--tw-border)',
        marginBottom: 20, flexWrap: 'wrap' as const,
      }}>
        {TABS.map(t => (
          <div
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '9px 14px', fontSize: 11, fontWeight: 600, cursor: 'pointer',
              borderBottom: tab === t.id ? '2px solid var(--tw-sage)' : '2px solid transparent',
              color: tab === t.id ? 'var(--tw-sage)' : 'var(--tw-text-muted)',
              whiteSpace: 'nowrap' as const, userSelect: 'none' as const,
              transition: 'color .15s, border-color .15s',
              fontFamily: 'Montserrat, sans-serif',
            }}
          >
            {t.icon}{t.label}
          </div>
        ))}
      </div>

      {/* Contenido */}
      {tab === 'cobros'      && <TabCobros />}
      {tab === 'envio'       && <TabEnvio />}
      {tab === 'direcciones' && <TabDirecciones />}
      {tab === 'notif'       && <TabNotificaciones />}
      {tab === 'seguridad'   && <TabSeguridad />}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiConfiguracion: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="configuracion">
      <ConfigView />
    </CafLayout>
  )
}

export default CafMiConfiguracion
