import { textoEnvioPedido } from '../envio'
import React, { useMemo, useRef, useState } from 'react'
import { auth } from '../../shared/firebase'
import { subirArchivoPrivado } from '../archivosPrivados'
import { navigate } from '@/router'
import { subirVoucher, subirVoucherGrupo } from '../service'
import { demoSubirVoucher, demoSubirVoucherGrupo } from '../demoService'
import type { PedidoONE } from '../types'
import { entregaTxt, HORAS_URGENTE, horasRestantes, soles } from '../negociacion'
import { useFeatures } from '../features'
import { rutaOfertarLote, rutaPagoOferta } from '../pages/negocio/_shared/rutas'
import { PEDIDOS_B2C_CSS } from '../pages/consumo/_shared/pedidosB2CStyles'
import {
  agenciaLabel, caficultoresDe, esEnCamino, esEntregado, esSinPago, estadoPedido, formatCents, formatFechaCorta,
  pedidoIdVisible, presentacionLabel, puedeSubirVoucher, TONO_COLOR,
} from '../pages/consumo/_shared/pedidoB2C'

type Filtro = 'todos' | 'sinpago' | 'camino' | 'cancelado'

type Bloque =
  | { tipo: 'grupo'; grupoId: string; pedidos: PedidoONE[]; fecha: string }
  | { tipo: 'pedido'; pedido: PedidoONE; fecha: string }

function pasaFiltro(p: PedidoONE, f: Filtro): boolean {
  if (f === 'sinpago') return esSinPago(p)
  if (f === 'camino') return esEnCamino(p)
  if (f === 'cancelado') return !!p.cancelado
  return true
}

const MAX_ITEMS_CARD = 3

/** Pedido que nació de una oferta aceptada: lo acordado, el plazo para pagar y la acción que toca. */
function datosDeOferta(p: PedidoONE, puedeOfertar: boolean) {
  if (!p.origenCotizacion) return null
  const it = p.items?.[0]
  const kg = parseFloat(it?.presentacion ?? '') || 0
  const envio = Object.values(p.envioDetalle ?? {})[0]
  const debe = esSinPago(p)
  return {
    cantidad: it && kg ? `${kg} kg a ${soles(Math.round(it.subtotalCents / kg))}` : '',
    entrega: entregaTxt(envio && { modo: envio.tipo, agenciaNombre: agenciaLabel(envio.agencia as PedidoONE['agencia']), direccion: p.direccionEntrega }),
    costoEnvio: p.deliveryCents ? soles(p.deliveryCents) : envio ? textoEnvioPedido([envio]) : 'A coordinar',
    horas: debe ? horasRestantes(p.expiraAt ?? p.expiresAt) : null,
    accion: debe ? { t: 'Pagar', ruta: rutaPagoOferta(p.origenCotizacion) }
      : p.cancelado && it && puedeOfertar ? { t: 'Volver a ofertar', ruta: rutaOfertarLote(it.productoId, kg) } : null,
  }
}

const PedidoCard: React.FC<{ p: PedidoONE; enGrupo: boolean; onSubirVoucher?: () => void; subiendo: boolean; rutaDetalle: (id: string) => string }> = ({ p, enGrupo, onSubirVoucher, subiendo, rutaDetalle }) => {
  const est = estadoPedido(p)
  const cafis = caficultoresDe(p)
  const items = p.items ?? []
  const nProductos = items.length
  const tracking = esEnCamino(p) && p.codigoAgencia ? `${agenciaLabel(p.agencia) || 'Agencia'}: ${p.codigoAgencia}` : ''
  const oferta = datosDeOferta(p, useFeatures().cotizaciones)
  const abrir = () => navigate(rutaDetalle(p.id))

  return (
    <div className="twp-card" role="button" tabIndex={0} onClick={abrir} onKeyDown={e => { if (e.key === 'Enter') abrir() }}>
      <div className="twp-row" style={{ marginBottom: 6, flexWrap: 'wrap' }}>
        {enGrupo && p.subPedidoLetra && <span className="twp-letra">{p.subPedidoLetra}</span>}
        {cafis.slice(0, 2).map(c => <span key={c} className="twp-cafi">🌱 {c}</span>)}
        {cafis.length > 2 && <span className="twp-mini">+{cafis.length - 2} más</span>}
        <span className="twp-status" style={{ color: TONO_COLOR[est.tono] }}>{est.ico} {est.label}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
        <div className="twp-id">{pedidoIdVisible(p)}</div>
        <div className="twp-date">
          {formatFechaCorta(p.createdAt)} · {oferta ? '🤝 Desde una oferta' : `${nProductos} producto${nProductos === 1 ? '' : 's'}`}
        </div>
      </div>
      <div>
        {items.slice(0, MAX_ITEMS_CARD).map((it, i) => (
          <div key={`${it.productoId}-${it.presentacion}-${i}`} className="twp-prod">
            <div className="twp-thumb">☕</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="twp-prod-name">{it.productoNombre}</div>
              <div className="twp-prod-sub">
                {oferta?.cantidad || `${presentacionLabel(it.presentacion)} × ${it.qty}`}
                {i === 0 && tracking ? ` · ${tracking}` : ''}
              </div>
            </div>
            <div className="twp-prod-price">{formatCents(it.subtotalCents)}</div>
          </div>
        ))}
        {nProductos > MAX_ITEMS_CARD && (
          <div className="twp-mini" style={{ marginLeft: 42, marginBottom: 6 }}>
            +{nProductos - MAX_ITEMS_CARD} producto{nProductos - MAX_ITEMS_CARD === 1 ? '' : 's'} más
          </div>
        )}
      </div>
      {oferta && (
        <div style={{ margin: '4px 0 8px' }}>
          <div className="twp-kv"><span className="twp-k">Entrega</span><span className="twp-v">{oferta.entrega}</span></div>
          <div className="twp-kv"><span className="twp-k">Costo de envío</span><span className="twp-v">{oferta.costoEnvio}</span></div>
        </div>
      )}
      <div className="twp-footer">
        <div>
          <div className="twp-mini">{enGrupo && p.subPedidoLetra ? `Subtotal ${p.subPedidoLetra}` : 'Total'}</div>
          <div className="twp-total">{formatCents(p.totalCents)}</div>
          {oferta && oferta.horas !== null && (
            <div style={{ fontSize: 11, fontWeight: 700, color: oferta.horas <= HORAS_URGENTE ? 'var(--tw-error)' : 'var(--tw-terra)' }}>
              {oferta.horas ? `Tienes ${oferta.horas} h para pagar` : 'Venció el plazo para pagar'}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {oferta?.accion && (
            <button className="twp-btn" onClick={e => { e.stopPropagation(); navigate(oferta.accion!.ruta) }}>{oferta.accion.t}</button>
          )}
          {onSubirVoucher && !oferta && (
            <button className="twp-btn" disabled={subiendo} onClick={e => { e.stopPropagation(); onSubirVoucher() }}>
              {subiendo ? 'Subiendo…' : 'Subir voucher'}
            </button>
          )}
          <button className="twp-ghost" onClick={e => { e.stopPropagation(); abrir() }}>Ver detalle</button>
        </div>
      </div>
    </div>
  )
}

interface Props {
  titulo: string
  subtitulo?: string
  pedidos: PedidoONE[]
  setPedidos: React.Dispatch<React.SetStateAction<PedidoONE[]>>
  toast: (text: string, tipo?: 'ok' | 'error' | 'info') => void
  isDemo: boolean
  rutaDetalle: (id: string) => string
  /** Los entregados salen de la lista y quedan en un "Historial" plegado al final; los cancelados van últimos y tienen su filtro. */
  separarHistorial?: boolean
}

/** Lista de pedidos del comprador (B2C y B2B). Mockup: tunay-wasi-docs/static/mockups/screens/negocio-pedidos.html */
const ListaPedidos: React.FC<Props> = ({ titulo, subtitulo, pedidos, setPedidos, toast, isDemo, rutaDetalle, separarHistorial = false }) => {
  const [verHistorial, setVerHistorial] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({})
  const [voucherDestino, setVoucherDestino] = useState<{ tipo: 'pedido' | 'grupo'; id: string } | null>(null)
  const [subiendo, setSubiendo] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const { ordenados, historial } = useMemo(() => {
    const todos = [...pedidos].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    const cerrado = (p: PedidoONE) => separarHistorial && !p.cancelado && esEntregado(p)
    const vigentes = todos.filter(p => !cerrado(p))
    return { ordenados: [...vigentes.filter(p => !p.cancelado), ...vigentes.filter(p => p.cancelado)], historial: todos.filter(cerrado) }
  }, [pedidos, separarHistorial])

  const conteo = useMemo(() => ({
    todos: ordenados.length,
    sinpago: ordenados.filter(esSinPago).length,
    camino: ordenados.filter(esEnCamino).length,
    cancelado: ordenados.filter(p => p.cancelado).length,
  }), [ordenados])

  // Bloques: pedidos sueltos y grupos de checkout (solo si el grupo tiene 2+ pedidos)
  const bloques = useMemo<Bloque[]>(() => {
    const porGrupo = new Map<string, PedidoONE[]>()
    for (const p of ordenados) {
      if (!p.grupoCheckoutId) continue
      const g = porGrupo.get(p.grupoCheckoutId) ?? []
      g.push(p)
      porGrupo.set(p.grupoCheckoutId, g)
    }
    const vistos = new Set<string>()
    const out: Bloque[] = []
    for (const p of ordenados) {
      const grupoId = p.grupoCheckoutId
      const g = grupoId ? porGrupo.get(grupoId) : undefined
      if (grupoId && g && g.length > 1) {
        if (vistos.has(grupoId)) continue
        vistos.add(grupoId)
        const ordenG = [...g].sort((a, b) => (a.subPedidoLetra ?? '').localeCompare(b.subPedidoLetra ?? ''))
        out.push({ tipo: 'grupo', grupoId, pedidos: ordenG, fecha: p.createdAt })
      } else {
        out.push({ tipo: 'pedido', pedido: p, fecha: p.createdAt })
      }
    }
    return out
  }, [ordenados])

  function pedirVoucher(destino: { tipo: 'pedido' | 'grupo'; id: string }) {
    setVoucherDestino(destino)
    fileRef.current?.click()
  }

  async function onVoucherElegido(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    const destino = voucherDestino
    if (!file || !destino) return
    setSubiendo(destino.id)
    try {
      let url = 'demo-voucher'
      if (destino.tipo === 'grupo') {
        if (isDemo) await demoSubirVoucherGrupo(destino.id, url)
        else { url = await subirVoucherPrivado(file); await subirVoucherGrupo(destino.id, url) }
        setPedidos(prev => prev.map(p => p.grupoCheckoutId === destino.id ? { ...p, pagoStatus: 'voucher_subido', voucherUrl: url } : p))
      } else {
        if (isDemo) await demoSubirVoucher(destino.id, url)
        else { url = await subirVoucherPrivado(file); await subirVoucher(destino.id, url) }
        setPedidos(prev => prev.map(p => p.id === destino.id ? { ...p, pagoStatus: 'voucher_subido', voucherUrl: url } : p))
      }
      toast('Voucher subido. Lo verificaremos pronto.', 'ok')
    } catch (err) {
      console.error('[ListaPedidos] voucher:', err)
      toast('No se pudo subir el voucher. Inténtalo de nuevo.', 'error')
    } finally {
      setSubiendo(null)
      setVoucherDestino(null)
    }
  }

  const chips: { id: Filtro; label: string }[] = [
    { id: 'todos', label: `Todos (${conteo.todos})` },
    { id: 'sinpago', label: `Por pagar (${conteo.sinpago})` },
    { id: 'camino', label: `En camino (${conteo.camino})` },
    ...(conteo.cancelado ? [{ id: 'cancelado' as const, label: `Cancelados (${conteo.cancelado})` }] : []),
  ]

  let visibles = 0
  const contenido = bloques.map(b => {
    if (b.tipo === 'pedido') {
      if (!pasaFiltro(b.pedido, filtro)) return null
      visibles++
      const p = b.pedido
      return (
        <PedidoCard
          key={p.id}
          p={p}
          enGrupo={false}
          rutaDetalle={rutaDetalle}
          subiendo={subiendo === p.id}
          onSubirVoucher={puedeSubirVoucher(p) ? () => pedirVoucher({ tipo: 'pedido', id: p.id }) : undefined}
        />
      )
    }
    const enFiltro = b.pedidos.filter(p => pasaFiltro(p, filtro))
    if (enFiltro.length === 0) return null
    visibles += enFiltro.length
    const colapsado = colapsados[b.grupoId] ?? false
    const totalGrupo = b.pedidos.reduce((s, p) => s + (p.totalCents ?? 0), 0)
    const grupoSinPago = b.pedidos.some(puedeSubirVoucher)
    return (
      <div key={b.grupoId}>
        <div className="twp-grupo-banner" onClick={() => setColapsados(prev => ({ ...prev, [b.grupoId]: !colapsado }))}>
          <span>🛍️</span><strong>Grupo de pedidos</strong>
          <span>· Checkout {formatFechaCorta(b.fecha)} · {b.pedidos.length} pedidos · voucher único</span>
          <span style={{ marginLeft: 'auto' }}>{colapsado ? '▸' : '▾'}</span>
        </div>
        {colapsado ? <div style={{ marginBottom: 12 }} /> : (
          <div className="twp-grupo-wrap">
            {enFiltro.map(p => <PedidoCard key={p.id} p={p} enGrupo subiendo={false} rutaDetalle={rutaDetalle} />)}
            {grupoSinPago && (
              <div className="twp-grupo-cta">
                <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
                  Total grupo: <strong style={{ color: 'var(--tw-terra)' }}>{formatCents(totalGrupo)}</strong> · 1 voucher cubre los {b.pedidos.length} pedidos
                </div>
                <button className="twp-btn" disabled={subiendo === b.grupoId} onClick={() => pedirVoucher({ tipo: 'grupo', id: b.grupoId })}>
                  {subiendo === b.grupoId ? 'Subiendo…' : 'Subir voucher →'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    )
  })

  return (
    <div className="twp" style={{ maxWidth: 900 }}>
      <style>{PEDIDOS_B2C_CSS}</style>
      <h1 className="twp-title" style={subtitulo ? undefined : { marginBottom: 16 }}>📦 {titulo}</h1>
      {subtitulo && <p className="twp-sub">{subtitulo}</p>}

      {pedidos.length === 0 ? (
        <div className="twp-empty">
          <div style={{ fontSize: 32, marginBottom: 12 }}>📦</div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>No tienes pedidos aún</div>
          <div>Explora el catálogo y haz tu primera compra</div>
          <button className="twp-btn" style={{ marginTop: 16 }} onClick={() => navigate('/')}>Ver catálogo</button>
        </div>
      ) : (
        <>
          <div className="twp-filters">
            {chips.map(c => (
              <button key={c.id} className={`twp-chip${filtro === c.id ? ' on' : ''}`} onClick={() => setFiltro(c.id)}>{c.label}</button>
            ))}
          </div>
          {contenido}
          {visibles === 0 && (
            <div className="twp-empty">
              {filtro === 'sinpago' ? 'No tienes pedidos pendientes de pago.' : filtro === 'camino' ? 'No tienes pedidos en camino ahora.' : 'No tienes pedidos activos ahora.'}
            </div>
          )}
          {filtro === 'todos' && historial.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <button className="twp-ghost" aria-expanded={verHistorial} style={{ marginBottom: 10 }} onClick={() => setVerHistorial(v => !v)}>
                {verHistorial ? '▾' : '▸'} Historial ({historial.length})
              </button>
              {verHistorial && historial.map(p => <PedidoCard key={p.id} p={p} enGrupo={false} subiendo={false} rutaDetalle={rutaDetalle} />)}
            </div>
          )}
        </>
      )}

      <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={onVoucherElegido} />
    </div>
  )
}

function subirVoucherPrivado(file: File): Promise<string> {
  const uid = auth.currentUser?.uid
  if (!uid) return Promise.reject(new Error('Inicia sesión para subir el voucher'))
  return subirArchivoPrivado(file, 'vouchers', uid)
}

export default ListaPedidos
