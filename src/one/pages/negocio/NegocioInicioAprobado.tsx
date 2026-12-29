import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { useNegocioContext } from './_shared/NegocioLayout'
import { estadoPedido, kgLibres, kgMinimo, lotesDestacados, puedePagar, resumirNegocio, totalNegociacionCents } from './_shared/resumenNegocio'
import type { LoteDestacado } from './_shared/resumenNegocio'
import { fetchCotizacionesNegocio, fetchProductos, responderCotizacion } from '../../service'
import { calcularSeguroCarga } from '../../config'
import { useFeatures } from '../../features'
import { configMuestra } from '../../muestras'
import type { CotizacionONE, PedidoONE } from '../../types'
import { rutaNuevaMuestra, rutaOferta, RUTA_MUESTRAS_NEGOCIO, RUTA_OFERTAS_NEGOCIO as RUTA_OFERTAS } from './_shared/rutas'

const FUENTE = 'Montserrat, sans-serif'
const MAX_FILAS = 6
const RUTA_COMPRAS = '/negocio/pedidos'

const btnTerra: React.CSSProperties = {
  padding: '8px 14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff',
  fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: FUENTE, flexShrink: 0,
}
const btnOutline: React.CSSProperties = {
  padding: '8px 14px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent',
  color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: FUENTE, flexShrink: 0,
}

const CSS = `
.nd{max-width:900px;font-family:${FUENTE}}
.nd-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:24px}
.nd-lotes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:24px}
.nd-card{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:14px;cursor:pointer;transition:border-color .15s;text-align:left;font-family:inherit;color:inherit}
.nd-card:hover{border-color:var(--tw-terra)}
.nd-kpi{padding:16px;min-width:0;display:flex;flex-direction:column;justify-content:flex-start}
.nd-kpi-val{font-size:20px;font-weight:800;color:var(--tw-text);margin-bottom:3px}
.nd-fila{display:flex;align-items:center;gap:14px;padding:14px 16px;margin-bottom:9px}
.nd-tab{padding:6px 14px;border-radius:20px;border:1px solid var(--tw-border);background:transparent;font-size:11px;font-weight:600;color:var(--tw-text-muted);cursor:pointer;font-family:inherit}
.nd-tab:hover,.nd-tab[aria-selected=true]{border-color:var(--tw-terra);color:var(--tw-terra);background:rgba(201,110,75,.08)}
.nd-cab{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.nd-titulo{font-size:9px;font-weight:700;color:var(--tw-text-muted);text-transform:uppercase;letter-spacing:.1em}
@media(max-width:760px){
  .nd-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .nd-kpi{padding:12px}
  .nd-kpi-val{font-size:16px}
  .nd-lotes{grid-template-columns:minmax(0,1fr)}
  .nd-fila{flex-wrap:wrap;gap:10px}
  .nd-fila>button{width:100%}
}`

function soles(cents: number): string {
  const decimales = cents % 100 === 0 ? 0 : 2
  return `S/ ${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}`
}

function fechaCorta(iso?: string): string {
  const d = new Date(iso ?? '')
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
}

function saludo(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

const PROCESO_LABEL: Record<string, string> = { lavado: 'Lavado', natural: 'Natural', honey: 'Honey', anaerobico: 'Anaeróbico' }

const Kpi: React.FC<{ ico: string; label: string; value: string; sub: string; accent: string; href: string }> = ({ ico, label, value, sub, accent, href }) => (
  <button type="button" className="nd-card nd-kpi" onClick={() => navigate(href)}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <span style={{ fontSize: 18 }}>{ico}</span>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: accent }} />
    </div>
    <div className="nd-kpi-val">{value}</div>
    <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em' }}>{label}</div>
    <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2 }}>{sub}</div>
  </button>
)

const LoteCard: React.FC<LoteDestacado> = ({ lote, motivo }) => {
  const features = useFeatures()
  const libre = kgLibres(lote)
  const minimo = kgMinimo(lote)
  const etiqueta = motivo === 'stock_limitado' ? { texto: `⏳ Quedan ${libre.toLocaleString('en-US')} kg`, color: '#c9a060' }
    : motivo === 'nuevo' ? { texto: '🆕 Nuevo', color: '#7090c0' }
    : { texto: '🟢 Disponible', color: '#25a855' }
  const negociable = lote.pricingMode === 'NEGOTIABLE'
  const abrir = () => navigate(`/?detalle=${encodeURIComponent(lote.id)}`)
  const specs: [string, string][] = [
    ['Variedad', lote.variedad || '—'],
    ['Proceso', PROCESO_LABEL[lote.proceso] ?? lote.proceso ?? '—'],
    ['Stock', `${libre.toLocaleString('en-US')} kg`],
  ]
  return (
    <div className="nd-card" style={{ padding: 16, borderRadius: 16 }} onClick={abrir}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(201,110,75,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
          {lote.tipoCafe === 'verde' ? '🌿' : '☕'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{lote.nombre}</div>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>
            🌾 {[lote.caficultorNombre, lote.caficultorRegion].filter(Boolean).join(' · ')}
          </div>
        </div>
        <span style={{ fontSize: 9, fontWeight: 700, color: etiqueta.color, flexShrink: 0 }}>{etiqueta.texto}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12, padding: 10, background: 'var(--tw-bg)', borderRadius: 10 }}>
        {specs.map(([k, v]) => (
          <div key={k}>
            <div style={{ fontSize: 8, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{k}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--tw-terra)' }}>{soles(lote.precioBaseKgCents)}/kg</div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{minimo ? `Mínimo: ${minimo} kg` : negociable ? 'Negociable' : 'Precio base'}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {features.muestras && (configMuestra(lote)?.stock ?? 0) > 0 && (
            <button type="button" style={btnOutline} onClick={e => { e.stopPropagation(); navigate(rutaNuevaMuestra(lote.id)) }}>🧪 Muestra</button>
          )}
          <button type="button" style={btnTerra} onClick={e => { e.stopPropagation(); abrir() }}>
            {negociable && features.cotizaciones ? '🤝 Negociar' : 'Ver lote →'}
          </button>
        </div>
      </div>
    </div>
  )
}

const NegociacionFila: React.FC<{ c: CotizacionONE; confirmando: boolean; enviando: boolean; bloqueado: boolean; onAceptar: () => void }> = ({ c, confirmando, enviando, bloqueado, onAceptar }) => {
  const ronda = c.rondas[c.rondas.length - 1]
  // Lo que costará el pedido: createPedidoFromCotizacion suma el seguro de carga (SEG-02) y el envío acordado.
  const subtotal = totalNegociacionCents(c)
  const seguro = calcularSeguroCarga(subtotal, true)
  const total = subtotal + seguro + (ronda?.envio?.costoCents ?? 0)
  // RESPONDIDA = el caficultor puso el último precio: es la única que el comprador puede aceptar.
  const recibida = c.estado === 'RESPONDIDA'
  const { label, color } = recibida
    ? { label: '🔵 Contraoferta', color: '#7090c0' }
    : c.estado === 'CONTRAOFERTA' ? { label: '🟡 Esperando respuesta', color: '#c9a060' } : { label: '🟡 Nueva', color: '#c9a060' }
  return (
    <div className="nd-card nd-fila" onClick={() => navigate(rutaOferta(c.id))}>
      <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{c.productoNombre}</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{c.caficultorNombre}{ronda ? ` · ${ronda.kgSolicitados} kg` : ''}</div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>{ronda ? `${soles(ronda.precioOfertadoCents)}/kg` : '—'}</div>
        <span style={{ fontSize: 9, fontWeight: 700, color }}>{label}</span>
      </div>
      {recibida && (
        <button type="button" disabled={bloqueado} style={{ ...btnTerra, opacity: bloqueado ? .6 : 1 }} onClick={e => { e.stopPropagation(); onAceptar() }}>
          {enviando ? 'Aceptando…' : confirmando ? `Confirmar ${soles(total)}${total > subtotal ? ' (total)' : ''}` : 'Aceptar precio'}
        </button>
      )}
    </div>
  )
}

const OrdenFila: React.FC<{ p: PedidoONE }> = ({ p }) => {
  const { label, color } = estadoPedido(p)
  const [primero, ...resto] = p.items ?? []
  const lote = primero ? `${primero.productoNombre} × ${primero.qty > 1 ? `${primero.qty} de ` : ''}${primero.presentacion}${resto.length ? ` +${resto.length}` : ''}` : 'Pedido'
  return (
    <div className="nd-card nd-fila" onClick={() => navigate(RUTA_COMPRAS)}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: 'rgba(201,110,75,.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>📦</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{p.id}</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{lote} · {fechaCorta(p.createdAt)}{p.origenCotizacion ? ' · De una negociación' : ''}</div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-terra)', marginBottom: 3 }}>{soles(p.totalCents ?? 0)}</div>
        <span style={{ fontSize: 9, fontWeight: 700, color }}>{label}</span>
      </div>
      {puedePagar(p) && (
        <button type="button" style={btnTerra} onClick={e => { e.stopPropagation(); navigate(RUTA_COMPRAS) }}>Pagar pedido</button>
      )}
    </div>
  )
}

const Vacio: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: 12, color: 'var(--tw-text-muted)', border: '1px dashed var(--tw-border)', borderRadius: 14 }}>{children}</div>
)

/** Dashboard B2B con la empresa ya evaluada. Mockup: tunay-wasi-docs/static/mockups/screens/portal-b2b.html */
const NegocioInicioAprobado: React.FC = () => {
  const features = useFeatures()
  const { usuario, usuarioId, isDemo, pedidos, muestras, carritoCount, toast, recargar } = useNegocioContext()
  const [cotizaciones, setCotizaciones] = useState<CotizacionONE[] | null>(isDemo ? [] : null)
  const [errorCotizaciones, setErrorCotizaciones] = useState(false)
  const [lotes, setLotes] = useState<LoteDestacado[]>([])
  const [tabPedida, setTabElegida] = useState<'negociaciones' | 'ordenes'>('negociaciones')
  const tabElegida = features.verCotizaciones ? tabPedida : 'ordenes'
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<string | null>(null)

  useEffect(() => {
    if (isDemo) return
    let vigente = true
    fetchCotizacionesNegocio(usuarioId)
      .then(cs => { if (vigente) setCotizaciones(cs) })
      .catch(e => { console.error('[NegocioInicio] cotizaciones', e); if (vigente) setErrorCotizaciones(true) })
    fetchProductos()
      .then(ps => { if (vigente) setLotes(lotesDestacados(ps)) })
      .catch(e => console.error('[NegocioInicio] lotes', e))
    return () => { vigente = false }
  }, [usuarioId, isDemo])

  const aprobada = usuario?.empresa?.estadoAprobacion === 'APPROVED'
  const nombre = usuario?.nombre?.split(' ')[0] ?? ''
  const subtitulo = [usuario?.empresa?.razonSocial, aprobada ? 'Comprador verificado' : ''].filter(Boolean).join(' · ')
  const k = resumirNegocio(pedidos, cotizaciones ?? [], muestras)
  const negActivas = k.negociaciones.length
  const enCurso = k.enCamino + k.porDespachar
  const ordenes = pedidos.filter(p => !p.cancelado)
  const hayCotizaciones = cotizaciones !== null

  async function aceptar(c: CotizacionONE) {
    if (enviando) return
    // Aceptar crea el pedido y no se puede deshacer desde aquí: pide un segundo clic con el total.
    if (confirmando !== c.id) { setConfirmando(c.id); return }
    setEnviando(c.id)
    try {
      await responderCotizacion({ cotizacionId: c.id, autorRol: 'buyer_b2b', accion: 'aceptar' })
      setCotizaciones(cs => (cs ?? []).filter(x => x.id !== c.id))
      toast('Precio aceptado · pedido por pagar', 'ok')
      navigate(RUTA_COMPRAS)
    } catch (e) {
      console.error('[NegocioInicio] aceptar', e)
      toast('No se pudo aceptar el precio. Revisa Mis Ofertas.', 'error')
      recargar()
    } finally {
      setEnviando(null)
      setConfirmando(null)
    }
  }

  return (
    <div className="nd">
      <style>{CSS}</style>

      <div className="nd-cab" style={{ marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--tw-text)' }}>{saludo()}{nombre ? `, ${nombre}` : ''} 👋</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{subtitulo}</div>
        </div>
        <button type="button" style={{ ...btnTerra, padding: '11px 20px', borderRadius: 11, fontSize: 12 }} onClick={() => navigate('/')}>🔍 Explorar lotes disponibles</button>
      </div>

      <div className="nd-kpis">
        <Kpi ico="💰" label="Compras confirmadas" value={soles(k.compradoCents)} accent="var(--tw-terra)" href={RUTA_COMPRAS}
          sub={`${k.pagados} ${k.pagados === 1 ? 'pedido pagado' : 'pedidos pagados'}${k.porPagar ? ` · ${soles(k.porPagarCents)} por pagar` : ''}`} />
        <Kpi ico="🚚" label="Pedidos en curso" value={`${enCurso} en curso`} accent="#7090c0" href={RUTA_COMPRAS}
          sub={`${k.enCamino} en camino · ${k.porDespachar} por despachar · ${k.entregados} ${k.entregados === 1 ? 'entregado' : 'entregados'}`} />
        {features.verCotizaciones && <Kpi ico="🤝" label="Negociaciones en curso" accent="#8faf8a" href={RUTA_OFERTAS}
          value={hayCotizaciones ? `${negActivas} ${negActivas === 1 ? 'activa' : 'activas'}` : '—'}
          sub={hayCotizaciones ? `Valor en trato: ${soles(k.enTratoCents)}` : errorCotizaciones ? 'No se pudo cargar' : 'Cargando…'} />}
        {features.verMuestras && <Kpi ico="🧪" label="Muestras solicitadas" value={`${k.muestrasEnCamino} en camino`} accent="#c9a060" href={RUTA_MUESTRAS_NEGOCIO}
          sub={`${k.muestrasPorPagar} por pagar`} />}
      </div>

      {carritoCount > 0 && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(201,110,75,.07)', border: '1px solid rgba(201,110,75,.25)', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <span>🛒</span>
          <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)' }}>Tienes {carritoCount} ítem{carritoCount > 1 ? 's' : ''} en tu carrito</span>
          <button type="button" style={btnOutline} onClick={() => navigate('/carrito')}>Ir al carrito →</button>
        </div>
      )}

      {lotes.length > 0 && (
        <>
          <div className="nd-cab">
            <div className="nd-titulo">Lotes disponibles destacados</div>
            <button type="button" style={btnOutline} onClick={() => navigate('/')}>Ver todos →</button>
          </div>
          <div className="nd-lotes">{lotes.map(l => <LoteCard key={l.lote.id} {...l} />)}</div>
        </>
      )}

      <div className="nd-cab">
        <div role="tablist" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {features.verCotizaciones && <button type="button" role="tab" className="nd-tab" aria-selected={tabElegida === 'negociaciones'} onClick={() => setTabElegida('negociaciones')}>
            🤝 Negociaciones activas{hayCotizaciones ? ` (${negActivas})` : ''}
          </button>}
          <button type="button" role="tab" className="nd-tab" aria-selected={tabElegida === 'ordenes'} onClick={() => setTabElegida('ordenes')}>
            📦 Órdenes ({ordenes.length})
          </button>
        </div>
        <button type="button" style={btnOutline} onClick={() => navigate(tabElegida === 'ordenes' ? RUTA_COMPRAS : RUTA_OFERTAS)}>Ver todas →</button>
      </div>
      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 10 }}>
        {tabElegida === 'ordenes'
          ? 'Tratos cerrados. Cuentan como compra confirmada cuando los pagas.'
          : 'Precios tentativos. No suman en tus compras hasta aceptar el precio y pagar.'}
      </div>

      {tabElegida === 'ordenes'
        ? ordenes.length
          ? ordenes.slice(0, MAX_FILAS).map(p => <OrdenFila key={p.id} p={p} />)
          : <Vacio>Aún no tienes órdenes.</Vacio>
        : errorCotizaciones
          ? <Vacio>No se pudieron cargar tus negociaciones. Vuelve a intentarlo en un momento.</Vacio>
          : !hayCotizaciones
            ? <Vacio>Cargando negociaciones…</Vacio>
            : negActivas
              ? k.negociaciones.slice(0, MAX_FILAS).map(c => (
                <NegociacionFila key={c.id} c={c} confirmando={confirmando === c.id} enviando={enviando === c.id}
                  bloqueado={enviando !== null || !aprobada} onAceptar={() => void aceptar(c)} />
              ))
              : <Vacio>No tienes negociaciones activas. Envía una oferta desde un lote del catálogo.</Vacio>}
    </div>
  )
}

export default NegocioInicioAprobado
