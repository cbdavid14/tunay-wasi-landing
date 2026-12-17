/**
 * CheckoutONEv2.tsx — Checkout 4 pasos portado del mockup negocio-checkout-flow.html
 * Estilo fiel al mockup: compacto, ci-photo 72×72, ci-stepper, cta-terra, ship-opt, etc.
 */
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { navigate } from '@/router'
import type { CompradorPedidoONE, FormatoONE, LogisticaCaficultorONE } from '../types'
import { createPedido, subirVoucher, fetchLogisticaCaficultor, guardarEmpresaParaValidacion, MAX_ITEMS_PEDIDO } from '../service'
import { auth } from '../../shared/firebase'
import { subirArchivoPrivado } from '../archivosPrivados'
import { subirArchivoCloudinary } from '../pages/consumo/_shared/pedidoB2C'
import { calcularEnvio, kgDePresentacion, solesEnvio, textoEnvio, type EnvioCalculado } from '../envio'
import { demoCreatePedido, demoSubirVoucher, demoUploadVoucher, demoFetchLogisticaCaficultor } from '../demoService'
import { errorFormatoRuc } from '../documentos'
import { ONE_CONFIG, FORMATO_LABELS, calcularPrecioFinal, calcularSeguroCarga } from '../config'
import { track } from '../analytics'
import type { ItemCarrito } from '../../AppONE'
import { initCulqiEmbebido, destroyCulqiEmbebido, setCulqiTokenHandler, pagarPedidoConCulqi, CULQI_CONFIGURADO } from '@/features/checkout/adapters/culqiAdapter'
import type { CulqiTokenHandler } from '@/features/checkout/adapters/culqiAdapter'

// ─── Pasos ────────────────────────────────────────────────────────────────────
const PASO_CARRITO = 1
const PASO_ENVIO   = 2
const PASO_PAGO    = 3
const PASO_LISTO   = 4
const STEP_LABELS  = ['Carrito', 'Envío', 'Pago', 'Listo']

// ─── Persistencia ─────────────────────────────────────────────────────────────
const CHECKOUT_STATE_KEY = 'one_checkout_v2_state'

interface ModalidadEnvio { modo: 'agencia' | 'domicilio'; agenciaId: string }

interface CheckoutState {
  paso: number
  modalidadPorCaficultor: Record<string, ModalidadEnvio>
  activeAddr: string
  tipoComprobante: 'boleta' | 'factura'
  pagoMetodo: 'transferencia' | 'culqi'
  nombreLocal: string
  distritoLocal: string
}

function leerCheckoutState(): CheckoutState {
  try {
    const raw = localStorage.getItem(CHECKOUT_STATE_KEY)
    if (raw) {
      const guardado = JSON.parse(raw) as CheckoutState
      // Sin Culqi configurado no se puede volver a un checkout que había elegido tarjeta.
      if (guardado.pagoMetodo === 'culqi' && !CULQI_CONFIGURADO) guardado.pagoMetodo = 'transferencia'
      return guardado
    }
  } catch { /* ok */ }
  return { paso: PASO_CARRITO, modalidadPorCaficultor: {}, activeAddr: '', tipoComprobante: 'boleta', pagoMetodo: 'transferencia', nombreLocal: '', distritoLocal: '' }
}

function guardarCheckoutState(s: CheckoutState) {
  try { localStorage.setItem(CHECKOUT_STATE_KEY, JSON.stringify(s)) } catch { /* ok */ }
}

export function limpiarCheckoutState() {
  try { localStorage.removeItem(CHECKOUT_STATE_KEY) } catch { /* ok */ }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatCents(c: number) { return `S/ ${(c / 100).toFixed(0)}` }

/**
 * Voucher: va a Storage privado (SEC-04), solo lo ven el comprador y el admin.
 * Ficha RUC: sigue en Cloudinary porque el job de activación B2B la lee con Rekognition
 * (convierte el PDF en imagen con Cloudinary) y la ficha RUC es información pública de SUNAT.
 */
async function subirComprobante(file: File, isDemo: boolean, tipo: 'voucher' | 'fichaRuc'): Promise<string> {
  if (isDemo) return demoUploadVoucher(file)
  if (tipo === 'fichaRuc') return subirArchivoCloudinary(file, 'empresa_docs')
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Inicia sesión para adjuntar el comprobante')
  return subirArchivoPrivado(file, 'vouchers', uid)
}

function consolidarLineas(items: ItemCarrito[]): ItemCarrito[] {
  const map = new Map<string, ItemCarrito>()
  for (const item of items) {
    const key = `${item.producto.id}__${item.formato}`
    const prev = map.get(key)
    if (prev) map.set(key, { ...prev, qty: prev.qty + item.qty })
    else map.set(key, { ...item })
  }
  return Array.from(map.values())
}

function agruparPorCaficultor(items: ItemCarrito[]): Record<string, ItemCarrito[]> {
  return items.reduce<Record<string, ItemCarrito[]>>((acc, item) => {
    const k = item.producto.caficultorId ?? 'sin-caficultor'
    if (!acc[k]) acc[k] = []
    acc[k].push(item)
    return acc
  }, {})
}

interface RegionGroup {
  nombre: string
  emoji: string
  caficultores: Record<string, { nombre: string; items: ItemCarrito[] }>
}

function agruparPorRegion(items: ItemCarrito[]): Record<string, RegionGroup> {
  const result: Record<string, RegionGroup> = {}
  for (const item of items) {
    const region = (item.producto as any).region ?? (item.producto as any).caficultorRegion ?? 'Sin región'
    const cafId = item.producto.caficultorId ?? 'sin-caficultor'
    const cafNombre = item.producto.caficultorNombre ?? cafId
    if (!result[region]) {
      const emojis: Record<string, string> = { 'Cajamarca': '🌿', 'Amazonas': '🌲', 'San Martín': '☀️', 'Puno': '🏔️', 'Junín': '🌄', 'Cusco': '⛰️' }
      result[region] = { nombre: region, emoji: emojis[region] ?? '🌍', caficultores: {} }
    }
    if (!result[region].caficultores[cafId]) {
      result[region].caficultores[cafId] = { nombre: cafNombre, items: [] }
    }
    result[region].caficultores[cafId].items.push(item)
  }
  return result
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  items: ItemCarrito[]
  usuarioId: string
  usuarioNombre: string
  usuarioEmail: string
  usuarioTelefono: string
  nombreLocalInicial?: string
  distritoLocalInicial?: string
  isDemo?: boolean
  rolUsuario?: 'buyer_b2c' | 'buyer_b2b' | 'seller' | null
  estadoAprobacionB2B?: string | null
  rucEmpresa?: string | null
  razonSocialEmpresa?: string | null
  pasoInicial?: number
  esVisita?: boolean
  onPedidoConfirmado?: () => void
  onPasoChange?: (paso: number) => void
  onAbrirLogin?: () => void
  onVerDetalle?: (item: ItemCarrito) => void
  onItemsChange?: (items: ItemCarrito[]) => void
}

// ─── Stepper (mockup style) ───────────────────────────────────────────────────
/** DNI: 8 dígitos; CE y pasaporte: 6 a 12 letras o números. */
function documentoValido(tipo: 'DNI' | 'CE' | 'Pasaporte', valor: string): boolean {
  const v = valor.trim()
  return tipo === 'DNI' ? /^\d{8}$/.test(v) : /^[A-Za-z0-9]{6,12}$/.test(v)
}

const Stepper: React.FC<{ paso: number }> = ({ paso }) => (
  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20 }}>
    {STEP_LABELS.map((label, i) => {
      const n = i + 1
      const done = n < paso; const active = n === paso
      return (
        <React.Fragment key={n}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              border: `2px solid ${done ? 'var(--tw-sage)' : active ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
              background: done ? 'var(--tw-sage)' : active ? 'var(--tw-terra)' : 'var(--tw-bg)',
              color: (done || active) ? '#fff' : 'var(--tw-text-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 800, transition: 'all .2s',
            }}>
              {done ? '✓' : n}
            </div>
            <span style={{
              fontSize: 9, fontWeight: active ? 700 : 600,
              color: active ? 'var(--tw-terra)' : done ? 'var(--tw-text-muted)' : 'var(--tw-text-muted)',
              fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
            }}>{label}</span>
          </div>
          {i < STEP_LABELS.length - 1 && (
            <div style={{ flex: 1, height: 2, background: n < paso ? 'var(--tw-sage)' : 'var(--tw-border)', margin: '0 6px', marginBottom: 14, transition: 'background .2s' }} />
          )}
        </React.Fragment>
      )
    })}
  </div>
)

// ─── Resumen sidebar (mockup .sum-card) ──────────────────────────────────────
/** kg por caficultor del carrito (para sus reglas de envío gratis, SHP-03) */
function kgPorCaficultorDe(items: ItemCarrito[]): Record<string, number> {
  const kg: Record<string, number> = {}
  for (const item of items) {
    const cafId = item.producto.caficultorId ?? 'sin-caficultor'
    kg[cafId] = (kg[cafId] ?? 0) + kgDePresentacion(item.formato, item.qty)
  }
  return kg
}

/** Texto de cada opción en el paso Envío, con el costo que aplica a este pedido (SHP-03). */
function textoOpcionEnvio(log: LogisticaCaficultorONE | undefined, modo: 'agencia' | 'domicilio', kg: number): { sub: string; badge: string } {
  const e = calcularEnvio(log, modo, kg)
  const desde = e.gratisDesdeKg !== undefined ? `gratis desde ${e.gratisDesdeKg} kg` : ''
  if (e.estado === 'gratis') return { sub: `Gratis para este pedido (${desde})`, badge: 'GRATIS' }
  if (e.estado === 'tarifa') return { sub: desde ? `${solesEnvio(e.costoCents)} · ${desde}` : solesEnvio(e.costoCents), badge: solesEnvio(e.costoCents) }
  return { sub: desde ? `Flete a coordinar con el productor · ${desde}` : 'Costo de flete a coordinar con el productor', badge: '' }
}

/** Paso carrito: aún no hay modalidad elegida; se muestra la regla de envío gratis más cercana del caficultor. */
function nudgeEnvioCarrito(log: LogisticaCaficultorONE | undefined, kg: number): { texto: string; gratis: boolean } {
  const opciones = (['agencia', 'domicilio'] as const)
    .map(modo => ({ modo, e: calcularEnvio(log, modo, kg) }))
    .filter(o => o.e.gratisDesdeKg !== undefined)
  const gratis = opciones.filter(o => o.e.estado === 'gratis')
  if (gratis.length === 2) return { texto: 'Gratis a agencia y domicilio ✓', gratis: true }
  if (gratis.length === 1) return { texto: `Gratis a ${gratis[0].modo} ✓`, gratis: true }
  if (opciones.length) {
    const cerca = opciones.reduce((a, b) => (a.e.gratisDesdeKg! <= b.e.gratisDesdeKg! ? a : b))
    const falta = cerca.e.gratisDesdeKg! - kg
    const ambos = opciones.length === 2 && opciones[0].e.gratisDesdeKg === opciones[1].e.gratisDesdeKg
    return { texto: `faltan ${falta.toFixed(falta % 1 === 0 ? 0 : 2)} kg para envío gratis a ${ambos ? 'agencia y domicilio' : cerca.modo}`, gratis: false }
  }
  if (log && (log.tarifaFijaDomicilioSoles || log.tarifaFijaAgenciaSoles)) return { texto: 'Se calcula al elegir el envío', gratis: false }
  return { texto: 'A coordinar con el productor', gratis: false }
}

const ResumenCard: React.FC<{
  items: ItemCarrito[]
  modalidadPorCaficultor: Record<string, ModalidadEnvio>
  totalCents: number
  logisticasPorCaficultor: Record<string, LogisticaCaficultorONE>
  envioPorCaficultor: Record<string, EnvioCalculado>
  deliveryCents: number
  esB2b?: boolean
  esB2bPendiente?: boolean
  esCaficultor?: boolean
  paso?: number
}> = ({ items, modalidadPorCaficultor, totalCents, logisticasPorCaficultor, envioPorCaficultor, deliveryCents, esB2b, esB2bPendiente, esCaficultor, paso }) => {
  const grupos = agruparPorCaficultor(items)
  const totalUds = items.reduce((s, l) => s + l.qty, 0)

  // Subtotal (precio lista — el caficultor ya fijó su precio, no hay descuento B2B automático)
  const subtotalBase = items.reduce((s, l) => s + calcularPrecioFinal(l.producto.precioBaseKgCents, l.formato) * l.qty, 0)

  // kg acumulados por caficultor (para sus reglas de envío gratis)
  const kgPorCaficultor = kgPorCaficultorDe(items)

  const esPaso1 = paso === PASO_CARRITO || paso === undefined

  return (
    <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 16 }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>Resumen del pedido</div>

      {/* Paso 1: cabecera de productos + badge B2B */}
      {esPaso1 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginBottom: 6 }}>
            <span>Productos ({totalUds} ud{totalUds !== 1 ? 's' : ''})</span>
            <span style={{ fontWeight: 700, color: 'var(--tw-text)' }}>{formatCents(subtotalBase)}</span>
          </div>
          {esB2b && (
            <div style={{ fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 20, background: 'rgba(100,140,220,.12)', color: '#7090c0', fontFamily: 'Montserrat, sans-serif', display: 'inline-block', marginBottom: 6 }}>
              {esB2bPendiente ? '🤝 B2B · sujeto a validación' : '🤝 Cuenta empresa B2B'}
            </div>
          )}
          {esCaficultor && (
            <div style={{ fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 20, background: 'rgba(143,175,138,.15)', color: '#6d9767', fontFamily: 'Montserrat, sans-serif', display: 'inline-block', marginBottom: 6 }}>
              👁 Vista previa de comprador
            </div>
          )}
        </div>
      )}

      {/* Desglose por caficultor */}
      {Object.entries(grupos).map(([cafId, lineas]) => {
        const nombre = lineas[0].producto.caficultorNombre ?? cafId
        const sub = lineas.reduce((s, l) => s + calcularPrecioFinal(l.producto.precioBaseKgCents, l.formato) * l.qty, 0)
        const subFinal = sub
        const modalidad = modalidadPorCaficultor[cafId]
        const kgCaf = kgPorCaficultor[cafId] ?? 0
        const nudge = nudgeEnvioCarrito(logisticasPorCaficultor[cafId], kgCaf)
        const envioCaf = envioPorCaficultor[cafId]
        return (
          <div key={cafId} style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid var(--tw-border)' }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>☕ {nombre}</div>
            {!esPaso1 && lineas.map((l, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginBottom: 3 }}>
                <span>{l.producto.nombre.split(' — ')[0]} · {FORMATO_LABELS[l.formato]} ×{l.qty}</span>
                <span style={{ fontWeight: 700 }}>{formatCents(calcularPrecioFinal(l.producto.precioBaseKgCents, l.formato) * l.qty)}</span>
              </div>
            ))}
            {/* Envío por productor en Paso 1 */}
            {esPaso1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, fontFamily: 'Montserrat, sans-serif', marginBottom: 4 }}>
                <span style={{ color: 'var(--tw-text-muted)' }}>🚚 Envío · {kgCaf.toFixed(kgCaf % 1 === 0 ? 0 : 2)} kg</span>
                {nudge.gratis
                  ? <span style={{ color: '#25D366', fontWeight: 700 }}>{nudge.texto}</span>
                  : <span style={{ color: 'var(--tw-text-muted)', textAlign: 'right' }}>{nudge.texto}</span>
                }
              </div>
            )}
            {modalidad && !esPaso1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 4, fontFamily: 'Montserrat, sans-serif' }}>
                <span>🚚 {modalidad.modo === 'agencia' ? `Agencia ${modalidad.agenciaId}` : 'Domicilio'}</span>
                {!esB2b && envioCaf && <span style={{ fontWeight: 700, color: envioCaf.estado === 'gratis' ? '#25D366' : 'var(--tw-text-muted)' }}>{textoEnvio(envioCaf)}</span>}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginTop: 5, fontFamily: 'Montserrat, sans-serif' }}>
              <span>Subtotal</span><span>{formatCents(subFinal)}</span>
            </div>
          </div>
        )
      })}

      {/* Fila envío contextual (pasos 2–3): suma de las reglas de cada caficultor (SHP-03) */}
      {!esPaso1 && (() => {
        const hayDomicilio = Object.values(modalidadPorCaficultor).some(m => m.modo === 'domicilio')
        if (esB2b && hayDomicilio) {
          return (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#7090c0', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>
              <span>🚚 Flete (B2B)</span>
              <span style={{ fontStyle: 'italic' }}>Pendiente de cotización</span>
            </div>
          )
        }
        const envios = Object.keys(grupos).map(id => envioPorCaficultor[id]).filter(Boolean)
        if (esB2b || envios.length === 0) {
          return (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>
              <span>🚚 Envío</span><span>{esB2b ? 'A coordinar con el productor' : 'Por confirmar en paso 2'}</span>
            </div>
          )
        }
        const todoGratis = envios.every(e => e.estado === 'gratis')
        const hayCoordinar = envios.some(e => e.estado === 'coordinar')
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: todoGratis ? 'var(--tw-sage)' : 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>
              <span>🚚 Envío</span>
              <span style={{ fontWeight: 700 }}>{todoGratis ? 'Gratis' : deliveryCents > 0 ? formatCents(deliveryCents) : 'A coordinar con el productor'}</span>
            </div>
            {hayCoordinar && deliveryCents > 0 && (
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: -4, marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>
                Más el flete que coordines con los productores sin tarifa.
              </div>
            )}
          </>
        )
      })()}

      {/* Seguro de carga B2B obligatorio desde el umbral (SEG-03). Nunca en B2C. */}
      {esB2b && calcularSeguroCarga(subtotalBase, true) > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>
          <span title="Cubre daño o pérdida en ruta. El productor declara el valor en la agencia; si su agencia no ofrece valor declarado, se te devuelve.">🛡️ Seguro de carga ({ONE_CONFIG.SEGURO_CARGA_PCT}%)</span>
          <span>{formatCents(calcularSeguroCarga(subtotalBase, true))}</span>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--tw-border)', paddingTop: 10, marginTop: 4 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Total</span>
        <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{formatCents(totalCents)}</span>
      </div>

      {/* Aviso B2B pendiente bajo el total */}
      {esB2bPendiente && (
        <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: 'rgba(100,140,220,.08)', border: '1px solid rgba(100,140,220,.2)', fontSize: 10, color: '#7090c0', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.5 }}>
          📋 Tu primer pedido B2B requiere validación de empresa. Sin cobro anticipado.
        </div>
      )}

      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {['🔒 Pago verificado antes del despacho', '📦 Entrega coordinada con el productor', '↩️ Devolución si llega dañado'].map(t => (
          <div key={t} style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{t}</div>
        ))}
      </div>
    </div>
  )
}

// ─── Modal dirección ──────────────────────────────────────────────────────────
interface Direccion { id: string; label: string }

const ModalDireccion: React.FC<{
  open: boolean
  direcciones: Direccion[]
  activeAddr: string
  onSelect: (label: string) => void
  onAgregar: (d: Direccion) => void
  onEliminar: (id: string) => void
  onClose: () => void
}> = ({ open, direcciones, activeAddr, onSelect, onAgregar, onEliminar, onClose }) => {
  const [form, setForm] = useState(false)
  const [nombre, setNombre] = useState(''); const [calle, setCalle] = useState('')
  const [distrito, setDistrito] = useState(''); const [provincia, setProvincia] = useState('')
  const [referencia, setReferencia] = useState('')

  if (!open) return null

  function guardar() {
    if (!calle.trim()) return
    const label = `${nombre ? nombre + ' · ' : ''}${calle}${distrito ? ', ' + distrito : ''}${provincia ? ', ' + provincia : ''}`
    onAgregar({ id: `addr_${Date.now()}`, label })
    onSelect(label)
    setForm(false); setNombre(''); setCalle(''); setDistrito(''); setProvincia(''); setReferencia('')
    onClose()
  }

  const inputSt: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '8px 10px', border: '1px solid var(--tw-border)', borderRadius: 7, background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif' }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={onClose}>
      <div style={{ background: 'var(--tw-card)', borderRadius: 14, width: 360, maxWidth: 'calc(100vw - 40px)', overflow: 'hidden', boxShadow: '0 12px 40px rgba(0,0,0,.25)' }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 16px', borderBottom: '1px solid var(--tw-border)' }}>
          <span style={{ fontSize: 14 }}>📍</span>
          <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Selecciona una dirección</span>
          <button onClick={onClose} style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid var(--tw-border)', background: 'none', cursor: 'pointer', fontSize: 13, color: 'var(--tw-text-muted)' }}>✕</button>
        </div>
        {/* Body */}
        <div style={{ padding: '12px 16px', maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {direcciones.map(d => (
            <div key={d.id} onClick={() => { onSelect(d.label); onClose() }} style={{
              display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px',
              border: `1px solid ${d.label === activeAddr ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
              borderRadius: 9, cursor: 'pointer', transition: 'border-color .15s',
              background: d.label === activeAddr ? 'rgba(201,110,75,.04)' : 'transparent',
            }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${d.label === activeAddr ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, marginTop: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {d.label === activeAddr && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--tw-terra)' }} />}
              </div>
              <span style={{ flex: 1, fontSize: 11, color: 'var(--tw-text)', lineHeight: 1.4, fontFamily: 'Montserrat, sans-serif' }}>{d.label}</span>
              <button onClick={e => { e.stopPropagation(); onEliminar(d.id) }} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', fontSize: 10, color: 'var(--tw-text-muted)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 }}>🗑</button>
            </div>
          ))}
          {/* Agregar */}
          <div onClick={() => setForm(v => !v)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px', cursor: 'pointer', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', borderTop: '1px solid var(--tw-border)', marginTop: 4 }}>
            <span style={{ fontSize: 14, transition: 'transform .2s', transform: form ? 'rotate(45deg)' : 'none', display: 'inline-block' }}>＋</span>
            Agregar nueva dirección
          </div>
          {form && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 8, borderBottom: '1px solid var(--tw-border)', paddingBottom: 12 }}>
              {[{ l: 'Nombre del local / referencia', v: nombre, s: setNombre, p: 'Ej. Tienda principal' },
                { l: 'Calle / Número', v: calle, s: setCalle, p: 'Ej. Av. Los Álamos 123, Of. 4' }].map(f => (
                <div key={f.l}>
                  <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', display: 'block', marginBottom: 4 }}>{f.l}</label>
                  <input value={f.v} onChange={e => f.s(e.target.value)} placeholder={f.p} style={inputSt} />
                </div>
              ))}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[{ l: 'Distrito', v: distrito, s: setDistrito, p: 'Miraflores' },
                  { l: 'Provincia', v: provincia, s: setProvincia, p: 'Lima' }].map(f => (
                  <div key={f.l}>
                    <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', display: 'block', marginBottom: 4 }}>{f.l}</label>
                    <input value={f.v} onChange={e => f.s(e.target.value)} placeholder={f.p} style={inputSt} />
                  </div>
                ))}
              </div>
              <div>
                <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', display: 'block', marginBottom: 4 }}>Referencia</label>
                <input value={referencia} onChange={e => setReferencia(e.target.value)} placeholder="Ej. Frente al parque, 2do piso" style={inputSt} />
              </div>
              <button onClick={guardar} style={{ padding: 9, borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar dirección</button>
            </div>
          )}
        </div>
        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '12px 16px', borderTop: '1px solid var(--tw-border)' }}>
          <button onClick={onClose} style={{ padding: '9px 20px', borderRadius: 8, background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Seleccionar</button>
        </div>
      </div>
    </div>
  )
}

// ─── Paso 1: Carrito ──────────────────────────────────────────────────────────
const PasoCarrito: React.FC<{
  lineas: ItemCarrito[]
  esCaficultor: boolean
  propiosCaficultorId?: string
  logisticasPorCaficultor: Record<string, LogisticaCaficultorONE>
  onLineasChange: (l: ItemCarrito[]) => void
  onNext: () => void
  onVerDetalle?: (item: ItemCarrito) => void
}> = ({ lineas, esCaficultor, propiosCaficultorId, logisticasPorCaficultor, onLineasChange, onVerDetalle }) => {
  const lineasBloqueadas = propiosCaficultorId ? lineas.filter(l => l.producto.caficultorId === propiosCaficultorId) : []
  const lineasVisibles = propiosCaficultorId ? lineas.filter(l => l.producto.caficultorId !== propiosCaficultorId) : lineas
  const [checkedIds, setCheckedIds] = useState<Set<number>>(() => new Set(lineasVisibles.map((_, i) => i)))
  const regionGroups = agruparPorRegion(lineasVisibles)
  const kgPorCaficultor = kgPorCaficultorDe(lineasVisibles)

  const avatarColors = ['rgba(143,175,138,.25)', 'rgba(201,110,75,.2)', 'rgba(100,140,220,.18)']
  function hashColor(str: string) { return Math.abs(str.split('').reduce((s, c) => s + c.charCodeAt(0), 0)) % 3 }

  if (lineasVisibles.length === 0) return (
    <div style={{ textAlign: 'center', padding: '48px 0' }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>🛒</div>
      <p style={{ color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 13, marginBottom: 20 }}>Tu carrito está vacío</p>
      <button onClick={() => navigate('/')} style={{ padding: '11px 24px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Explorar catálogo →</button>
    </div>
  )

  return (
    <div>
      {/* ── Items agrupados por región/caficultor + sugeridos ── */}
      <div>
        {lineasBloqueadas.length > 0 && (
          <div style={{ fontSize: 10, color: '#c9a060', background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.25)', borderRadius: 7, padding: '6px 10px', marginBottom: 8, fontFamily: 'Montserrat, sans-serif' }}>
            ⚠️ {lineasBloqueadas.length} lote{lineasBloqueadas.length > 1 ? 's' : ''} tuyo{lineasBloqueadas.length > 1 ? 's' : ''} ocultado{lineasBloqueadas.length > 1 ? 's' : ''} — no puedes comprarte a ti mismo (INV B2B-09)
          </div>
        )}
        {esCaficultor && (
          <div style={{ background: 'rgba(143,175,138,.08)', border: '1px solid rgba(143,175,138,.3)', borderRadius: 11, padding: '12px 14px', marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6d9767', marginBottom: 3, fontFamily: 'Montserrat, sans-serif' }}>🌱 Vista previa · Perfil Caficultor</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.5 }}>Puedes explorar el flujo de compra pero no finalizar pedidos desde esta cuenta.</div>
          </div>
        )}

        {/* Grupos por REGIÓN → CAFICULTOR */}
        {Object.entries(regionGroups).map(([regionKey, region]) => {
          const caficultorCount = Object.keys(region.caficultores).length
          const itemCount = Object.values(region.caficultores).reduce((s, c) => s + c.items.length, 0)
          return (
            <div key={regionKey}>
              {/* Separador de región */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0 4px', marginTop: 6 }}>
                <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 9, fontWeight: 800, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', whiteSpace: 'nowrap', fontFamily: 'Montserrat, sans-serif' }}>
                  <span>{region.emoji}</span>
                  <span>{region.nombre}</span>
                  <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 20, background: 'rgba(143,175,138,.18)', color: '#6d9767' }}>{itemCount} ítem{itemCount > 1 ? 's' : ''} · {caficultorCount} productor{caficultorCount > 1 ? 'es' : ''}</span>
                </div>
                <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
              </div>

              {/* Tarjeta por caficultor */}
              {Object.entries(region.caficultores).map(([cafId, caf]) => {
                const colorIdx = hashColor(cafId)
                const nudge = nudgeEnvioCarrito(logisticasPorCaficultor[cafId], kgPorCaficultor[cafId] ?? 0)
                return (
                  <div key={cafId} style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
                    {/* Header caficultor */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottom: '1px solid var(--tw-border)', marginBottom: 4 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: avatarColors[colorIdx], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flexShrink: 0 }}>☕</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{caf.nombre}</div>
                        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{region.emoji} {region.nombre}</div>
                      </div>
                      <div style={{ fontSize: 10, color: nudge.gratis ? '#6d9767' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontWeight: 600, textAlign: 'right', maxWidth: 160 }}>🚚 {nudge.texto}</div>
                    </div>

                    {/* Items del caficultor */}
                    {caf.items.map((item) => {
                      const globalIdx = lineasVisibles.indexOf(item)
                      const checked = checkedIds.has(globalIdx)
                      const precio = calcularPrecioFinal(item.producto.precioBaseKgCents, item.formato)
                      const fmts: FormatoONE[] = item.producto.formatosDisponibles ?? ['250g', '500g', '1kg', '5kg']
                      return (
                        <div key={globalIdx} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
                          {/* Checkbox */}
                          <div style={{ width: 18, flexShrink: 0, display: 'flex', alignItems: 'center', paddingTop: 20 }}>
                            <div onClick={() => {
                              const next = new Set(checkedIds)
                              checked ? next.delete(globalIdx) : next.add(globalIdx)
                              setCheckedIds(next)
                            }} style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid var(--tw-terra)`, background: checked ? 'var(--tw-terra)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, fontSize: 10, color: '#fff', fontWeight: 800 }}>
                              {checked ? '✓' : ''}
                            </div>
                          </div>
                          {/* Foto */}
                          <div onClick={() => onVerDetalle?.(item)} style={{ width: 62, height: 62, flexShrink: 0, borderRadius: 8, background: avatarColors[colorIdx], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, position: 'relative', cursor: onVerDetalle ? 'pointer' : 'default' }}>
                            ☕
                            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,.62)', color: '#fff', fontSize: 7, fontWeight: 700, textAlign: 'center', padding: '2px 0', borderRadius: '0 0 8px 8px' }}>
                              {FORMATO_LABELS[item.formato]}
                            </div>
                          </div>
                          {/* Info */}
                          <div style={{ flex: 1, minWidth: 0, paddingRight: 4 }}>
                            <div onClick={() => onVerDetalle?.(item)} style={{ fontSize: 11, fontWeight: 700, color: onVerDetalle ? 'var(--tw-terra)' : 'var(--tw-text)', marginBottom: 4, lineHeight: 1.3, fontFamily: 'Montserrat, sans-serif', cursor: onVerDetalle ? 'pointer' : 'default', textDecoration: onVerDetalle ? 'underline' : 'none', textDecorationStyle: 'dotted' as const }}>{item.producto.nombre.split(' — ')[0]}</div>
                            {/* Selector de formato */}
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 5 }}>
                              {fmts.map(f => (
                                <button key={f} onClick={() => onLineasChange(lineasVisibles.map((l, i) => i === globalIdx ? { ...l, formato: f } : l))} style={{
                                  padding: '5px 10px', borderRadius: 5, border: `1px solid ${item.formato === f ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
                                  background: item.formato === f ? 'rgba(201,110,75,.12)' : 'transparent',
                                  color: item.formato === f ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                                  fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
                                }}>{FORMATO_LABELS[f]}</button>
                              ))}
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{formatCents(precio * item.qty)}</div>
                            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginTop: 1 }}>{formatCents(precio)} × {item.qty}</div>
                          </div>
                          {/* Acciones: 🗑 arriba, stepper abajo */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, paddingTop: 2, flexShrink: 0, minHeight: 62 }}>
                            <div onClick={() => onLineasChange(lineasVisibles.filter((_, i) => i !== globalIdx))} style={{ fontSize: 14, cursor: 'pointer', color: 'var(--tw-text-muted)', padding: 2 }}>🗑</div>
                            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--tw-border)', borderRadius: 7, overflow: 'hidden', background: 'var(--tw-bg)' }}>
                              <button onClick={() => item.qty > 1 ? onLineasChange(lineasVisibles.map((l, i) => i === globalIdx ? { ...l, qty: l.qty - 1 } : l)) : onLineasChange(lineasVisibles.filter((_, i) => i !== globalIdx))} style={{ width: 26, height: 26, border: 'none', background: 'transparent', color: 'var(--tw-text)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Montserrat, sans-serif' }}>−</button>
                              <span style={{ fontSize: 11, fontWeight: 700, minWidth: 22, textAlign: 'center', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{item.qty}</span>
                              <button onClick={() => onLineasChange(lineasVisibles.map((l, i) => i === globalIdx ? { ...l, qty: l.qty + 1 } : l))} style={{ width: 26, height: 26, border: 'none', background: 'transparent', color: 'var(--tw-text)', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Montserrat, sans-serif' }}>+</button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )
        })}

        {/* ── Más cafés disponibles ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 0 10px', marginTop: 8 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
          <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', whiteSpace: 'nowrap', fontFamily: 'Montserrat, sans-serif' }}>Más cafés disponibles</span>
          <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
        </div>
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4, scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' as any, marginBottom: 20 }}>
          {(['Bourbon Lavado', 'Geisha Natural', 'Caturra Honey', 'Typica Washed', 'Pache Anaerobic', 'Catimor SL28'] as const).map((nombre, idx) => {
            const regionesDemo = ['Cajamarca', 'Amazonas', 'San Martín', 'Puno', 'Junín', 'Cusco']
            const cafis = ['Segundo Rojas', 'Julia Llatas', 'Marcos Díaz', 'Rosa Quispe', 'Pedro Huanca', 'Ana Ccopa']
            const precios = [4200, 6800, 3900, 4500, 7200, 3500]
            const procesos = ['Lavado', 'Natural', 'Honey', 'Washed', 'Anaeróbico', 'Lavado']
            const scas = ['85 SCA', '87 SCA', '83 SCA', '86 SCA', '88 SCA', '82 SCA']
            const bgColors = ['linear-gradient(135deg,rgba(143,175,138,.25),rgba(201,110,75,.15))', 'linear-gradient(135deg,rgba(100,140,220,.2),rgba(143,175,138,.2))', 'linear-gradient(135deg,rgba(201,110,75,.2),rgba(232,184,75,.15))', 'linear-gradient(135deg,rgba(143,175,138,.3),rgba(100,140,220,.15))', 'linear-gradient(135deg,rgba(232,184,75,.2),rgba(201,110,75,.12))', 'linear-gradient(135deg,rgba(100,140,220,.25),rgba(201,110,75,.15))']
            const yaEnCarrito = lineasVisibles.some(l => l.producto.nombre.startsWith(nombre))
            return (
              <div key={idx} style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 10, overflow: 'hidden', flexShrink: 0, width: 160, scrollSnapAlign: 'start' }}>
                <div style={{ height: 90, background: bgColors[idx], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>☕</div>
                <div style={{ padding: '8px 10px 10px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', lineHeight: 1.3, marginBottom: 3, fontFamily: 'Montserrat, sans-serif' }}>{nombre} Finca {cafis[idx].split(' ')[0]}</div>
                  <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>{cafis[idx]} · {regionesDemo[idx]}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 3, background: 'rgba(143,175,138,.15)', color: '#6d9767', fontFamily: 'Montserrat, sans-serif' }}>{procesos[idx]}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 3, background: 'rgba(201,110,75,.12)', color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{scas[idx]}</span>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-terra)', marginBottom: 7, fontFamily: 'Montserrat, sans-serif' }}>S/ {(precios[idx] / 100).toFixed(0)}/kg</div>
                  <button
                    onClick={() => {
                      if (!yaEnCarrito) {
                        const nuevoItem: ItemCarrito = {
                          producto: { id: 9000 + idx, nombre: `${nombre} Finca ${cafis[idx].split(' ')[0]} — ${regionesDemo[idx]}`, precioBaseKgCents: precios[idx], caficultorId: `demo-cafi-${idx}`, caficultorNombre: cafis[idx], formatosDisponibles: ['250g', '500g', '1kg'], region: regionesDemo[idx] } as any,
                          formato: '250g',
                          qty: 1,
                        }
                        onLineasChange([...lineasVisibles, nuevoItem])
                      }
                    }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, width: '100%', padding: '9px 0', borderRadius: 7, border: 'none', background: yaEnCarrito ? 'var(--tw-sage)' : 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: yaEnCarrito ? 'default' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}
                  >
                    {yaEnCarrito ? `✓ (${lineasVisibles.filter(l => l.producto.nombre.startsWith(nombre)).reduce((s, l) => s + l.qty, 0)})` : '+ Agregar'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

    </div>
  )
}

// ─── Paso 2: Envío ────────────────────────────────────────────────────────────
/** Paso 2 listo: cada caficultor tiene modalidad y, si alguno va a domicilio, hay dirección elegida. */
function envioListo(cafIds: string[], modalidades: Record<string, ModalidadEnvio>, activeAddr: string): boolean {
  const todas = cafIds.every(id => modalidades[id] !== undefined)
  const faltaDireccion = cafIds.some(id => modalidades[id]?.modo === 'domicilio') && !activeAddr.trim()
  return todas && !faltaDireccion
}

const PasoEnvio: React.FC<{
  lineas: ItemCarrito[]
  logisticasPorCaficultor: Record<string, LogisticaCaficultorONE>
  modalidadPorCaficultor: Record<string, ModalidadEnvio>
  activeAddr: string
  direcciones: Direccion[]
  onModalidadChange: (cafId: string, m: ModalidadEnvio) => void
  onAddrSelect: (addr: string) => void
  onDireccionesChange: (dirs: Direccion[]) => void
  onNext: () => void
  onBack: () => void
  ocultarCTA?: boolean
}> = ({ lineas, logisticasPorCaficultor, modalidadPorCaficultor, activeAddr, direcciones, onModalidadChange, onAddrSelect, onDireccionesChange, onNext, onBack, ocultarCTA }) => {
  const [modalOpen, setModalOpen] = useState(false)
  const grupos = agruparPorCaficultor(lineas)
  const cafIds = Object.keys(grupos)
  const todoConfigurado = envioListo(cafIds, modalidadPorCaficultor, activeAddr)
  const faltaDireccion = cafIds.some(id => modalidadPorCaficultor[id]?.modo === 'domicilio') && !activeAddr.trim()

  return (
    <div>
      <ModalDireccion open={modalOpen} direcciones={direcciones} activeAddr={activeAddr}
        onSelect={onAddrSelect} onAgregar={d => onDireccionesChange([...direcciones, d])}
        onEliminar={id => onDireccionesChange(direcciones.filter(d => d.id !== id))}
        onClose={() => setModalOpen(false)} />

      {cafIds.map(cafId => {
        const items = grupos[cafId]
        const nombre = items[0].producto.caficultorNombre ?? cafId
        const log = logisticasPorCaficultor[cafId]
        const kgCaf = kgPorCaficultorDe(items)[cafId] ?? 0
        const optAgencia = textoOpcionEnvio(log, 'agencia', kgCaf)
        const optDomicilio = textoOpcionEnvio(log, 'domicilio', kgCaf)
        const agencias = log ? Object.keys(log.agenciasActivas ?? {}).filter(id => (log.agenciasActivas as Record<string, boolean>)[id]) : []
        const modalidad = modalidadPorCaficultor[cafId]
        const avatarColors = ['rgba(143,175,138,.25)', 'rgba(201,110,75,.2)', 'rgba(100,140,220,.18)']
        const colorIdx = Math.abs(cafId.split('').reduce((s, c) => s + c.charCodeAt(0), 0)) % 3

        return (
          <div key={cafId} style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
            {/* Header caficultor */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottom: '1px solid var(--tw-border)', marginBottom: 10 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: avatarColors[colorIdx], flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{nombre}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{items.length} producto{items.length > 1 ? 's' : ''}</div>
              </div>
            </div>

            {/* Opción: agencia */}
            {agencias.length > 0 && (
              <div>
                <div onClick={() => onModalidadChange(cafId, { modo: 'agencia', agenciaId: modalidad?.agenciaId || agencias[0] })} style={{
                  border: `1px solid ${modalidad?.modo === 'agencia' ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
                  borderRadius: 10, overflow: 'hidden', marginBottom: 8, cursor: 'pointer',
                  background: modalidad?.modo === 'agencia' ? 'rgba(201,110,75,.03)' : 'transparent',
                  transition: 'border-color .15s',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 13px' }}>
                    <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${modalidad?.modo === 'agencia' ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {modalidad?.modo === 'agencia' && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--tw-terra)' }} />}
                    </div>
                    <span style={{ fontSize: 15 }}>🏢</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Retiro en agencia</div>
                      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{optAgencia.sub}</div>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-sage)', fontFamily: 'Montserrat, sans-serif' }}>{optAgencia.badge}</span>
                  </div>
                  {modalidad?.modo === 'agencia' && agencias.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--tw-border)', padding: '11px 13px', background: 'rgba(201,110,75,.02)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 9 }}>
                        {agencias.map(agId => (
                          <div key={agId} onClick={e => { e.stopPropagation(); onModalidadChange(cafId, { modo: 'agencia', agenciaId: agId }) }} style={{
                            display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 8,
                            border: `1px solid ${modalidad.agenciaId === agId ? 'var(--tw-sage)' : 'var(--tw-border)'}`,
                            background: modalidad.agenciaId === agId ? 'rgba(143,175,138,.08)' : 'transparent', cursor: 'pointer',
                          }}>
                            <div style={{ width: 12, height: 12, borderRadius: '50%', border: `2px solid ${modalidad.agenciaId === agId ? 'var(--tw-sage)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {modalidad.agenciaId === agId && <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--tw-sage)' }} />}
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', flex: 1 }}>{(log?.agenciasMap as Record<string, string> | undefined)?.[agId] ?? agId}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Opción: domicilio */}
            <div>
              <div onClick={() => onModalidadChange(cafId, { modo: 'domicilio', agenciaId: '' })} style={{
                border: `1px solid ${modalidad?.modo === 'domicilio' ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
                borderRadius: 10, overflow: 'hidden', marginBottom: modalidad?.modo === 'domicilio' ? 0 : 0, cursor: 'pointer',
                background: modalidad?.modo === 'domicilio' ? 'rgba(201,110,75,.03)' : 'transparent', transition: 'border-color .15s',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 13px' }}>
                  <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${modalidad?.modo === 'domicilio' ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {modalidad?.modo === 'domicilio' && <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--tw-terra)' }} />}
                  </div>
                  <span style={{ fontSize: 15 }}>🏠</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Entrega a domicilio</div>
                    <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{optDomicilio.sub}</div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-sage)', fontFamily: 'Montserrat, sans-serif' }}>{optDomicilio.badge}</span>
                </div>
                {modalidad?.modo === 'domicilio' && (
                  <div style={{ borderTop: '1px solid var(--tw-border)', padding: '11px 13px', background: 'rgba(201,110,75,.02)' }}>
                    <div onClick={e => { e.stopPropagation(); setModalOpen(true) }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', cursor: 'pointer' }}>
                      <span style={{ fontSize: 12 }}>📍</span>
                      <span style={{ flex: 1, fontSize: 11, color: activeAddr ? 'var(--tw-text)' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.4 }}>{activeAddr || 'Seleccionar dirección de entrega'}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-terra)', textDecoration: 'underline', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'Montserrat, sans-serif' }}>Cambiar</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}

      {faltaDireccion && (
        <div style={{ fontSize: 11, color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif', marginBottom: 8 }}>
          📍 Elige la dirección de entrega para continuar.
        </div>
      )}
      {!ocultarCTA && (
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onBack} style={{ flex: 1, padding: '11px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>← Carrito</button>
          <button onClick={onNext} disabled={!todoConfigurado} style={{ flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: todoConfigurado ? 'pointer' : 'not-allowed', opacity: todoConfigurado ? 1 : 0.45, fontFamily: 'Montserrat, sans-serif', transition: 'opacity .15s' }}>
            Continuar al pago →
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Paso 3: Pago ─────────────────────────────────────────────────────────────
const PasoPago: React.FC<{
  items: ItemCarrito[]
  totalCents: number
  esVisita: boolean
  esB2b: boolean
  b2bAprobado: boolean
  esCaficultor: boolean
  tipoComprobante: 'boleta' | 'factura'
  pagoMetodo: 'transferencia' | 'culqi'
  cargando: boolean
  error: string | null
  isDemo: boolean
  usuarioNombre?: string
  usuarioTelefono?: string
  onTipoComprobanteChange: (v: 'boleta' | 'factura') => void
  onMetodoChange: (v: 'transferencia' | 'culqi') => void
  onVoucherSubido: (url: string) => void
  onConfirmar: () => void
  onBack: () => void
  onAbrirLogin?: () => void
  rucEmpresa?: string | null
  razonSocialEmpresa?: string | null
  onEmpresaCompletada?: (ruc: string, razonSocial: string) => void
  ocultarCTA?: boolean
  /** Sube cuando hay que volver a mostrar el formulario de tarjeta (tras un pago fallido). */
  culqiIntento?: number
  onVoucherSubidoChange?: (v: boolean) => void
  onEmpresaValidaChange?: (v: boolean) => void
  /** Datos del comprador para la boleta (B2C); null mientras falten nombre o documento válido. */
  onIdentidadChange?: (d: CompradorPedidoONE | null) => void
  fichaRucUrl?: string
  onFichaRucUrlChange?: (url: string) => void
}> = ({ items, totalCents, esVisita, esB2b, b2bAprobado, esCaficultor, tipoComprobante, pagoMetodo, cargando, error, isDemo, usuarioNombre, usuarioTelefono, onTipoComprobanteChange, onMetodoChange, onVoucherSubido, onConfirmar, onBack, onAbrirLogin, rucEmpresa, razonSocialEmpresa, onEmpresaCompletada, ocultarCTA, culqiIntento = 0, onVoucherSubidoChange, onEmpresaValidaChange, onIdentidadChange, fichaRucUrl: fichaRucUrlProp = '', onFichaRucUrlChange }) => {
  const [subiendoVoucher, setSubiendoVoucher] = useState(false)
  const [voucherSubido, setVoucherSubido] = useState(false)

  // Identificación visitante / B2C
  const [identNombre, setIdentNombre] = useState(() => usuarioNombre?.split(' ').slice(0, 1).join(' ') ?? '')
  const [identApellidos, setIdentApellidos] = useState(() => usuarioNombre?.split(' ').slice(1).join(' ') ?? '')
  const [identTel, setIdentTel] = useState(() => usuarioTelefono ?? '')
  const [identTipoDoc, setIdentTipoDoc] = useState<'DNI' | 'CE' | 'Pasaporte'>('DNI')
  const [identDoc, setIdentDoc] = useState('')
  const [identFechaNac, setIdentFechaNac] = useState('')
  const [identGenero, setIdentGenero] = useState('No Especifica')
  const [identMkt, setIdentMkt] = useState(false)
  const [identPerfil, setIdentPerfil] = useState(false)
  // El documento no se guarda en el perfil: el formulario empieza abierto (nombre ya llenado)
  // para que el comprador escriba su DNI; antes se colapsaba con el documento vacío y no podía pagar.
  const [identGuardado, setIdentGuardado] = useState(false)

  const [rucLocal, setRucLocal] = useState(rucEmpresa ?? '')
  const [razonLocal, setRazonLocal] = useState(razonSocialEmpresa ?? '')
  const [correoFactura, setCorreoFactura] = useState('')
  const [facturaAbierta, setFacturaAbierta] = useState(false)
  const [encargadoDni, setEncargadoDni] = useState('')
  const [encargadoNombre, setEncargadoNombre] = useState('')
  const [encargadoCargo, setEncargadoCargo] = useState('')
  const [encargadoWhatsapp, setEncargadoWhatsapp] = useState('')
  const [empresaGuardada, setEmpresaGuardada] = useState(false)
  const fichaRucUrl = fichaRucUrlProp
  const setFichaRucUrl = (url: string) => onFichaRucUrlChange?.(url)
  const [subiendoFicha, setSubiendoFicha] = useState(false)
  // REG-04: una empresa B2B tiene RUC 10 o 20; se revisa el dígito verificador antes de enviar
  const prefijosRuc = esB2b ? ['10', '20'] as const : undefined
  const errorRuc = rucLocal.trim().length === 11 ? errorFormatoRuc(rucLocal.trim(), prefijosRuc) : null
  const empresaCompleta = rucLocal.trim().length >= 11 && !errorRuc && razonLocal.trim().length >= 3
  const hayMayorista = items.some(i => (i.producto as unknown as { mayorista?: boolean }).mayorista === true)
  const tipoEfectivo = hayMayorista ? 'factura' : tipoComprobante

  // Formulario Culqi embebido: inicializar al seleccionar tarjeta, destruir al deseleccionar
  useEffect(() => {
    if (pagoMetodo === 'culqi') {
      // Pequeño delay para que React monte el div#culqi-container antes de inicializar
      const t = setTimeout(() => {
        initCulqiEmbebido({
          cart: { items: items.map(i => ({ id: i.producto.id, sku: i.producto.id, productoId: i.producto.id, name: i.producto.nombre, weight: i.formato as any, grind: 'entero' as any, unitCents: calcularPrecioFinal(i.producto.precioBaseKgCents, i.formato), qty: i.qty, maxQty: i.qty, caficultor: i.producto.caficultorNombre, finca: '', producerPct: 0, badge: '' })) },
          shipping: { departamento: '', provincia: '', distrito: '', direccion: '', referencia: '', nombre: '', email: '', telefono: '', zone: 'lima' as const, acepta: true, olvaMode: 'domicilio' as const, dni: '', ciudad: '' },
          totals: { subtotalCents: 0, shippingCents: 0, shippingLabel: '', shippingFlat: 0, isFreeShipping: false, remainingForFreeCents: 0, freeThresholdCents: 0, discountCents: 0, taxIncludedCents: 0, totalCents, totalQuantity: items.length, producerShareCents: 0 },
        })
      }, 100)
      return () => clearTimeout(t)
    } else {
      destroyCulqiEmbebido()
    }
  }, [pagoMetodo, culqiIntento]) // eslint-disable-line react-hooks/exhaustive-deps

  // Ajustar altura del contenedor al tamaño real del iframe que inyecta Culqi
  useEffect(() => {
    if (pagoMetodo !== 'culqi') return

    // Culqi envía postMessage con la altura del iframe
    const onMessage = (e: MessageEvent) => {
      if (!e.data) return
      const data = typeof e.data === 'string' ? (() => { try { return JSON.parse(e.data) } catch { return null } })() : e.data
      if (!data) return
      // Culqi puede enviar { height: N } o { type: 'resize', height: N }
      const h = data.height ?? data.frameHeight ?? data.iframeHeight
      if (typeof h === 'number' && h > 100) {
        const container = document.getElementById('culqi-container')
        if (container) container.style.minHeight = `${h + 60}px`
        // También ajustar el iframe directamente si tiene altura fija
        const iframe = container?.querySelector('iframe') as HTMLIFrameElement | null
        if (iframe) { iframe.style.height = `${h + 60}px`; iframe.style.minHeight = `${h + 60}px` }
      }
    }
    window.addEventListener('message', onMessage)

    // Polling: forzar que el iframe no tenga altura fija ni overflow hidden
    const fixIframe = () => {
      const container = document.getElementById('culqi-container')
      if (!container) return
      const iframe = container.querySelector('iframe') as HTMLIFrameElement | null
      if (!iframe) return
      iframe.style.display = 'block'
      iframe.style.minHeight = '800px'
      iframe.style.height = iframe.contentDocument?.documentElement?.scrollHeight
        ? `${iframe.contentDocument.documentElement.scrollHeight + 60}px`
        : iframe.style.height || '800px'
      iframe.scrolling = 'no'
      container.style.minHeight = iframe.style.height
    }
    const interval = setInterval(fixIframe, 400)
    const stop = setTimeout(() => clearInterval(interval), 15000)

    return () => {
      window.removeEventListener('message', onMessage)
      clearInterval(interval)
      clearTimeout(stop)
    }
  }, [pagoMetodo])

  // Limpiar al desmontar
  useEffect(() => () => { destroyCulqiEmbebido() }, [])

  // Notificar al padre cuando cambian estados de habilitación del CTA
  useEffect(() => { onVoucherSubidoChange?.(voucherSubido) }, [voucherSubido, onVoucherSubidoChange])
  useEffect(() => { onEmpresaValidaChange?.(empresaCompleta) }, [empresaCompleta, onEmpresaValidaChange])
  // El botón de enviar se habilita con la empresa completa, así que el padre recibe el RUC y la razón social
  // sin esperar a "Guardar cambios" (antes daba "Completa el RUC…" con los campos llenos).
  useEffect(() => {
    if (empresaCompleta) onEmpresaCompletada?.(rucLocal.trim(), razonLocal.trim())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaCompleta, rucLocal, razonLocal])
  // Boleta (B2C): el nombre y el documento del checkout viajan con el pedido; sin ellos no se finaliza.
  const identidadValida = identNombre.trim().length >= 2 && documentoValido(identTipoDoc, identDoc)
  useEffect(() => {
    onIdentidadChange?.(identidadValida ? {
      nombre: identNombre.trim(), apellidos: identApellidos.trim(), telefono: identTel.trim(),
      tipoDocumento: identTipoDoc, documento: identDoc.trim(),
      consentimientoOfertas: identMkt, consentimientoPerfiles: identPerfil,
    } : null)
  }, [identidadValida, identNombre, identApellidos, identTel, identTipoDoc, identDoc, identMkt, identPerfil, onIdentidadChange])

  async function handleVoucher(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    setSubiendoVoucher(true)
    try { const url = await subirComprobante(file, isDemo, 'voucher'); onVoucherSubido(url); setVoucherSubido(true) }
    catch { /* ok */ } finally { setSubiendoVoucher(false) }
  }

  if (esCaficultor) return (
    <div>
      <div style={{ background: 'rgba(143,175,138,.08)', border: '1px solid rgba(143,175,138,.3)', borderRadius: 11, padding: '20px 18px', textAlign: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#6d9767', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>👁️ Vista previa de comprador</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.6 }}>Como Caficultor no puedes completar compras desde esta cuenta.</div>
      </div>
      {!ocultarCTA && <button onClick={onBack} style={{ padding: '10px 20px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>← Volver</button>}
    </div>
  )

  if (esVisita) {
    const iStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none', marginBottom: 9 }
    const lStyle: React.CSSProperties = { fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }
    const methodRow = (id: 'transferencia' | 'culqi', ico: string, nombre: string, sub: string, tag: string) => (
      <div onClick={() => onMetodoChange(id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: `1px solid ${pagoMetodo === id ? 'var(--tw-terra)' : 'var(--tw-border)'}`, marginBottom: 7, cursor: 'pointer', background: pagoMetodo === id ? 'rgba(201,110,75,.06)' : 'transparent', transition: 'all .15s' }}>
        <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${pagoMetodo === id ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: pagoMetodo === id ? 'var(--tw-terra)' : 'transparent' }}>
          {pagoMetodo === id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
        </div>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>{ico}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{nombre}</div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{sub}</div>
        </div>
        {tag && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 3, background: 'rgba(201,110,75,.12)', color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{tag}</span>}
      </div>
    )

    // Visitante con lote mayorista → debe crear cuenta B2B
    if (hayMayorista) return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '24px 8px', textAlign: 'center' }}>
        <div style={{ fontSize: 44 }}>🌿</div>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.3 }}>
          Este pedido requiere una cuenta B2B
        </div>
        <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.6, maxWidth: 300 }}>
          Tu carrito incluye <strong>microlotes mayoristas de café verde</strong>. Este tipo de compra está disponible exclusivamente para empresas y tostadores con cuenta verificada.
        </div>
        <div style={{ background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)', borderRadius: 10, padding: '12px 16px', fontSize: 10, color: '#c9a060', fontFamily: 'Montserrat, sans-serif', lineHeight: 1.6, maxWidth: 300, width: '100%' }}>
          <strong>¿Por qué?</strong><br />Los lotes mayoristas requieren <strong>Factura Electrónica con RUC</strong> y validación de empresa antes del despacho.
        </div>
        {!ocultarCTA && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 300 }}>
            <button onClick={onAbrirLogin} style={{ padding: '13px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              Finalizar Compra →
            </button>
            <button onClick={onBack} style={{ padding: '10px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              ‹ Volver al envío
            </button>
          </div>
        )}
      </div>
    )

    return (
      <div>
        {/* Tarjeta identificación */}
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
          {identGuardado ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 16 }}>✅</span>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
                  🪪 Identificación guardada <span style={{ fontWeight: 600, color: 'var(--tw-text-muted)', fontSize: 10 }}>· {identTipoDoc} {identDoc}</span>
                </div>
              </div>
              <div onClick={() => setIdentGuardado(false)} style={{ fontSize: 10, color: 'var(--tw-terra)', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'Montserrat, sans-serif' }}>Editar datos →</div>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>🪪 Identificación</div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 12, lineHeight: 1.5, fontFamily: 'Montserrat, sans-serif' }}>Solicitamos únicamente la información esencial para la finalización de la compra.</div>
              <div style={lStyle}>Nombre</div>
              <input style={iStyle} type="text" placeholder="Nombre" value={identNombre} onChange={e => setIdentNombre(e.target.value)} />
              <div style={lStyle}>Apellidos</div>
              <input style={iStyle} type="text" placeholder="Apellidos" value={identApellidos} onChange={e => setIdentApellidos(e.target.value)} />
              <div style={lStyle}>Teléfono / Móvil</div>
              <input style={iStyle} type="tel" placeholder="Ej. 987654321" value={identTel} onChange={e => setIdentTel(e.target.value)} />
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={lStyle}>Tipo de documento</div>
                  <select style={iStyle} value={identTipoDoc} onChange={e => setIdentTipoDoc(e.target.value as 'DNI' | 'CE' | 'Pasaporte')}>
                    {['DNI', 'CE', 'Pasaporte'].map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={lStyle}>Documento</div>
                  <input style={iStyle} type="text" placeholder={identTipoDoc === 'DNI' ? '8 dígitos' : 'Nro.'} value={identDoc} onChange={e => setIdentDoc(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={lStyle}>Fecha de Nacimiento (opcional)</div>
                  <input style={iStyle} type="date" placeholder="dd/mm/yyyy" value={identFechaNac} onChange={e => setIdentFechaNac(e.target.value)} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={lStyle}>Género (opcional)</div>
                  <select style={iStyle} value={identGenero} onChange={e => setIdentGenero(e.target.value)}>
                    {['No Especifica', 'Femenino', 'Masculino', 'Otro'].map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              </div>
              {(['Autorizo el tratamiento de mis datos para recibir ofertas y novedades, conforme a la política de privacidad', 'Autorizo la elaboración de perfiles para recibir ofertas personalizadas, conforme a la política de privacidad'] as const).map((txt, i) => (
                <label key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 9.5, color: 'var(--tw-text-muted)', lineHeight: 1.5, marginBottom: 8, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                  <input type="checkbox" checked={i === 0 ? identMkt : identPerfil} onChange={e => i === 0 ? setIdentMkt(e.target.checked) : setIdentPerfil(e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>{txt}</span>
                </label>
              ))}
              <button onClick={() => { if (identNombre.trim() && identDoc.trim()) setIdentGuardado(true) }}
                disabled={!identNombre.trim() || !identDoc.trim()}
                style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: identNombre.trim() && identDoc.trim() ? 'var(--tw-sage)' : 'var(--tw-border)', color: identNombre.trim() && identDoc.trim() ? '#fff' : 'var(--tw-text-muted)', fontSize: 10, fontWeight: 700, cursor: identNombre.trim() && identDoc.trim() ? 'pointer' : 'default', fontFamily: 'Montserrat, sans-serif' }}>
                Guardar cambios
              </button>
            </>
          )}
        </div>

        {/* Comprobante */}
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>🧾 Datos para tu comprobante</div>
          {identGuardado && <div style={{ fontSize: 11, color: 'var(--tw-text)', marginBottom: 8, fontFamily: 'Montserrat, sans-serif' }}>{identNombre} {identApellidos} · {identTipoDoc} {identDoc}</div>}
          {(['boleta', 'factura'] as const).map(tipo => (
            <div key={tipo} onClick={() => onTipoComprobanteChange(tipo)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: `1px solid ${tipoEfectivo === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`, marginBottom: 7, cursor: 'pointer', background: tipoEfectivo === tipo ? 'rgba(201,110,75,.06)' : 'transparent' }}>
              <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${tipoEfectivo === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {tipoEfectivo === tipo && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--tw-terra)' }} />}
              </div>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: tipoEfectivo === tipo ? 'rgba(201,110,75,.12)' : 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>{tipo === 'boleta' ? '🧾' : '🏢'}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? 'Boleta de Venta' : 'Factura Electrónica'}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? (identGuardado ? `${identNombre} · ${identTipoDoc} ${identDoc}` : 'DNI personal') : 'RUC empresarial · PDF + XML al correo'}</div>
              </div>
            </div>
          ))}
          {tipoEfectivo === 'factura' && (
            <div style={{ background: 'rgba(201,110,75,.04)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, marginTop: 8, overflow: 'hidden' }}>
              <button
                onClick={() => setFacturaAbierta(v => !v)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
              >
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-terra)' }}>🏢 Datos para Factura Electrónica</span>
                <span style={{ fontSize: 10, color: 'var(--tw-terra)', display: 'inline-block', transform: facturaAbierta ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform .2s' }}>▾</span>
              </button>
              {facturaAbierta && (
                <div style={{ padding: '0 14px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={lStyle}>RUC (11 dígitos)</div>
                  <input style={iStyle} type="text" placeholder="20xxxxxxxxx" value={rucLocal} onChange={e => setRucLocal(e.target.value)} />
                  {errorRuc && <div role="alert" style={{ fontSize: 9, color: '#c85046', fontFamily: 'Montserrat, sans-serif' }}>{errorRuc}</div>}
                  <div style={lStyle}>Razón Social</div>
                  <input style={iStyle} type="text" placeholder="Se completa con el RUC" value={razonLocal} onChange={e => setRazonLocal(e.target.value)} />
                  <div style={lStyle}>Correo para factura (PDF / XML)</div>
                  <input style={iStyle} type="email" placeholder="correo@empresa.com" value={correoFactura} onChange={e => setCorreoFactura(e.target.value)} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Método de pago */}
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12, overflow: 'visible' }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>💳 Método de pago</div>
          {methodRow('transferencia', '🏦', 'Transferencia bancaria', 'BCP / Interbank · hasta 24h para confirmar', '')}
          {CULQI_CONFIGURADO && methodRow('culqi', '💳', 'Tarjeta / Yape / Billeteras', 'Visa · Mastercard · AmEx · Yape · procesado por Culqi', 'Instantáneo')}
          {pagoMetodo === 'culqi' && <div id="culqi-container" style={{ marginTop: 8, marginLeft: -16, marginRight: -16, minHeight: 800, height: 'auto', width: 'calc(100% + 32px)', overflow: 'visible' }} />}
          {pagoMetodo === 'transferencia' && (
            <div style={{ background: 'rgba(100,140,220,.06)', border: '1px solid rgba(100,140,220,.2)', borderRadius: 10, padding: '11px 13px', marginTop: 5 }}>
              {[{ ico: '🏦', lbl: 'Banco', val: 'BCP' }, { ico: '#', lbl: 'Cuenta', val: '191-92345678-0-12' }, { ico: '🌐', lbl: 'CCI', val: '00219100923456780126' }, { ico: '👤', lbl: 'Titular', val: 'AL PASO LIVE S.A.C.' }, { ico: '💰', lbl: 'Monto exacto', val: formatCents(totalCents) }].map(r => (
                <div key={r.lbl} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7 }}>
                  <span style={{ fontSize: 14, flexShrink: 0, width: 20, textAlign: 'center' }}>{r.ico}</span>
                  <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', width: 80, flexShrink: 0, fontFamily: 'Montserrat, sans-serif' }}>{r.lbl}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: r.lbl === 'Monto exacto' ? 'var(--tw-terra)' : 'var(--tw-text)', flex: 1, fontFamily: 'Montserrat, sans-serif' }}>{r.val}</span>
                </div>
              ))}
            </div>
          )}
          {/* Upload voucher */}
          {pagoMetodo !== 'culqi' && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
                📎 Comprobante <span style={{ fontWeight: 400 }}>{pagoMetodo === 'transferencia' ? '(requerido)' : '(opcional)'}</span>
              </div>
              <label style={{ display: 'block', border: '1.5px dashed var(--tw-border)', borderRadius: 10, padding: 14, textAlign: 'center', cursor: 'pointer', background: voucherSubido ? 'rgba(143,175,138,.08)' : 'var(--tw-bg)' }}>
                <input type="file" accept="image/*,.pdf" onChange={handleVoucher} style={{ display: 'none' }} />
                <div style={{ fontSize: 22, marginBottom: 4 }}>📄</div>
                <span style={{ fontSize: 11, color: voucherSubido ? 'var(--tw-sage)' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                  {subiendoVoucher ? 'Subiendo...' : voucherSubido ? '✓ Voucher adjuntado' : 'Arrastra o selecciona el voucher de pago'}
                </span>
                {!voucherSubido && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2, fontFamily: 'Montserrat, sans-serif' }}>JPG, PNG, PDF hasta 5MB</div>}
              </label>
            </div>
          )}
        </div>

        {!ocultarCTA && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={onBack} style={{ flex: 1, padding: '11px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>‹ Volver al envío</button>
            <button onClick={onAbrirLogin} style={{ flex: 2, padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Finalizar Compra →</button>
          </div>
        )}
      </div>
    )
  }

  if (esB2b && !b2bAprobado) return (
    <div>
      {/* Banner principal */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px', borderRadius: 9, background: 'rgba(100,140,220,.07)', border: '1px solid rgba(100,140,220,.2)', marginBottom: 14 }}>
        <span style={{ fontSize: 16, flexShrink: 0 }}>🤝</span>
        <div style={{ fontSize: 10, color: '#7090c0', lineHeight: 1.5, fontFamily: 'Montserrat, sans-serif' }}>
          <strong>Primera compra B2B · Validación de empresa</strong><br />
          Puedes armar tu pedido a precio mayorista. Enviamos la orden y los datos de tu empresa a nuestro equipo en un solo paso. <strong>Sin cobro anticipado.</strong>
        </div>
      </div>

      {/* Datos de empresa */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 12 }}>🏢 Datos de la empresa</div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>RUC (11 dígitos · se valida automáticamente en SUNAT)</div>
        <input
          value={rucLocal}
          onChange={e => { setRucLocal(e.target.value.replace(/\D/g, '')); setEmpresaGuardada(false) }}
          placeholder="20xxxxxxxxx"
          maxLength={11}
          style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: `1px solid ${errorRuc ? 'rgba(200,80,70,.6)' : rucLocal.length === 11 ? 'rgba(143,175,138,.5)' : 'var(--tw-border)'}`, borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
        />
        {errorRuc && <div role="alert" style={{ fontSize: 9, color: '#c85046', marginTop: -6, marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorRuc}</div>}
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Razón Social</div>
        <input
          value={razonLocal}
          onChange={e => { setRazonLocal(e.target.value); setEmpresaGuardada(false) }}
          placeholder="Ej. Café Del Norte S.A.C."
          style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
        />
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Ficha RUC (PDF o foto)</div>
        <label style={{ display: 'block', border: `1.5px dashed ${fichaRucUrl ? 'var(--tw-sage)' : 'var(--tw-border)'}`, borderRadius: 10, padding: 14, textAlign: 'center', cursor: subiendoFicha ? 'wait' : 'pointer', background: fichaRucUrl ? 'rgba(143,175,138,.07)' : 'var(--tw-bg)' }}>
          <input type="file" accept="image/*,.pdf" style={{ display: 'none' }} onChange={async e => {
            const file = e.target.files?.[0]
            if (!file) return
            setSubiendoFicha(true)
            try {
              const url = await subirComprobante(file, isDemo, 'fichaRuc')
              setFichaRucUrl(url)
            } catch { /* subida fallida — usuario puede reintentar */ }
            finally { setSubiendoFicha(false) }
          }} />
          <div style={{ fontSize: 22, marginBottom: 4 }}>{subiendoFicha ? '⏳' : fichaRucUrl ? '✅' : '📎'}</div>
          <div style={{ fontSize: 11, color: fichaRucUrl ? '#6d9767' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            {subiendoFicha ? 'Subiendo...' : fichaRucUrl ? 'Ficha RUC adjuntada · toca para cambiar' : 'Subir Ficha RUC (JPG, PNG, PDF)'}
          </div>
        </label>
      </div>

      {/* Datos del encargado */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 12 }}>🪪 Datos del encargado de compra</div>
        <div style={{ display: 'flex', gap: 7, marginBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>DNI (8 dígitos)</div>
            <input
              value={encargadoDni}
              onChange={e => setEncargadoDni(e.target.value.replace(/\D/g, ''))}
              placeholder="8 dígitos"
              maxLength={8}
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}
            />
          </div>
          <div style={{ flex: 2 }}>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Nombres y Apellidos</div>
            <input
              value={encargadoNombre}
              onChange={e => setEncargadoNombre(e.target.value)}
              placeholder="Autocompletado con RENIEC"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif' }}
            />
          </div>
        </div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Cargo en la empresa (opcional)</div>
        <select
          value={encargadoCargo}
          onChange={e => setEncargadoCargo(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
        >
          <option value="">Selecciona (opcional)</option>
          <option value="Dueño">Dueño</option>
          <option value="Compras">Compras</option>
          <option value="Encargado">Encargado</option>
        </select>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>WhatsApp de contacto</div>
        <input
          value={encargadoWhatsapp}
          onChange={e => { setEncargadoWhatsapp(e.target.value); setEmpresaGuardada(false) }}
          placeholder="987654321"
          type="tel"
          style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
        />
        {empresaGuardada ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, background: 'rgba(143,175,138,.1)', border: '1px solid rgba(143,175,138,.3)', fontSize: 10, color: '#6d9767', fontFamily: 'Montserrat, sans-serif' }}>
            ✅ Datos de empresa guardados · continúa cuando quieras
          </div>
        ) : (
          <button
            onClick={() => {
              onEmpresaCompletada?.(rucLocal.trim(), razonLocal.trim())
              setEmpresaGuardada(true)
            }}
            disabled={!empresaCompleta}
            style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: empresaCompleta ? '#8faf8a' : 'var(--tw-border)', color: empresaCompleta ? '#fff' : 'var(--tw-text-muted)', fontSize: 10, fontWeight: 700, cursor: empresaCompleta ? 'pointer' : 'not-allowed', fontFamily: 'Montserrat, sans-serif' }}
          >
            Guardar cambios
          </button>
        )}
      </div>

      {/* Método de pago — preferencia para cuando se apruebe la empresa */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 4 }}>💳 Método de pago preferido</div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>Te enviaremos las instrucciones con este método una vez validada tu empresa.</div>
        {([
          { id: 'transferencia' as const, ico: '🏦', nombre: 'Transferencia bancaria', sub: 'BCP / Interbank' },
          { id: 'culqi' as const, ico: '💳', nombre: 'Tarjeta / Yape / Billeteras', sub: 'Visa · Mastercard · AmEx · Yape' },
        ]).filter(m => m.id !== 'culqi' || CULQI_CONFIGURADO).map(m => (
          <div key={m.id} onClick={() => onMetodoChange(m.id)} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10,
            border: `1px solid ${pagoMetodo === m.id ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
            marginBottom: 7, cursor: 'pointer',
            background: pagoMetodo === m.id ? 'rgba(201,110,75,.06)' : 'transparent', transition: 'all .15s',
          }}>
            <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${pagoMetodo === m.id ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: pagoMetodo === m.id ? 'var(--tw-terra)' : 'transparent' }}>
              {pagoMetodo === m.id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
            </div>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(201,110,75,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>{m.ico}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{m.nombre}</div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{m.sub}</div>
            </div>
          </div>
        ))}
        {/* Sin culqi-container ni datos de transferencia — no se cobra nada ahora */}
      </div>

      {/* Aviso sin cobro */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px', borderRadius: 9, background: 'rgba(234,179,8,.07)', border: '1px solid rgba(234,179,8,.25)', marginBottom: 12 }}>
        <span style={{ fontSize: 14, flexShrink: 0 }}>⏳</span>
        <div style={{ fontSize: 10, color: '#ca8a04', lineHeight: 1.5, fontFamily: 'Montserrat, sans-serif' }}>No pagarás nada ahora. Al validar tu empresa te enviaremos el enlace directo a tu pedido con este método listo para pagar.</div>
      </div>

      {/* Tipo de comprobante */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>🧾 Tipo de comprobante</div>
        <div style={{ display: 'flex', gap: 7 }}>
          {(['boleta', 'factura'] as const).map(tipo => (
            <div key={tipo} onClick={() => onTipoComprobanteChange(tipo)} style={{
              flex: 1, padding: '11px 10px', borderRadius: 9,
              border: `1.5px solid ${tipoComprobante === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
              background: tipoComprobante === tipo ? 'rgba(201,110,75,.07)' : 'transparent',
              cursor: 'pointer', transition: 'all .15s',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                <div style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${tipoComprobante === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: tipoComprobante === tipo ? 'var(--tw-terra)' : 'transparent', flexShrink: 0 }} />
                <div style={{ fontSize: 11, fontWeight: 700, color: tipoComprobante === tipo ? 'var(--tw-terra)' : 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? 'Boleta electrónica' : 'Factura con RUC'}</div>
              </div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', paddingLeft: 20, fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? 'A tu nombre y WhatsApp' : 'Empresa verificada'}</div>
            </div>
          ))}
        </div>
        {/* Si eligió factura y hay datos de empresa → mostrarlos precargados */}
        {tipoComprobante === 'factura' && (
          rucLocal.length >= 11 && razonLocal.length >= 3 ? (
            <div style={{ display: 'flex', gap: 8, padding: '9px 11px', borderRadius: 8, background: 'rgba(100,140,220,.06)', border: '1px solid rgba(100,140,220,.18)', fontSize: 10, color: 'var(--tw-text)', alignItems: 'center', marginTop: 10 }}>
              <span style={{ fontSize: 14 }}>🏢</span>
              <div>
                <div style={{ fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}>{razonLocal}</div>
                <div style={{ color: 'var(--tw-text-muted)', marginTop: 1, fontFamily: 'Montserrat, sans-serif' }}>RUC {rucLocal}</div>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 9, color: '#ca8a04', background: 'rgba(234,179,8,.06)', border: '1px solid rgba(234,179,8,.2)', borderRadius: 7, padding: '7px 10px', marginTop: 10, fontFamily: 'Montserrat, sans-serif' }}>
              ⚠ Completa los datos de empresa arriba para emitir la factura a tu RUC
            </div>
          )
        )}
      </div>

      {error && <div style={{ marginBottom: 10, fontSize: 11, color: '#e55', fontFamily: 'Montserrat, sans-serif' }}>{error}</div>}
    </div>
  )

  return (
    <div>
      {hayMayorista && (
        <div style={{ fontSize: 10, color: '#c9a060', background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.25)', borderRadius: 7, padding: '6px 10px', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>
          ⚠️ Lote mayorista en carrito — se requiere Factura Electrónica (RUC)
        </div>
      )}

      {/* Identificación B2C — datos para comprobante, editables */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        {identGuardado ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>✅</span>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
                🪪 Identificación guardada{' '}
                <span style={{ fontWeight: 600, color: 'var(--tw-text-muted)', fontSize: 10 }}>· {identTipoDoc} {identDoc || '—'}</span>
              </div>
            </div>
            <div onClick={() => setIdentGuardado(false)} style={{ fontSize: 10, color: 'var(--tw-terra)', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>Editar datos →</div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>🪪 Identificación</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 12, lineHeight: 1.5, fontFamily: 'Montserrat, sans-serif' }}>Solicitamos únicamente la información esencial para la finalización de la compra.</div>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Nombre</div>
            <input style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none', marginBottom: 9 }} type="text" placeholder="Nombre" value={identNombre} onChange={e => setIdentNombre(e.target.value)} />
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Apellidos</div>
            <input style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none', marginBottom: 9 }} type="text" placeholder="Apellidos" value={identApellidos} onChange={e => setIdentApellidos(e.target.value)} />
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Teléfono / Móvil</div>
            <input style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none', marginBottom: 9 }} type="tel" placeholder="987654321" value={identTel} onChange={e => setIdentTel(e.target.value)} />
            <div style={{ display: 'flex', gap: 8, marginBottom: 9 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Tipo de documento</div>
                <select style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none' }} value={identTipoDoc} onChange={e => setIdentTipoDoc(e.target.value as any)}>
                  <option>DNI</option><option>CE</option><option>Pasaporte</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Documento</div>
                <input style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none' }} type="text" placeholder={identTipoDoc === 'DNI' ? '8 dígitos' : 'Nro.'} value={identDoc} onChange={e => setIdentDoc(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Fecha de Nacimiento (opcional)</div>
                <input style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none' }} type="date" value={identFechaNac} onChange={e => setIdentFechaNac(e.target.value)} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>Género (opcional)</div>
                <select style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', outline: 'none' }} value={identGenero} onChange={e => setIdentGenero(e.target.value)}>
                  <option>No Especifica</option><option>Femenino</option><option>Masculino</option><option>Otro</option>
                </select>
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 9.5, color: 'var(--tw-text-muted)', lineHeight: 1.5, marginBottom: 8, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              <input type="checkbox" checked={identMkt} onChange={e => setIdentMkt(e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>Autorizo el tratamiento de mis datos para recibir ofertas y novedades, conforme a la política de privacidad</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 9.5, color: 'var(--tw-text-muted)', lineHeight: 1.5, marginBottom: 12, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              <input type="checkbox" checked={identPerfil} onChange={e => setIdentPerfil(e.target.checked)} style={{ marginTop: 2, flexShrink: 0 }} />
              <span>Autorizo la elaboración de perfiles para recibir ofertas personalizadas, conforme a la política de privacidad</span>
            </label>
            <button
              onClick={() => { if (identNombre.trim() && identDoc.trim()) setIdentGuardado(true) }}
              disabled={!identNombre.trim() || !identDoc.trim()}
              style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: identNombre.trim() && identDoc.trim() ? 'var(--tw-sage)' : 'var(--tw-border)', color: identNombre.trim() && identDoc.trim() ? '#fff' : 'var(--tw-text-muted)', fontSize: 10, fontWeight: 700, cursor: identNombre.trim() && identDoc.trim() ? 'pointer' : 'default', fontFamily: 'Montserrat, sans-serif' }}>
              Guardar cambios
            </button>
          </>
        )}
      </div>

      {/* Comprobante */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>🧾 Comprobante</div>
        {(['boleta', 'factura'] as const).map(tipo => (
          <div key={tipo} onClick={() => { if (!hayMayorista || tipo === 'factura') onTipoComprobanteChange(tipo) }} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10,
            border: `1px solid ${tipoEfectivo === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
            marginBottom: 7, cursor: (hayMayorista && tipo === 'boleta') ? 'not-allowed' : 'pointer',
            background: tipoEfectivo === tipo ? 'rgba(201,110,75,.06)' : 'transparent',
            opacity: (hayMayorista && tipo === 'boleta') ? 0.4 : 1, transition: 'all .15s',
          }}>
            <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${tipoEfectivo === tipo ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {tipoEfectivo === tipo && <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--tw-terra)' }} />}
            </div>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: tipoEfectivo === tipo ? 'rgba(201,110,75,.12)' : 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>
              {tipo === 'boleta' ? '🧾' : '🏢'}
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? 'Boleta de Venta' : 'Factura Electrónica'}</div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{tipo === 'boleta' ? 'DNI personal' : 'RUC empresarial · PDF + XML al correo'}</div>
            </div>
          </div>
        ))}

        {/* Campos RUC/Razón Social cuando se selecciona Factura */}
        {tipoEfectivo === 'factura' && (
          <div style={{ background: 'rgba(201,110,75,.04)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, marginTop: 4, overflow: 'hidden' }}>
            <button
              onClick={() => setFacturaAbierta(v => !v)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-terra)' }}>🏢 Datos para Factura Electrónica</span>
              <span style={{ fontSize: 10, color: 'var(--tw-terra)', transition: 'transform .2s', display: 'inline-block', transform: facturaAbierta ? 'rotate(180deg)' : 'rotate(0deg)' }}>▾</span>
            </button>
            {facturaAbierta && (
              <div style={{ padding: '0 14px 12px' }}>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>RUC (11 dígitos)</div>
                <input
                  type="text" inputMode="numeric" maxLength={11}
                  placeholder="20xxxxxxxxx"
                  value={rucLocal}
                  onChange={e => { setRucLocal(e.target.value.replace(/\D/g, '')); setEmpresaGuardada(false) }}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: `1px solid ${errorRuc ? 'rgba(200,80,70,.6)' : rucLocal.length === 11 ? 'rgba(143,175,138,.5)' : 'var(--tw-border)'}`, borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
                />
                {errorRuc && <div role="alert" style={{ fontSize: 9, color: '#c85046', marginTop: -6, marginBottom: 10, fontFamily: 'Montserrat, sans-serif' }}>{errorRuc}</div>}
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>Razón Social</div>
                <input
                  type="text"
                  placeholder="Se completa con el RUC"
                  value={razonLocal}
                  onChange={e => { setRazonLocal(e.target.value); setEmpresaGuardada(false) }}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontWeight: 500, fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}
                />
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>Correo para envío de XML/PDF</div>
                <input
                  type="email"
                  placeholder="facturacion@empresa.com"
                  value={correoFactura}
                  onChange={e => setCorreoFactura(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', border: '1px solid var(--tw-border)', borderRadius: 8, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 12, fontFamily: 'Montserrat, sans-serif' }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Método pago */}
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12, overflow: 'visible' }}>
        {([
          { id: 'transferencia' as const, ico: '🏦', nombre: 'Transferencia bancaria', sub: 'BCP / Interbank · hasta 24h para confirmar', tag: '' },
          { id: 'culqi' as const, ico: '💳', nombre: 'Tarjeta / Yape / Billeteras', sub: 'Visa · Mastercard · AmEx · Yape · procesado por Culqi', tag: 'Instantáneo' },
        ]).filter(m => m.id !== 'culqi' || CULQI_CONFIGURADO).map(m => (
          <div key={m.id} onClick={() => onMetodoChange(m.id)} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10,
            border: `1px solid ${pagoMetodo === m.id ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
            marginBottom: 7, cursor: 'pointer',
            background: pagoMetodo === m.id ? 'rgba(201,110,75,.06)' : 'transparent', transition: 'all .15s',
          }}>
            <div style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${pagoMetodo === m.id ? 'var(--tw-terra)' : 'var(--tw-border)'}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: '.15s', background: pagoMetodo === m.id ? 'var(--tw-terra)' : 'transparent' }}>
              {pagoMetodo === m.id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
            </div>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>{m.ico}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{m.nombre}</div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{m.sub}</div>
            </div>
            {m.tag && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 3, background: 'rgba(201,110,75,.12)', color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{m.tag}</span>}
          </div>
        ))}

        {pagoMetodo === 'culqi' && <div id="culqi-container" style={{ marginTop: 8, marginLeft: -16, marginRight: -16, minHeight: 800, width: 'calc(100% + 32px)', overflow: 'visible' }} />}

        {/* Instrucciones Transferencia */}
        {pagoMetodo === 'transferencia' && (
          <div style={{ background: 'rgba(100,140,220,.06)', border: '1px solid rgba(100,140,220,.2)', borderRadius: 10, padding: '11px 13px', marginTop: 5 }}>
            {[{ ico: '🏦', lbl: 'Banco', val: 'BCP' }, { ico: '#', lbl: 'Cuenta', val: '191-92345678-0-12' }, { ico: '🌐', lbl: 'CCI', val: '00219100923456780126' }, { ico: '👤', lbl: 'Titular', val: 'AL PASO LIVE S.A.C.' }, { ico: '💰', lbl: 'Monto exacto', val: formatCents(totalCents) }].map(r => (
              <div key={r.lbl} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7 }}>
                <span style={{ fontSize: 14, flexShrink: 0, width: 20, textAlign: 'center' }}>{r.ico}</span>
                <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', width: 80, flexShrink: 0, fontFamily: 'Montserrat, sans-serif' }}>{r.lbl}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: r.lbl === 'Monto exacto' ? 'var(--tw-terra)' : 'var(--tw-text)', flex: 1, fontFamily: 'Montserrat, sans-serif' }}>{r.val}</span>
              </div>
            ))}
          </div>
        )}

        {/* Upload voucher — solo Transferencia */}
        {pagoMetodo !== 'culqi' && (
        <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 5, fontFamily: 'Montserrat, sans-serif' }}>
              📎 Comprobante <span style={{ fontWeight: 400 }}>{pagoMetodo === 'transferencia' ? '(requerido)' : '(opcional)'}</span>
            </div>
            <label style={{ display: 'block', border: '1.5px dashed var(--tw-border)', borderRadius: 10, padding: 14, textAlign: 'center', cursor: 'pointer', background: voucherSubido ? 'rgba(143,175,138,.08)' : 'var(--tw-bg)' }}>
              <input type="file" accept="image/*,.pdf" onChange={handleVoucher} style={{ display: 'none' }} />
              <div style={{ fontSize: 22, marginBottom: 4 }}>📄</div>
              <span style={{ fontSize: 11, color: voucherSubido ? 'var(--tw-sage)' : 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {subiendoVoucher ? 'Subiendo...' : voucherSubido ? '✓ Voucher adjuntado' : 'Arrastra o selecciona el voucher de pago'}
              </span>
              {!voucherSubido && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2, fontFamily: 'Montserrat, sans-serif' }}>JPG, PNG, PDF hasta 5MB</div>}
            </label>
          </div>
        )}
      </div>

      {/* Garantías */}
      <div style={{ marginBottom: 12 }}>
        {['✓ Verificamos el pago antes de despachar', '✓ Sin riesgo: si no llega, devolvemos tu dinero'].map(t => (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#6d9767', marginBottom: 3, fontFamily: 'Montserrat, sans-serif' }}>{t}</div>
        ))}
      </div>

      {error && <div style={{ marginBottom: 10, fontSize: 11, color: '#e55', fontFamily: 'Montserrat, sans-serif' }}>{error}</div>}

      {!ocultarCTA && (
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onBack} style={{ flex: 1, padding: '11px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>← Envío</button>
          {pagoMetodo !== 'culqi' && (
            <button onClick={onConfirmar} disabled={cargando || (pagoMetodo === 'transferencia' && !voucherSubido) || (!esB2b && !identidadValida)} style={{
              flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)',
              color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
              opacity: cargando || (pagoMetodo === 'transferencia' && !voucherSubido) || (!esB2b && !identidadValida) ? 0.5 : 1, transition: 'opacity .15s',
            }}>
              {cargando ? 'Procesando...' : 'Finalizar Compra →'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Paso 4: Listo ────────────────────────────────────────────────────────────
const PasoListo: React.FC<{ pedidoId: string; totalCents: number; esB2b: boolean; b2bAprobado: boolean }> = ({ pedidoId, totalCents, esB2b, b2bAprobado }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '24px 0' }}>
    <div style={{ fontSize: 56, marginBottom: 12, animation: 'popIn .4s cubic-bezier(.34,1.56,.64,1) forwards' }}>✅</div>
    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4, fontFamily: 'Montserrat, sans-serif' }}>
      {esB2b && !b2bAprobado ? '¡Pedido enviado a validación!' : '¡Pedido confirmado!'}
    </div>
    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--tw-terra)', marginBottom: 6, fontFamily: 'Montserrat, sans-serif' }}>#{pedidoId.toUpperCase()}</div>
    <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 18, fontFamily: 'Montserrat, sans-serif' }}>
      {esB2b && !b2bAprobado ? 'Nuestro equipo validará tu empresa en ≤24h hábiles.' : `Total pagado: ${formatCents(totalCents)}`}
    </div>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
      <button onClick={() => navigate('/')} style={{ padding: '10px 20px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Seguir comprando →</button>
      {esB2b && <button onClick={() => navigate('/negocio/mis-compras')} style={{ padding: '10px 20px', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Ver mis compras</button>}
    </div>
    <style>{`
      @keyframes popIn{from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}
      #culqi-container { display: flex; justify-content: center; }
      #culqi-container iframe { display: block !important; }
    `}</style>
  </div>
)

// ─── Componente principal ─────────────────────────────────────────────────────
const CheckoutONEv2: React.FC<Props> = ({
  items, usuarioId, usuarioNombre, usuarioEmail, usuarioTelefono,
  nombreLocalInicial = '', distritoLocalInicial = '',
  isDemo = false, rolUsuario = null,
  estadoAprobacionB2B = null, rucEmpresa = null, razonSocialEmpresa = null,
  pasoInicial, esVisita = false,
  onPedidoConfirmado, onPasoChange, onAbrirLogin, onVerDetalle, onItemsChange,
}) => {
  const esB2b       = rolUsuario === 'buyer_b2b'
  const b2bAprobado = esB2b && estadoAprobacionB2B === 'APPROVED'
  const esCaficultor = rolUsuario === 'seller'

  const [estado, setEstadoRaw] = useState<CheckoutState>(() => {
    const s = leerCheckoutState()
    if (!s.nombreLocal && nombreLocalInicial) s.nombreLocal = nombreLocalInicial
    if (!s.distritoLocal && distritoLocalInicial) s.distritoLocal = distritoLocalInicial
    // pasoInicial=1 (carrito) siempre vuelve al paso 1 aunque el estado persista un paso mayor
    // pasoInicial=2+ (checkout) avanza al mínimo indicado si el estado está por debajo
    if (pasoInicial !== undefined && pasoInicial !== null) {
      if (pasoInicial === PASO_CARRITO) s.paso = PASO_CARRITO
      else if (s.paso < pasoInicial) s.paso = pasoInicial
    }
    return s
  })

  const setEstado = useCallback((updater: (prev: CheckoutState) => CheckoutState) => {
    setEstadoRaw(prev => { const next = updater(prev); guardarCheckoutState(next); return next })
  }, [])

  const setPaso = (p: number) => { setEstado(s => ({ ...s, paso: p })); onPasoChange?.(p) }
  const irAlCarrito = () => { navigate('/carrito') }

  const [lineas, setLineas] = useState<ItemCarrito[]>(() => consolidarLineas(items))
  const onItemsChangeRef = useRef(onItemsChange)
  useEffect(() => { onItemsChangeRef.current = onItemsChange }, [onItemsChange])
  useEffect(() => {
    try {
      if (lineas.length > 0) localStorage.setItem('one_carrito_items', JSON.stringify(lineas))
      else localStorage.removeItem('one_carrito_items')
    } catch { /* ok */ }
    onItemsChangeRef.current?.(lineas)
  }, [lineas])
  const [logisticasPorCaficultor, setLogisticasPorCaficultor] = useState<Record<string, LogisticaCaficultorONE>>({})
  const [direcciones, setDirecciones] = useState<Direccion[]>([])
  const [voucherUrl, setVoucherUrl] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pedidoId, setPedidoId] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 700)


  const [empresaRuc, setEmpresaRuc] = useState(rucEmpresa ?? '')
  const [empresaRazon, setEmpresaRazon] = useState(razonSocialEmpresa ?? '')
  // Estado subido desde PasoPago para habilitar/deshabilitar CTA en sticky column
  const [voucherSubidoPaso3, setVoucherSubidoPaso3] = useState(false)
  const [empresaValidaPaso3, setEmpresaValidaPaso3] = useState(!!(rucEmpresa && rucEmpresa.length >= 11))
  const [identidad, setIdentidad] = useState<CompradorPedidoONE | null>(null)
  const faltaIdentidad = !esB2b && !identidad
  const [fichaRucUrl, setFichaRucUrl] = useState('')

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 700)
    window.addEventListener('resize', h); return () => window.removeEventListener('resize', h)
  }, [])

  useEffect(() => {
    const cafIds = [...new Set(items.map(i => i.producto.caficultorId).filter(Boolean))] as string[]
    if (!cafIds.length) return
    Promise.all(cafIds.map(id =>
      (isDemo ? demoFetchLogisticaCaficultor(id) : fetchLogisticaCaficultor(id).catch(() => null))
        .then(log => log ? { id, log } : null)
    )).then(results => {
      const map: Record<string, LogisticaCaficultorONE> = {}
      for (const r of results) { if (r) { map[r.id] = r.log } }
      setLogisticasPorCaficultor(map)
    }).catch(() => { /* fallback sin logística del vendedor */ })
  }, [items, isDemo])

  const productosCents = lineas.reduce((s, l) => s + calcularPrecioFinal(l.producto.precioBaseKgCents, l.formato) * l.qty, 0)
  // Seguro de carga solo B2B desde el umbral (SEG-03); createPedido lo vuelve a calcular con la misma función.
  const seguroCargaCents = calcularSeguroCarga(productosCents, esB2b)
  // Envío por caficultor según su configuración (SHP-03). B2B: flete se cotiza aparte (no se cobra aquí).
  const kgPorCaf = kgPorCaficultorDe(lineas)
  const envioPorCaficultor: Record<string, EnvioCalculado> = {}
  for (const [cafId, m] of Object.entries(estado.modalidadPorCaficultor)) {
    if (!m?.modo || kgPorCaf[cafId] === undefined) continue
    envioPorCaficultor[cafId] = calcularEnvio(logisticasPorCaficultor[cafId], m.modo, kgPorCaf[cafId])
  }
  const deliveryCents = esB2b ? 0 : Object.values(envioPorCaficultor).reduce((s, e) => s + e.costoCents, 0)
  const totalCents = productosCents + deliveryCents + seguroCargaCents

  // Datos del pedido tal como se guardan en one_pedidos (transferencia y tarjeta usan los mismos).
  function armarInputPedido() {
    const primeraModalidad = Object.values(estado.modalidadPorCaficultor)[0]
    const agencia = primeraModalidad?.modo === 'agencia' ? (primeraModalidad.agenciaId as import('../types').AgenciaONE) : undefined
    return {
      negocioId: usuarioId,
      negocioNombre: identidad ? `${identidad.nombre} ${identidad.apellidos}`.trim() : usuarioNombre,
      negocioEmail: usuarioEmail,
      negocioTelefono: identidad?.telefono || usuarioTelefono, nombreLocal: estado.nombreLocal, distritoLocal: estado.distritoLocal,
      items: lineas.map(l => ({ productoId: l.producto.id, productoNombre: l.producto.nombre, caficultorId: l.producto.caficultorId, caficultorNombre: l.producto.caficultorNombre, presentacion: l.formato, qty: l.qty, unitCents: calcularPrecioFinal(l.producto.precioBaseKgCents, l.formato) })),
      metodoPago: estado.pagoMetodo, direccionEntrega: estado.activeAddr, agencia,
      // Pedido de un solo caficultor: guardarlo arriba para notificarlo y crear su cobro al verificar
      ...(new Set(lineas.map(l => l.producto.caficultorId).filter(Boolean)).size === 1 && { caficultorId: lineas[0].producto.caficultorId }),
      esKitProveedor: false, isReposicion: false,
      ...(!esB2b && identidad && { comprador: identidad }),
      deliveryCentsOverride: deliveryCents,
      envioDetalle: Object.fromEntries(Object.entries(envioPorCaficultor).map(([cafId, e]) => {
        const m = estado.modalidadPorCaficultor[cafId]
        return [cafId, {
          tipo: m.modo, ...(m.modo === 'agencia' && m.agenciaId ? { agencia: m.agenciaId } : {}),
          costoCents: esB2b ? 0 : e.costoCents, gratis: e.estado === 'gratis',
        }]
      })),
      ...(esB2b && {
        rolComprador: 'buyer_b2b' as const,
        negocioRuc: empresaRuc || rucEmpresa || undefined,
        negocioRazonSocial: empresaRazon || razonSocialEmpresa || undefined,
        tipoComprobante: estado.tipoComprobante, fichaRucUrl: fichaRucUrl || undefined,
        ...(!b2bAprobado && { validacionB2b: 'PENDIENTE_VALIDACION' as const }),
      }),
    }
  }

  function manejarErrorPedido(e: unknown) {
    const msg = e instanceof Error ? e.message : ''
    // Producto eliminado de Firestore pero que aún está en el carrito local
    const productoNoExiste = msg.match(/Producto (\S+) no existe/)
    if (productoNoExiste) {
      const idBad = productoNoExiste[1]
      setLineas(prev => {
        const limpias = prev.filter(l => l.producto.id !== idBad)
        try { localStorage.setItem('one_carrito_items', JSON.stringify(limpias)) } catch { /* ok */ }
        return limpias
      })
      setError(`El producto "${idBad.slice(0, 8)}…" ya no está disponible y fue eliminado de tu carrito. Revisa y vuelve a intentarlo.`)
    } else {
      setError(msg || 'Error al crear el pedido. Intenta de nuevo.')
    }
  }

  function terminarCompra(id: string, metodoPago?: 'culqi') {
    track('purchase', { pedidoId: id, totalCents, rolUsuario: rolUsuario ?? undefined, itemCount: lineas.length, ...(metodoPago && { metodoPago }) })
    track('checkout_confirmado', { pedidoId: id, totalCents })
    setPedidoId(id); setPaso(PASO_LISTO); limpiarCheckoutState(); onPedidoConfirmado?.()
  }

  // Pago con tarjeta: el pedido se crea primero (pendiente) y luego se cobra su total en el servidor.
  // Si el cobro falla y el carrito no cambió, el siguiente intento reusa el mismo pedido.
  const pedidoTarjetaRef = useRef<{ id: string; firma: string } | null>(null)
  const [culqiIntento, setCulqiIntento] = useState(0)

  async function pagarConTarjeta(r: Parameters<CulqiTokenHandler>[0]) {
    if (!r.ok) { setError(r.error); return }
    if (faltaIdentidad) { setError('Completa tu nombre y tu documento (DNI de 8 dígitos) para emitir la boleta.'); setCulqiIntento(n => n + 1); return }
    if (lineas.length > MAX_ITEMS_PEDIDO) {
      setError(`Un pedido puede tener hasta ${MAX_ITEMS_PEDIDO} productos distintos. Divide tu compra en dos pedidos.`)
      setCulqiIntento(n => n + 1)
      return
    }
    setCargando(true); setError(null)
    try {
      const input = armarInputPedido()
      const firma = JSON.stringify([input.items, input.direccionEntrega, input.agencia ?? null, input.envioDetalle, totalCents])
      let id = pedidoTarjetaRef.current?.firma === firma ? pedidoTarjetaRef.current.id : null
      if (!id) {
        id = isDemo ? await demoCreatePedido(input) : await createPedido(input)
        pedidoTarjetaRef.current = { id, firma }
      }
      if (!isDemo) {
        const pago = await pagarPedidoConCulqi({ ...r.data, pedidoRef: id })
        if (!pago.ok) {
          setError(pago.error === 'network_error' ? 'No pudimos conectar con el pago. Revisa tu conexión e intenta de nuevo.' : (pago.error ?? 'Error en el pago con tarjeta'))
          setCulqiIntento(n => n + 1)   // el token de Culqi es de un solo uso: mostrar el formulario de nuevo
          return
        }
      }
      pedidoTarjetaRef.current = null
      destroyCulqiEmbebido()
      terminarCompra(id, 'culqi')
    } catch (e: unknown) {
      manejarErrorPedido(e)
      setCulqiIntento(n => n + 1)
    } finally { setCargando(false) }
  }

  const pagarConTarjetaRef = useRef(pagarConTarjeta)
  pagarConTarjetaRef.current = pagarConTarjeta
  useEffect(() => {
    setCulqiTokenHandler(r => { void pagarConTarjetaRef.current(r) })
    return () => setCulqiTokenHandler(null)
  }, [])

  // B2B-06: el primer pedido de una empresa no aprobada se envía a validación, sin voucher ni tarjeta.
  // Aquí no se valida nada: lo hace el job nocturno (scripts/activacion-b2b).
  async function enviarPedidoAValidacion() {
    const ruc = (empresaRuc || rucEmpresa || '').trim()
    const razon = (empresaRazon || razonSocialEmpresa || '').trim()
    if (!ruc || !razon) { setError('Completa el RUC y la razón social de tu empresa.'); return }
    const errRuc = errorFormatoRuc(ruc, ['10', '20'])
    if (errRuc) { setError(errRuc); return }
    if (!fichaRucUrl) { setError('Adjunta la Ficha RUC de tu empresa para enviar el pedido.'); return }
    if (lineas.length > MAX_ITEMS_PEDIDO) {
      setError(`Un pedido puede tener hasta ${MAX_ITEMS_PEDIDO} productos distintos. Divide tu compra en dos pedidos.`)
      return
    }
    setCargando(true); setError(null)
    try {
      const input = armarInputPedido()
      if (!isDemo) await guardarEmpresaParaValidacion(usuarioId, { ruc, razonSocial: razon, fichaRucUrl })
      const id = isDemo ? await demoCreatePedido(input) : await createPedido(input)
      terminarCompra(id)
    } catch (e: unknown) {
      manejarErrorPedido(e)
    } finally { setCargando(false) }
  }

  async function confirmarPedido() {
    if (esB2b && !b2bAprobado) { await enviarPedidoAValidacion(); return }
    if (estado.pagoMetodo === 'transferencia' && !voucherUrl) return
    if (faltaIdentidad) { setError('Completa tu nombre y tu documento (DNI de 8 dígitos) para emitir la boleta.'); return }
    // Con tarjeta el pedido se confirma desde el formulario de Culqi (pagarConTarjeta).
    if (estado.pagoMetodo === 'culqi') {
      setError('Completa los datos de tu tarjeta en el formulario para pagar.')
      return
    }
    if (lineas.length > MAX_ITEMS_PEDIDO) {
      setError(`Un pedido puede tener hasta ${MAX_ITEMS_PEDIDO} productos distintos. Divide tu compra en dos pedidos.`)
      return
    }
    setCargando(true); setError(null)
    try {
      const input = armarInputPedido()
      const id = isDemo ? await demoCreatePedido(input) : await createPedido(input)
      if (isDemo) await demoSubirVoucher(id, voucherUrl ?? '')
      else await subirVoucher(id, voucherUrl ?? '')
      terminarCompra(id)
    } catch (e: unknown) {
      manejarErrorPedido(e)
    } finally { setCargando(false) }
  }

  const paso = estado.paso

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif' }}>
      {/* Overlay de carga al confirmar pedido */}
      {cargando && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(4px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <div style={{ width: 52, height: 52, border: '4px solid rgba(255,255,255,.2)', borderTopColor: 'var(--tw-terra)', borderRadius: '50%', animation: 'spin .8s linear infinite' }} />
          <div style={{ color: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}>Procesando tu pedido…</div>
          <style>{`
            @keyframes spin{to{transform:rotate(360deg)}}
            #culqi-container { display: flex; justify-content: center; }
      #culqi-container iframe { display: block !important; }
          `}</style>
        </div>
      )}
      {/* Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, background: 'var(--tw-bg)', backdropFilter: 'blur(20px)', borderBottom: '1px solid var(--tw-border-dark)', padding: '0 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 52, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {paso < PASO_LISTO && (
            <button onClick={() => {
              if (paso === PASO_CARRITO) navigate('/')
              else if (paso === PASO_ENVIO) irAlCarrito()
              else setPaso(paso - 1)
            }} style={{ background: 'none', border: 'none', color: 'var(--tw-text)', cursor: 'pointer', fontSize: 18, padding: '0 4px 0 0', lineHeight: 1, opacity: 0.7 }}>←</button>
          )}
          <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.12em', fontFamily: 'var(--tw-font-body)' }}>
            {STEP_LABELS[paso - 1] ?? 'Listo'}
          </span>
        </div>
        {paso < PASO_LISTO && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {paso === PASO_CARRITO ? (
              <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'var(--tw-font-body)', whiteSpace: 'nowrap', opacity: 0.85 }}>+ Seguir comprando</button>
            ) : (
              <button onClick={() => irAlCarrito()} style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border-dark)', borderRadius: 8, color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--tw-font-body)', whiteSpace: 'nowrap', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 5 }}>
                🛒 <span>Editar</span> <span style={{ background: 'var(--tw-terra)', color: '#fff', borderRadius: 10, padding: '1px 6px', fontSize: 10, fontWeight: 700, lineHeight: '14px' }}>{lineas.length}</span>
              </button>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.2 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'var(--tw-font-body)' }}>{formatCents(totalCents)}</span>
            </div>
          </div>
        )}
      </header>

      {/* Barra de progreso mobile */}
      {isMobile && paso < PASO_LISTO && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '5px 12px 6px', background: 'var(--tw-bg)', flexShrink: 0 }}>
          {[1,2,3,4].map(n => (
            <div key={n} style={{ flex: 1, height: 3, borderRadius: 2, background: n <= paso ? (n < paso ? 'var(--tw-sage)' : 'var(--tw-terra)') : 'var(--tw-border)', transition: 'background .2s', margin: '0 2px' }} />
          ))}
        </div>
      )}

      {/* Paso 4 pantalla completa */}
      {paso === PASO_LISTO && pedidoId ? (
        <PasoListo pedidoId={pedidoId} totalCents={totalCents} esB2b={esB2b} b2bAprobado={b2bAprobado} />
      ) : (
        <div style={{
          maxWidth: 1100, margin: '0 auto', padding: isMobile ? '16px 12px 80px' : '24px 24px 80px',
          display: isMobile ? 'block' : 'grid',
          gridTemplateColumns: 'minmax(0,1fr) 300px',
          gap: 24, alignItems: 'flex-start',
        }}>
          {/* Columna izquierda */}
          <div>
            <Stepper paso={paso} />
            {paso === PASO_CARRITO && (
              <PasoCarrito lineas={lineas} esCaficultor={esCaficultor} propiosCaficultorId={usuarioId}
                logisticasPorCaficultor={logisticasPorCaficultor}
                onLineasChange={newLineas => setLineas(consolidarLineas(newLineas))}
                onVerDetalle={onVerDetalle}
                onNext={() => {
                  track('begin_checkout', { itemCount: lineas.length, totalCents })
                  navigate('/checkout')
                }} />
            )}
            {paso === PASO_ENVIO && (
              <PasoEnvio lineas={lineas} logisticasPorCaficultor={logisticasPorCaficultor}
                modalidadPorCaficultor={estado.modalidadPorCaficultor} activeAddr={estado.activeAddr}
                direcciones={direcciones}
                onModalidadChange={(cafId, m) => setEstado(s => ({ ...s, modalidadPorCaficultor: { ...s.modalidadPorCaficultor, [cafId]: m } }))}
                onAddrSelect={addr => setEstado(s => ({ ...s, activeAddr: addr }))}
                onDireccionesChange={setDirecciones}
                onNext={() => { track('add_shipping_info', { totalCents, itemCount: lineas.length }); setPaso(PASO_PAGO) }}
                onBack={() => irAlCarrito()}
                ocultarCTA={isMobile} />
            )}
            {paso === PASO_PAGO && (
              <PasoPago items={lineas} totalCents={totalCents} esVisita={esVisita} esB2b={esB2b} b2bAprobado={b2bAprobado}
                esCaficultor={esCaficultor} tipoComprobante={estado.tipoComprobante} pagoMetodo={estado.pagoMetodo}
                cargando={cargando} error={error} isDemo={isDemo}
                usuarioNombre={usuarioNombre || undefined}
                usuarioTelefono={usuarioTelefono || undefined}
                rucEmpresa={empresaRuc || rucEmpresa || null}
                razonSocialEmpresa={empresaRazon || razonSocialEmpresa || null}
                onEmpresaCompletada={(ruc, razon) => { setEmpresaRuc(ruc); setEmpresaRazon(razon) }}
                onTipoComprobanteChange={v => setEstado(s => ({ ...s, tipoComprobante: v }))}
                onMetodoChange={v => { track('add_payment_info', { metodoPago: v, totalCents }); setEstado(s => ({ ...s, pagoMetodo: v })) }}
                onVoucherSubido={setVoucherUrl} onConfirmar={confirmarPedido}
                onBack={() => setPaso(PASO_ENVIO)} onAbrirLogin={onAbrirLogin}
                ocultarCTA={isMobile}
                culqiIntento={culqiIntento}
                onVoucherSubidoChange={setVoucherSubidoPaso3}
                onEmpresaValidaChange={setEmpresaValidaPaso3}
                onIdentidadChange={setIdentidad}
                fichaRucUrl={fichaRucUrl}
                onFichaRucUrlChange={setFichaRucUrl} />
            )}
          </div>

          {/* Resumen sticky desktop */}
          {!isMobile && (
            <div style={{ position: 'sticky', top: 68 }}>
              <ResumenCard
                items={lineas}
                modalidadPorCaficultor={estado.modalidadPorCaficultor}
                totalCents={totalCents}
                logisticasPorCaficultor={logisticasPorCaficultor}
                envioPorCaficultor={envioPorCaficultor}
                deliveryCents={deliveryCents}
                esB2b={esB2b}
                esB2bPendiente={esB2b && !b2bAprobado}
                esCaficultor={esCaficultor}
                paso={paso}
              />
              {/* CTA paso 1 */}
              {paso === PASO_CARRITO && (
                <button
                  onClick={() => {
                    track('begin_checkout', { itemCount: lineas.length, totalCents })
                    navigate('/checkout')
                  }}
                  disabled={lineas.length === 0 || esCaficultor}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '11px 20px', borderRadius: 11, border: 'none',
                    background: esCaficultor ? 'var(--tw-border)' : 'var(--tw-terra)',
                    color: esCaficultor ? 'var(--tw-text-muted)' : '#fff', fontSize: 12, fontWeight: 700,
                    cursor: (lineas.length === 0 || esCaficultor) ? 'not-allowed' : 'pointer',
                    opacity: lineas.length === 0 ? 0.45 : 1,
                    fontFamily: 'Montserrat, sans-serif', width: '100%',
                    transition: 'opacity .15s', marginTop: 10,
                  }}
                >
                  {esCaficultor
                    ? '🔒 Compra deshabilitada'
                    : `Ir al checkout (${lineas.length}) →`
                  }
                </button>
              )}
              {/* CTA paso 2 */}
              {paso === PASO_ENVIO && (() => {
                const cafIds = Object.keys(agruparPorCaficultor(lineas))
                const todoConfigurado = envioListo(cafIds, estado.modalidadPorCaficultor, estado.activeAddr)
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                    <button
                      onClick={() => { track('add_shipping_info', { totalCents, itemCount: lineas.length }); setPaso(PASO_PAGO) }}
                      disabled={!todoConfigurado}
                      style={{ padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: todoConfigurado ? 'pointer' : 'not-allowed', opacity: todoConfigurado ? 1 : 0.45, fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'opacity .15s' }}
                    >
                      Continuar al pago →
                    </button>
                    <button
                      onClick={() => irAlCarrito()}
                      style={{ padding: '10px 20px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%' }}
                    >
                      ‹ Volver al carrito
                    </button>
                  </div>
                )
              })()}
              {/* CTA paso 3 */}
              {paso === PASO_PAGO && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                  {esVisita ? (
                    <>
                      <button
                        onClick={onAbrirLogin}
                        style={{ padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%' }}
                      >
                        Finalizar Compra →
                      </button>
                      <button
                        onClick={() => setPaso(PASO_ENVIO)}
                        style={{ padding: '10px 20px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%' }}
                      >
                        ‹ Volver al envío
                      </button>
                    </>
                  ) : esCaficultor ? (
                    <button disabled style={{ padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-border)', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 700, cursor: 'not-allowed', opacity: 0.45, fontFamily: 'Montserrat, sans-serif', width: '100%' }}>
                      🔒 Compra deshabilitada
                    </button>
                  ) : esB2b && !b2bAprobado ? (
                    <>
                      {!empresaValidaPaso3 && (
                        <div style={{ fontSize: 9, color: '#7090c0', background: 'rgba(100,140,220,.08)', border: '1px solid rgba(100,140,220,.2)', borderRadius: 7, padding: '6px 10px', fontFamily: 'Montserrat, sans-serif' }}>
                          📋 Pedido queda en estado <strong>PENDIENTE_VALIDACION</strong> · Sin cobro anticipado.
                        </div>
                      )}
                      <button
                        onClick={confirmarPedido}
                        disabled={cargando || !empresaValidaPaso3}
                        style={{ padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: (cargando || !empresaValidaPaso3) ? 'not-allowed' : 'pointer', opacity: (cargando || !empresaValidaPaso3) ? 0.5 : 1, fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'opacity .15s' }}
                      >
                        {cargando ? 'Enviando...' : '🤝 Enviar pedido y validar empresa →'}
                      </button>
                      <button
                        onClick={() => setPaso(PASO_ENVIO)}
                        style={{ padding: '10px 20px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%' }}
                      >
                        ‹ Volver al envío
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={confirmarPedido}
                        disabled={cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad}
                        style={{ padding: '11px 20px', borderRadius: 11, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: (cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad) ? 'not-allowed' : 'pointer', opacity: (cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad) ? 0.5 : 1, fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'opacity .15s', display: estado.pagoMetodo === 'culqi' ? 'none' : undefined }}
                      >
                        {cargando ? 'Procesando...' : 'Finalizar Compra →'}
                      </button>
                      <button
                        onClick={() => setPaso(PASO_ENVIO)}
                        style={{ padding: '10px 20px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%' }}
                      >
                        ‹ Volver al envío
                      </button>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
                        {['✓ Entrega garantizada', '✓ Pago antes de despachar', '✓ Devolución si llega dañado'].map(t => (
                          <div key={t} style={{ fontSize: 10, color: '#6d9767', fontFamily: 'Montserrat, sans-serif' }}>{t}</div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bottom bar mobile */}
          {isMobile && paso < PASO_LISTO && (
            <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 100, background: 'rgba(10,10,10,0.97)', borderTop: '1px solid var(--tw-border)', padding: '8px 12px', paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>Total</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Montserrat, sans-serif' }}>{formatCents(totalCents)}</div>
              </div>
              <div style={{ flex: 1 }} />
              {paso === PASO_CARRITO ? (
                esCaficultor ? (
                  <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>🔒 Vista previa</span>
                ) : (
                  <button
                    onClick={() => {
                      track('begin_checkout', { itemCount: lineas.length, totalCents })
                      setEstado(s => ({ ...s, paso: PASO_ENVIO }))
                      navigate('/checkout')
                    }}
                    disabled={lineas.length === 0}
                    style={{
                      padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)',
                      color: '#fff', fontSize: 11, fontWeight: 700, cursor: lineas.length === 0 ? 'not-allowed' : 'pointer',
                      opacity: lineas.length === 0 ? 0.45 : 1, fontFamily: 'Montserrat, sans-serif',
                      transition: 'opacity .15s', flexShrink: 0, maxWidth: 180, textAlign: 'center',
                    }}
                  >
                    {'Ir al checkout →'}
                  </button>
                )
              ) : paso === PASO_ENVIO ? (() => {
                const cafIds = Object.keys(agruparPorCaficultor(lineas))
                const todoConfigurado = envioListo(cafIds, estado.modalidadPorCaficultor, estado.activeAddr)
                return (
                  <button
                    onClick={() => { track('add_shipping_info', { totalCents, itemCount: lineas.length }); setPaso(PASO_PAGO) }}
                    disabled={!todoConfigurado}
                    style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: todoConfigurado ? 'pointer' : 'not-allowed', opacity: todoConfigurado ? 1 : 0.45, fontFamily: 'Montserrat, sans-serif', transition: 'opacity .15s', flexShrink: 0 }}
                  >
                    Continuar al pago →
                  </button>
                )
              })() : paso === PASO_PAGO ? (
                esCaficultor ? (
                  <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>🔒 Vista previa</span>
                ) : esVisita ? (
                  <button onClick={onAbrirLogin} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}>
                    Iniciar sesión →
                  </button>
                ) : esB2b && !b2bAprobado ? (
                  <button onClick={confirmarPedido} disabled={cargando || !empresaValidaPaso3} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: (cargando || !empresaValidaPaso3) ? 'not-allowed' : 'pointer', opacity: (cargando || !empresaValidaPaso3) ? 0.5 : 1, fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}>
                    {cargando ? 'Enviando...' : '🤝 Enviar + Validar →'}
                  </button>
                ) : estado.pagoMetodo !== 'culqi' ? (
                  <button onClick={confirmarPedido} disabled={cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: (cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad) ? 'not-allowed' : 'pointer', opacity: (cargando || (estado.pagoMetodo === 'transferencia' && !voucherSubidoPaso3) || faltaIdentidad) ? 0.5 : 1, fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}>
                    {cargando ? 'Procesando...' : 'Finalizar Compra →'}
                  </button>
                ) : null
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default CheckoutONEv2
