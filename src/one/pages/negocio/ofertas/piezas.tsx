// Piezas comunes de las negociaciones B2B: filas, condiciones, desglose, estado y diálogo.
import React, { useEffect, useRef } from 'react'
import type { CotizacionONE, PedidoONE, ProductoONE } from '../../../types'
import {
  cafeCents, envioTxt, estaAbierta, estaVencida, filasTrato, HORAS_PAGO, HORAS_URGENTE, horasRestantes, meToca,
  seguroCents, soles, totalCents, type Condiciones,
} from '../../../negociacion'
import { PROCESO_LABELS } from '../../../config'
import { esSinPago } from '../../consumo/_shared/pedidoB2C'

export const Dato: React.FC<{ k: React.ReactNode; clase?: string; children: React.ReactNode }> = ({ k, clase = '', children }) => (
  <div className={`nx-dato ${clase}`}><span>{k}</span><b>{children}</b></div>
)

/** Ficha "Condiciones del trato". Con `previa` resalta lo que cambió. */
export const CondicionesTrato: React.FC<{ r: Condiciones; previa?: Condiciones; lote?: string }> = ({ r, previa, lote }) => {
  const seguro = seguroCents(r)
  return (
    <div>
      {lote && <Dato k="Lote">{lote}</Dato>}
      {filasTrato(r, previa).map(f => (
        <Dato key={f.label} clase={f.antes !== undefined ? 'cambio' : ''} k={<>{f.label}{f.antes !== undefined && <em>Cambió</em>}</>}>
          {f.antes !== undefined && <s>{f.antes}</s>}{f.valor}
        </Dato>
      ))}
      <Dato k="Plazo para pagar">{HORAS_PAGO} h desde el acuerdo</Dato>
      <Dato k="Seguro de carga">{seguro ? `${soles(seguro)} (1 %), lo paga el negocio` : 'No aplica, menos de S/ 500'}</Dato>
    </div>
  )
}

export const Desglose: React.FC<{ r: Condiciones; total?: string }> = ({ r, total = 'Total a pagar' }) => {
  const seguro = seguroCents(r)
  return (
    <>
      <Dato k={`${r.kgSolicitados || 0} kg a ${soles(r.precioOfertadoCents || 0)}`}>{soles(cafeCents(r) || 0)}</Dato>
      {seguro > 0 && <Dato k="Seguro de carga (1 %)">{soles(seguro)}</Dato>}
      <Dato k="Costo de envío">{envioTxt(r.envio)}</Dato>
      <Dato k={total} clase="tot">{soles(totalCents(r) || 0)}</Dato>
    </>
  )
}

export function estadoOferta(c: CotizacionONE): { clase: string; label: string } {
  if (c.estado === 'ACEPTADA') return { clase: 'ok', label: 'Aceptada' }
  if (estaVencida(c)) return { clase: 'mal', label: 'Vencida' }
  if (c.estado === 'RECHAZADA') return { clase: 'mal', label: 'Rechazada' }
  return meToca(c) ? { clase: 'toca', label: 'Te toca responder' } : { clase: 'espera', label: 'Esperando respuesta' }
}
export const PillOferta: React.FC<{ c: CotizacionONE }> = ({ c }) => {
  const e = estadoOferta(c)
  return <span className={`nx-pill ${e.clase}`}>{e.label}</span>
}

/** Horas para pagar un pedido nacido de una oferta, o null si no debe nada. */
export function horasParaPagar(p: PedidoONE | undefined): number | null {
  return p && esSinPago(p) ? horasRestantes(p.expiraAt ?? p.expiresAt) : null
}

export const Plazo: React.FC<{ c: CotizacionONE; pedido?: PedidoONE }> = ({ c, pedido }) => {
  if (pedido?.cancelado) return <div className="nx-s nx-rojo">Pedido cancelado</div>
  const pago = horasParaPagar(pedido)
  if (pago !== null) return <div className={`nx-s${pago <= HORAS_URGENTE ? ' nx-rojo' : ''}`}>{pago ? `Tienes ${pago} h para pagar` : 'Venció el plazo para pagar'}</div>
  const h = estaAbierta(c) ? horasRestantes(c.expiraAt) : null
  if (h === null) return null
  if (h > HORAS_URGENTE) return <div className="nx-s">Vence en {h} h</div>
  return <div className="nx-s nx-rojo">🔴 {meToca(c) ? `Si no respondes en ${h} h, la oferta expira` : `Expira en ${h} h si el caficultor no responde`}</div>
}

// ─── Lote ────────────────────────────────────────────────────────────────────
const EVIDENCIA = { N1: 'Declarado por productor', N2: 'Con documento verificado', N3: 'Con cateo verificado' } as const
export function evidenciaDe(p: ProductoONE): { nivel: keyof typeof EVIDENCIA; texto: string; verificada: boolean } {
  const verificada = p.evidenciaStatus === 'APPROVED' && (p.evidenciaNivel === 'N2' || p.evidenciaNivel === 'N3')
  const nivel = verificada && p.evidenciaNivel ? p.evidenciaNivel : 'N1'
  return { nivel, texto: EVIDENCIA[nivel], verificada }
}
export const Sellos: React.FC<{ p: ProductoONE }> = ({ p }) => {
  const e = evidenciaDe(p)
  return <div className="nx-sellos"><span>{e.nivel} · {e.texto}</span></div>
}
export const procesoTxt = (p: ProductoONE) => PROCESO_LABELS[p.proceso] ?? p.proceso
export const caficultorTxt = (nombre: string, p?: ProductoONE) => [nombre, p?.caficultorRegion].filter(Boolean).join(' · ')
/** Lote de la ficha "Condiciones del trato". */
export const loteTxt = (c: CotizacionONE, p?: ProductoONE) => p ? `${c.productoNombre} · ${procesoTxt(p)} · ${evidenciaDe(p).texto}` : c.productoNombre

// ─── Diálogo ─────────────────────────────────────────────────────────────────
/** Capa modal: atrapa el foco, cierra con Escape o al tocar fuera y devuelve el foco a quien la abrió. */
export const Capa: React.FC<{ titulo: string; lado?: boolean; onCerrar: () => void; children: React.ReactNode }> = ({ titulo, lado, onCerrar, children }) => {
  const caja = useRef<HTMLElement>(null)
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar
  useEffect(() => {
    const abridor = document.activeElement as HTMLElement | null
    const nodo = caja.current
    const enfocables = () => [...(nodo?.querySelectorAll<HTMLElement>('input,textarea,select,a[href],button:not(:disabled)') ?? [])]
    enfocables()[0]?.focus({ preventScroll: true })
    const tecla = (e: KeyboardEvent) => {
      // Con dos capas abiertas (ficha sobre contraoferta) solo responde la que tiene el foco.
      if (!nodo?.contains(document.activeElement) && document.activeElement !== document.body) return
      if (e.key === 'Escape') { e.stopImmediatePropagation(); cerrar.current() }
      if (e.key !== 'Tab') return
      const f = enfocables()
      const [a, z] = [f[0], f[f.length - 1]]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z?.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus() }
    }
    document.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('keydown', tecla); abridor?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <div className={`nx-velo${lado ? ' lado' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) onCerrar() }}>
      <section ref={caja} className={lado ? 'nx-ficha' : 'nx-dialogo'} role="dialog" aria-modal="true" aria-label={titulo}>{children}</section>
    </div>
  )
}

export type Filtro = 'activas' | 'responder' | 'aceptadas' | 'noconcretadas'
const FILTROS: Record<Filtro, { label: string; vacio: string }> = {
  activas: { label: 'Activas', vacio: 'No tienes negociaciones activas.' },
  responder: { label: 'Por responder', vacio: 'No tienes ofertas por responder.' },
  aceptadas: { label: 'Aceptadas', vacio: 'Aún no tienes ofertas aceptadas.' },
  noconcretadas: { label: 'No concretadas', vacio: 'No tienes ofertas rechazadas ni vencidas.' },
}
export const vacioFiltro = (f: Filtro) => FILTROS[f].vacio
export const filtroDe = (c: CotizacionONE): Filtro => estaAbierta(c) ? 'activas' : c.estado === 'ACEPTADA' ? 'aceptadas' : 'noconcretadas'
/** `toca`: si le toca responder a quien mira la pantalla (negocio o caficultor). */
export const pasaFiltro = (c: CotizacionONE, f: Filtro, toca: (c: CotizacionONE) => boolean = meToca) =>
  f === 'responder' ? toca(c) : filtroDe(c) === f

export const TabsOfertas: React.FC<{ cotizaciones: CotizacionONE[]; filtro: Filtro; onFiltro: (f: Filtro) => void; toca?: (c: CotizacionONE) => boolean }> = ({ cotizaciones, filtro, onFiltro, toca }) => {
  const caja = useRef<HTMLDivElement>(null)
  // En móvil los filtros se desplazan: el elegido queda a la vista.
  useEffect(() => {
    const el = caja.current
    const on = el?.querySelector<HTMLElement>('.on')
    if (el && on) el.scrollLeft += on.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - on.offsetWidth) / 2
  }, [filtro])
  return (
    <div className="nx-tabs" ref={caja} role="group" aria-label="Filtrar ofertas por estado">
      {(Object.keys(FILTROS) as Filtro[]).map(k => (
        <button key={k} type="button" className={`nx-tab${k === filtro ? ' on' : ''}`} aria-pressed={k === filtro} onClick={() => onFiltro(k)}>
          {FILTROS[k].label}<b>{cotizaciones.filter(c => pasaFiltro(c, k, toca)).length}</b>
        </button>
      ))}
    </div>
  )
}
