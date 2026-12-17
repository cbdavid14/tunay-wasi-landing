import React, { useMemo, useRef, useState } from 'react'
import { auth } from '../../../shared/firebase'
import { subirArchivoPrivado } from '../../archivosPrivados'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { subirVoucher, subirVoucherGrupo } from '../../service'
import { demoSubirVoucher, demoSubirVoucherGrupo } from '../../demoService'
import type { PedidoONE } from '../../types'
import { PEDIDOS_B2C_CSS } from './_shared/pedidosB2CStyles'
import {
  agenciaLabel, caficultoresDe, esEnCamino, esSinPago, estadoPedido, formatCents, formatFechaCorta,
  pedidoIdVisible, presentacionLabel, puedeSubirVoucher, rutaDetallePedido, TONO_COLOR,
} from './_shared/pedidoB2C'
import ConsumoPedidoDetalle from './ConsumoPedidoDetalle'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  /** Si viene, se muestra el detalle de ese pedido (/consumo/mis-pedidos/:id). */
  pedidoId?: string
}

type Filtro = 'todos' | 'sinpago' | 'camino'

type Bloque =
  | { tipo: 'grupo'; grupoId: string; pedidos: PedidoONE[]; fecha: string }
  | { tipo: 'pedido'; pedido: PedidoONE; fecha: string }

function pasaFiltro(p: PedidoONE, f: Filtro): boolean {
  if (f === 'sinpago') return esSinPago(p)
  if (f === 'camino') return esEnCamino(p)
  return true
}

const MAX_ITEMS_CARD = 3

const PedidoCard: React.FC<{ p: PedidoONE; enGrupo: boolean; onSubirVoucher?: () => void; subiendo: boolean }> = ({ p, enGrupo, onSubirVoucher, subiendo }) => {
  const est = estadoPedido(p)
  const cafis = caficultoresDe(p)
  const items = p.items ?? []
  const nProductos = items.length
  const tracking = esEnCamino(p) && p.codigoAgencia ? `${agenciaLabel(p.agencia) || 'Agencia'}: ${p.codigoAgencia}` : ''
  const abrir = () => navigate(rutaDetallePedido(p.id))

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
          {formatFechaCorta(p.createdAt)} · {nProductos} producto{nProductos === 1 ? '' : 's'}
        </div>
      </div>
      <div>
        {items.slice(0, MAX_ITEMS_CARD).map((it, i) => (
          <div key={`${it.productoId}-${it.presentacion}-${i}`} className="twp-prod">
            <div className="twp-thumb">☕</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="twp-prod-name">{it.productoNombre}</div>
              <div className="twp-prod-sub">
                {presentacionLabel(it.presentacion)} × {it.qty}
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
      <div className="twp-footer">
        <div>
          <div className="twp-mini">{enGrupo && p.subPedidoLetra ? `Subtotal ${p.subPedidoLetra}` : 'Total'}</div>
          <div className="twp-total">{formatCents(p.totalCents)}</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {onSubirVoucher && (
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

const ConsumoMisPedidosContent: React.FC = () => {
  const { pedidos, setPedidos, toast, isDemo } = useConsumoContext()
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({})
  const [voucherDestino, setVoucherDestino] = useState<{ tipo: 'pedido' | 'grupo'; id: string } | null>(null)
  const [subiendo, setSubiendo] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const ordenados = useMemo(
    () => [...pedidos].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    [pedidos],
  )

  const conteo = useMemo(() => ({
    todos: ordenados.length,
    sinpago: ordenados.filter(esSinPago).length,
    camino: ordenados.filter(esEnCamino).length,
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
      console.error('[ConsumoMisPedidos] voucher:', err)
      toast('No se pudo subir el voucher. Inténtalo de nuevo.', 'error')
    } finally {
      setSubiendo(null)
      setVoucherDestino(null)
    }
  }

  const chips: { id: Filtro; label: string }[] = [
    { id: 'todos', label: `Todos (${conteo.todos})` },
    { id: 'sinpago', label: `Sin pago (${conteo.sinpago})` },
    { id: 'camino', label: `En camino (${conteo.camino})` },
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
            {enFiltro.map(p => <PedidoCard key={p.id} p={p} enGrupo subiendo={false} />)}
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
      <h1 className="twp-title">📦 Mis Pedidos</h1>
      <p className="twp-sub">Historial y seguimiento de tus compras</p>

      {ordenados.length === 0 ? (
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
              {filtro === 'sinpago' ? 'No tienes pedidos pendientes de pago.' : 'No tienes pedidos en camino ahora.'}
            </div>
          )}
        </>
      )}

      <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={onVoucherElegido} />
    </div>
  )
}

const ConsumoMisPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath, pedidoId }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    {pedidoId ? <ConsumoPedidoDetalle pedidoId={pedidoId} /> : <ConsumoMisPedidosContent />}
  </ConsumoLayout>
)

function subirVoucherPrivado(file: File): Promise<string> {
  const uid = auth.currentUser?.uid
  if (!uid) return Promise.reject(new Error('Inicia sesión para subir el voucher'))
  return subirArchivoPrivado(file, 'vouchers', uid)
}

export default ConsumoMisPedidos
