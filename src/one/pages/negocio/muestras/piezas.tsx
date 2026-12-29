// Lista, detalle, cata y rueda de sabores de una muestra. Las usan el negocio ('neg') y el caficultor ('caf').
import React, { useEffect, useRef } from 'react'
import type { CotizacionONE, Muestra } from '../../../types'
import {
  codigoMuestra, etiquetaMuestra, FILTROS, MAX_SABORES, ofertasDe, pasaFiltroMuestra, pasosMuestra, pesoTxt, SABORES,
  type RolMuestra,
} from '../../../muestras'
import { codigoOferta, costoTxt, entregaTxt, estaAbierta, estaVencida, horasRestantes, MAX_RONDAS, metodoTxt, soles, totalCents, ultimaRonda } from '../../../negociacion'
import { PROCESO_LABELS } from '../../../config'
import { formatFechaCorta } from '../../consumo/_shared/pedidoB2C'
import { Dato } from '../ofertas/piezas'

export const precioTxt = (cents: number) => cents > 0 ? soles(cents) : 'Gratis'

export const PillMuestra: React.FC<{ m: Muestra; rol: RolMuestra }> = ({ m, rol }) => {
  const e = etiquetaMuestra(m, rol)
  return <span className={`mu-pill ${e.clase}`}>{e.label}</span>
}

/** Caja de arriba del detalle: qué pasa ahora y qué puede hacer. */
export const Ahora: React.FC<{ t: React.ReactNode; s?: React.ReactNode; botones?: React.ReactNode; children?: React.ReactNode }> = ({ t, s, botones, children }) => (
  <div className="nx-card mu-acc">
    <h3>{t}</h3>
    {s && <p className="nx-s">{s}</p>}
    {children}
    {botones && <div className="nx-acc">{botones}</div>}
  </div>
)

// ─── Lista ───────────────────────────────────────────────────────────────────
export const ListaMuestras: React.FC<{
  rol: RolMuestra
  muestras: Muestra[]
  ofertas: CotizacionONE[]
  filtro: string
  onFiltro: (id: string) => void
  onAbrir: (m: Muestra) => void
  sub: string
  boton: React.ReactNode
  vacio: string
}> = ({ rol, muestras, ofertas, filtro, onFiltro, onAbrir, sub, boton, vacio }) => {
  const filtros = FILTROS[rol]
  const actual = filtros.find(f => f.id === filtro) ?? filtros[0]
  const lista = muestras.filter(m => pasaFiltroMuestra(m, actual))
  const tabs = useRef<HTMLDivElement>(null)
  // En móvil los filtros se desplazan: el elegido queda a la vista.
  useEffect(() => {
    const el = tabs.current
    const on = el?.querySelector<HTMLElement>('.on')
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - 40
  }, [filtro])
  return (
    <>
      <div className="nx-head"><div><h2>Muestras</h2><p>{sub}</p></div>{boton}</div>
      <div className="mu-tabs" ref={tabs} role="group" aria-label="Filtrar por estado">
        {filtros.map(f => (
          <button key={f.id} type="button" className={`mu-tab${f === actual ? ' on' : ''}`} aria-pressed={f === actual} onClick={() => onFiltro(f.id)}>
            {f.label} ({muestras.filter(m => pasaFiltroMuestra(m, f)).length})
          </button>
        ))}
      </div>
      {lista.map(m => {
        const n = m.estado === 'ofertada' ? ofertasDe(m, ofertas).length : 0
        return (
          <button key={m.id} type="button" className="mu-item" onClick={() => onAbrir(m)}>
            <span className="mu-ico" aria-hidden="true">🧪</span>
            <span className="mu-inf">
              <b>{m.loteNombre || 'Muestra'}</b>
              <span>{rol === 'neg' ? m.caficultorNombre : m.buyerNombre} · {pesoTxt(m.pesoGramos)}</span>
              <span>{codigoMuestra(m.id)} · Pedida el {formatFechaCorta(m.fechaSolicitud)}{n > 0 && ` · ${n} ${n > 1 ? 'ofertas' : 'oferta'}`}</span>
            </span>
            <PillMuestra m={m} rol={rol} />
          </button>
        )
      })}
      {!lista.length && <div className="nx-vacio">{muestras.length ? 'No tienes muestras en este estado.' : vacio}</div>}
    </>
  )
}

// ─── Rueda de sabores ────────────────────────────────────────────────────────
const F = 360 / SABORES.length
const N = F / 3
function sector(r1: number, r2: number, a1: number, a2: number): string {
  const p = (r: number, g: number) => { const a = (g - 90) * Math.PI / 180; return `${(150 + r * Math.cos(a)).toFixed(2)} ${(150 + r * Math.sin(a)).toFixed(2)}` }
  return `M${p(r1, a1)}L${p(r2, a1)}A${r2} ${r2} 0 0 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`
}

/** Con `onSabor` los sabores se pueden marcar. */
export const RuedaSabores: React.FC<{ sel: string[]; centro: [React.ReactNode, string]; onSabor?: (s: string) => void }> = ({ sel, centro, onSabor }) => (
  <div className={`mu-rueda${onSabor ? ' edita' : ''}`}>
    <svg viewBox="0 0 300 300" role={onSabor ? 'group' : 'img'} aria-label={onSabor ? 'Rueda de sabores' : `Sabores: ${sel.join(', ')}`}>
      {SABORES.map((f, i) => {
        const a = i * F + F / 2
        const abajo = a > 90 && a < 270
        return (
          <React.Fragment key={f.nombre}>
            <g className={`fam${f.sabores.some(s => sel.includes(s)) ? ' on' : ''}`} aria-hidden="true">
              <path d={sector(45, 85, i * F, (i + 1) * F)} fill={f.color} />
              <text transform={`rotate(${abajo ? a - 180 : a} 150 150) translate(150 ${abajo ? 215 : 85})`}>{f.nombre}</text>
            </g>
            {f.sabores.map((s, j) => {
              const b = i * F + j * N + N / 2
              const on = sel.includes(s)
              const interactivo = onSabor ? {
                role: 'checkbox', tabIndex: 0, 'aria-checked': on, 'aria-label': `${f.nombre}: ${s}`, onClick: () => onSabor(s),
                onKeyDown: (e: React.KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onSabor(s) } },
              } : { 'aria-hidden': true }
              return (
                <g key={s} className={`sab${on ? ' on' : ''}`} {...interactivo}>
                  <path d={sector(87, 148, i * F + j * N, i * F + (j + 1) * N)} fill={f.color} />
                  <text transform={`rotate(${b > 180 ? b + 90 : b - 90} 150 150) translate(${b > 180 ? 32.5 : 267.5} 150)`}>{s}</text>
                </g>
              )
            })}
          </React.Fragment>
        )
      })}
      <text className="c1" x="150" y="149">{centro[0]}</text>
      <text className="c2" x="150" y="166">{centro[1]}</text>
    </svg>
  </div>
)

/** Sabores marcados, agrupados por familia. */
export const SaboresMarcados: React.FC<{ sel: string[] }> = ({ sel }) => (
  <div className="mu-sabs">
    {SABORES.map(f => ({ ...f, x: f.sabores.filter(s => sel.includes(s)) })).filter(f => f.x.length).map(f => (
      <span key={f.nombre}><i style={{ background: f.color }} />{f.nombre}: <b>{f.x.join(', ')}</b></span>
    ))}
  </div>
)

/** Puntaje, sabores, comparación con la ficha del lote (si tiene puntaje verificado) y notas. */
const Cata: React.FC<{ m: Muestra; rol: RolMuestra }> = ({ m, rol }) => {
  const p = m.cataPuntajeSca
  if (p === undefined) return null
  const sab = m.cataSabores ?? []
  const especial = p >= 80
  const ficha = m.puntajeLote
  const d = ficha === undefined ? 0 : Math.round((p - ficha) * 100) / 100
  const pos = (x: number) => `${Math.max(0, Math.min(100, (x - 60) * 2.5))}%`
  return (
    <div className={`mu-cata${especial ? '' : ' baja'}`}>
      {sab.length > 0 && <RuedaSabores sel={sab} centro={[p, 'puntaje SCA']} />}
      <div className="mu-cata-datos">
        <div className="mu-cata-inf">
          {!sab.length && <span className="mu-puntaje">{p}<small>puntaje SCA</small></span>}
          <b>{especial ? 'Café de especialidad' : 'Por debajo de especialidad'}</b>
          {ficha !== undefined && <span className={`mu-dif ${d > 0 ? 'mas' : d < 0 ? 'menos' : ''}`}>{d ? `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} pts ${d > 0 ? 'más' : 'menos'} que la ficha del lote` : 'Igual que la ficha del lote'}</span>}
        </div>
        {sab.length > 0 && <SaboresMarcados sel={sab} />}
        <div className="mu-escala" aria-hidden="true">
          <div className="mu-barra">{ficha !== undefined && <i className="ficha" style={{ left: pos(ficha) }} />}<i className="cata" style={{ left: pos(p) }} /></div>
          <div className="mu-ejes"><span>60</span><span style={{ left: '50%' }}>80 · Especialidad</span><span style={{ left: '100%' }}>100</span></div>
        </div>
        <div className="mu-ley">
          <span className="cata">{rol === 'neg' ? 'Tu cata' : 'El negocio'} <b>{p}</b></span>
          {ficha !== undefined && <span className="ficha">{rol === 'neg' ? 'Ficha del lote' : 'Ficha de tu lote'} <b>{ficha}</b></span>}
        </div>
        {m.cataNotes ? <blockquote className="mu-cita">{m.cataNotes}</blockquote> : <p className="nx-s" style={{ marginTop: 14 }}>Sin notas de cata.</p>}
      </div>
    </div>
  )
}

// ─── Ofertas de la muestra ───────────────────────────────────────────────────
function estadoOferta(c: CotizacionONE, rol: RolMuestra): { clase: string; label: string; nota: string } {
  if (c.estado === 'ACEPTADA') return { clase: 'ok', label: 'Aceptada', nota: c.pedidoId ? `Pedido ${c.pedidoId}` : 'Pedido en preparación' }
  if (!estaAbierta(c)) return { clase: 'fin', label: 'No concretada', nota: estaVencida(c) ? 'Venció sin respuesta' : 'No llegaron a un acuerdo' }
  const nota = `Ronda ${c.rondas.length} de ${MAX_RONDAS} · Vence en ${horasRestantes(c.expiraAt) ?? 0} h`
  const toca = (ultimaRonda(c).autorRol === 'seller') === (rol === 'neg')
  return toca ? { clase: 'toca', label: 'Te toca responder', nota }
    : { clase: 'espera', label: rol === 'neg' ? 'Esperando al caficultor' : 'Esperando al negocio', nota }
}

/** Las ofertas se ven y se responden en su pantalla, donde están todas las condiciones. */
export const OfertasDeMuestra: React.FC<{
  m: Muestra; rol: RolMuestra; ofertas: CotizacionONE[] | null; onAbrir: (c: CotizacionONE) => void; onTodas: () => void
}> = ({ m, rol, ofertas, onAbrir, onTodas }) => {
  const lista = ofertasDe(m, ofertas ?? [])
  const t = `${rol === 'neg' ? 'Enviaste' : `${m.buyerNombre} te hizo`} ${lista.length > 1 ? `${lista.length} ofertas` : 'una oferta'} por este lote`
  if (ofertas === null) return <Ahora t={t} s="Cargando la oferta…" />
  if (!lista.length) return <Ahora t={t} s="Ya no está entre tus ofertas." botones={<button type="button" className="nx-btn pri" onClick={onTodas}>Ver mis ofertas</button>} />
  return (
    <Ahora t={t} s={`${lista.length > 1 ? 'Abre una' : 'Ábrela'} para ver las condiciones${rol === 'neg' ? ', responder o pagar.' : ' y responder.'}`}>
      <div style={{ marginTop: 12 }}>
        {lista.map(c => {
          const r = ultimaRonda(c)
          const e = estadoOferta(c, rol)
          return (
            <button key={c.id} type="button" className="mu-item" onClick={() => onAbrir(c)}>
              <span className="mu-ico" aria-hidden="true">🤝</span>
              <span className="mu-inf">
                <b>{c.productoNombre}</b>
                <span>{r.kgSolicitados} kg a {soles(r.precioOfertadoCents)} · Total {soles(totalCents(r))}</span>
                <span>{codigoOferta(c.id)} · {e.nota}</span>
              </span>
              <span className={`mu-pill ${e.clase}`}>{e.label}</span>
            </button>
          )
        })}
      </div>
    </Ahora>
  )
}

// ─── Detalle ─────────────────────────────────────────────────────────────────
export const DetalleMuestra: React.FC<{ m: Muestra; rol: RolMuestra; onVolver: () => void; children: React.ReactNode }> = ({ m, rol, onVolver, children }) => {
  const neg = rol === 'neg'
  const cafe = [m.variedad, m.proceso && (PROCESO_LABELS[m.proceso as keyof typeof PROCESO_LABELS] ?? m.proceso), m.puntajeLote && `SCA ${m.puntajeLote}`].filter(Boolean).join(' · ')
  return (
    <>
      <button type="button" className="nx-back" onClick={onVolver}>← Muestras</button>
      <div className="nx-head">
        <div><h2>{m.loteNombre || 'Muestra'}</h2><p>{codigoMuestra(m.id)} · {neg ? [m.caficultorNombre, m.region].filter(Boolean).join(', ') : m.buyerNombre}</p></div>
        <PillMuestra m={m} rol={rol} />
      </div>
      <div className="mu-2c">
        <div>
          {children}
          <div className="nx-card">
            <h3>Datos de la muestra</h3>
            {!neg && m.buyerContacto && <Dato k="Contacto">{m.buyerContacto}</Dato>}
            {cafe && <Dato k="Café">{cafe}</Dato>}
            <Dato k="Cantidad">Café verde · {pesoTxt(m.pesoGramos)}</Dato>
            <Dato k="Entrega">{entregaTxt(m.envio)}</Dato>
            {m.codigoTracking && <Dato k="Código de envío">{[m.agenciaEnvio, m.codigoTracking].filter(Boolean).join(' · ')}</Dato>}
            {m.envio && <>
              <Dato k="Muestra">{precioTxt(m.costoMuestraCents)}</Dato>
              <Dato k="Envío">{costoTxt(m.envio)}</Dato>
              <Dato k="Método de pago">{metodoTxt(m.metodoPago)}</Dato>
            </>}
            {m.notaComprador && <Dato k={neg ? 'Tu mensaje' : 'Mensaje del negocio'}>{m.notaComprador}</Dato>}
            {m.envio && <Dato k={m.fechaPreparando ? 'Total pagado' : 'Total'} clase="tot">{soles(m.totalCents)}</Dato>}
          </div>
          {m.cataPuntajeSca !== undefined && (
            <div className="nx-card">
              <h3>{neg ? 'Tu cata' : 'Resultado de la cata'}</h3>
              <Cata m={m} rol={rol} />
              <p className="nx-s" style={{ marginTop: 12 }}>{neg ? 'Solo tú y el caficultor ven este resultado.' : 'Es la opinión de este negocio. No cambia el puntaje de tu lote ni se publica.'}</p>
            </div>
          )}
        </div>
        <div className="nx-card">
          <h3>Seguimiento</h3>
          <ol className="mu-linea">
            {pasosMuestra(m, rol).map(p => (
              <li key={p.label} className={p.clase} aria-current={p.clase === 'on' ? 'step' : undefined}><b>{p.label}</b>{p.fecha && <span>{formatFechaCorta(p.fecha)}</span>}</li>
            ))}
          </ol>
        </div>
      </div>
    </>
  )
}

/** Marca o desmarca un sabor; devuelve null si ya no caben más. */
export function alternarSabor(sel: string[], s: string): string[] | null {
  if (sel.includes(s)) return sel.filter(x => x !== s)
  return sel.length >= MAX_SABORES ? null : [...sel, s]
}

export function copiarTexto(v: string, toast: (t: string, tipo?: 'ok' | 'error' | 'info') => void) {
  if (!navigator.clipboard) { toast(`Código: ${v}`, 'info'); return }
  navigator.clipboard.writeText(v).then(() => toast('Código copiado', 'ok')).catch(() => toast(`Código: ${v}`, 'info'))
}
