// TunayWasi ONE — operaciones Firestore
// Noviembre 2026 — alineado al esquema Android
import { CONTRATO_VERSION, type FirmanteContrato } from './contratoComprador'
import { nivelDe, NOMBRE_NIVEL, TIPOS } from './evidencias'
import { subirArchivoPrivado } from './archivosPrivados'
import { avisarPedido } from './avisosPedido'
import { obtenerComisionPct } from './comision'
import { esCciValido, guardarConDocumentos, normalizarCci } from './documentos'
import { calcularFechaPagoB2C, calcularFechaPagoB2B } from './pagos'
import type { GuiaLista } from './guia'
import { agenciaLabel } from './pages/consumo/_shared/pedidoB2C'
import { kgDeFormato, precioDeFormato } from './pesos'
import { agenciaDomicilio, cafeDe, calcularEnvio, kgDePresentacion, kgTotal, type CotizacionFlete, type KgCafe, type ModoEnvio } from './envio'
import { codigoMuestra, configMuestra, errorSolicitud, leerMuestra, pagoEnRevision, puedeCancelar } from './muestras'
import { seRecogeYPaga, estaAbierta, estaVencida, HORAS_PAGO, HORAS_RESPUESTA, MAX_RONDAS, ponerEnvio } from './negociacion'
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  runTransaction,
  writeBatch,
  deleteDoc,
  deleteField,
} from 'firebase/firestore'
import { db, auth } from '../shared/firebase'
import { ONE_COLLECTIONS, ONE_CONFIG, CAMPOS_LOGISTICA_PUBLICA, calcularComision, calcularSeguroCarga } from './config'
import { estadoTrasEditar } from './pages/caficultor/_shared/edicionLote'
import type {
  CaficultorONE,
  ProductoONE,
  StatusProductoONE,
  PedidoONE,
  UsuarioONE,
  DireccionEnvioONE,
  KitIdentidadONE,
  CalificacionCaficultor,
  CalificacionCafeteria,
  CreatePedidoInput,
  CreateUsuarioInput,
  CreateCalificacionCaficultorInput,
  CreateCalificacionCafeteriaInput,
  MenuONE,
  CreateMenuInput,
  FormatoONE,
  MensajePedidoONE,
  SendMensajeInput,
  AgenciaLogisticaONE, UbigeoONE,
  LogisticaCaficultorONE,
  SaveLogisticaInput,
  SolicitudB2B,
  EmpresaB2B,
  EncargadoCompraB2B,
  QuienRecogeONE,
  CuentaBancariaB2B,
  DocsB2B,
  CotizacionONE,
  CreateCotizacionInput,
  ResponderCotizacionInput,
  PagoCaficultorONE,
  EvidenciaONE,
  FichaLoteONE,
  NivelEvidencia,
  AprobarEvidenciaInput,
  RechazarEvidenciaInput,
  ReclamoONE,
  CreateReclamoInput,
  CreateReposicionInput,
  Muestra,
  SolicitarMuestraInput,
  EstadoMuestra,
  IncidenteONE,
  EstadoIncidente,
} from './types'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function randomDigits(n: number): string {
  return Math.floor(Math.random() * Math.pow(10, n))
    .toString()
    .padStart(n, '0')
}

function generarIdPedido(): string {
  const year = ONE_CONFIG.PEDIDO_YEAR
  return `${ONE_CONFIG.PEDIDO_PREFIX}-${year}-${randomDigits(4)}`
}

function calcularSubtotalCents(
  unitCents: number,
  qty: number
): number {
  return unitCents * qty
}

// Convierte Timestamp de Firestore a string ISO o devuelve el string tal cual
function normalizeDate(value: unknown): string {
  if (!value) return new Date().toISOString()
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (typeof value === 'string') return value
  return new Date().toISOString()
}

// Convierte presentación a kg equivalente para cálculo de stock
function parseKgFromPresentacion(presentacion: FormatoONE, qty: number): number {
  return (kgDeFormato(presentacion) ?? 0) * qty
}

// ─── CATÁLOGO ─────────────────────────────────────────────────────────────────
// Los caficultores ahora viven en one_usuarios con rol='seller'
// CaficultorONE se construye desde el sub-documento caficultor del usuario

function usuarioToCaficultor(snap: { id: string; data: () => any }): CaficultorONE {
  const data = snap.data()
  const c = data.caficultor ?? {}
  return {
    id: snap.id,
    nombre: data.nombre ?? '',
    foto: c.foto ?? data.foto ?? '',
    region: c.region ?? '',
    distrito: c.distrito ?? '',
    altitudMsnm: c.altitudMsnm ?? 0,
    historia: c.historia ?? '',
    nombreFinca: c.nombreFinca,
    variedades: c.variedades,
    hectareas: c.hectareas,
    certificacion: c.certificacion,
    coordenadas: c.coordenadas,
    activo: c.activo ?? true,
    createdAt: normalizeDate(data.createdAt),
    scoreConfianza: c.scoreConfianza,
    totalCalificaciones: c.totalCalificaciones,
  }
}

export async function fetchCaficultor(id: string): Promise<CaficultorONE> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, id))
  if (!snap.exists()) throw new Error(`Caficultor ${id} no encontrado`)
  return usuarioToCaficultor({ id: snap.id, data: snap.data.bind(snap) })
}

// La web guarda el estado del lote en español ('activo') y la app Android en inglés ('available',
// 'PENDING_REVIEW'). Se lee cualquiera de las dos formas y se trabaja siempre con la de la web.
const STATUS_LOTE_EQUIVALENTE: Record<string, StatusProductoONE> = {
  activo: 'activo', available: 'activo', active: 'activo',
  agotado: 'agotado', sold_out: 'agotado',
  pausado: 'pausado', paused: 'pausado',
  en_revision: 'en_revision', pending_review: 'en_revision',
  rechazado: 'rechazado', rejected: 'rechazado',
  borrador: 'borrador', draft: 'borrador',
}
export function normalizarStatusLote(status: unknown): StatusProductoONE {
  return STATUS_LOTE_EQUIVALENTE[String(status ?? '').toLowerCase()] ?? 'borrador'
}
const STATUS_EN_VENTA = ['activo', 'available', 'AVAILABLE', 'active']

export async function fetchProductos(): Promise<ProductoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PRODUCTOS),
      where('status', 'in', STATUS_EN_VENTA)
    )
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      status: normalizarStatusLote(data.status),
      createdAt: normalizeDate(data.createdAt),
      updatedAt: normalizeDate(data.updatedAt),
    } as ProductoONE
  })
}

export async function fetchProductosByCaficultor(caficultorId: string): Promise<ProductoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PRODUCTOS),
      where('caficultorId', '==', caficultorId)
    )
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      status: normalizarStatusLote(data.status),
      createdAt: normalizeDate(data.createdAt),
      updatedAt: normalizeDate(data.updatedAt),
    } as ProductoONE
  })
}

/**
 * Lotes en venta de un caficultor, para su perfil público.
 * Consulta acotada (no descarga el catálogo entero): solo sus lotes en venta y con tope.
 * Igualdad + `in` sin orderBy → Firestore la resuelve con índices simples, sin índice compuesto.
 */
export async function fetchLotesPublicosDeCaficultor(caficultorId: string, max = 20): Promise<ProductoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PRODUCTOS),
      where('caficultorId', '==', caficultorId),
      where('status', 'in', STATUS_EN_VENTA),
      limit(max)
    )
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      status: normalizarStatusLote(data.status),
      createdAt: normalizeDate(data.createdAt),
      updatedAt: normalizeDate(data.updatedAt),
    } as ProductoONE
  })
}

export async function fetchProducto(id: string): Promise<ProductoONE> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, id))
  if (!snap.exists()) throw new Error(`Producto ${id} no encontrado`)
  const data = snap.data()
  return {
    id: snap.id,
    ...data,
    status: normalizarStatusLote(data.status),
    createdAt: normalizeDate(data.createdAt),
    updatedAt: normalizeDate(data.updatedAt),
  } as ProductoONE
}

export async function fetchProductosByIds(ids: string[]): Promise<ProductoONE[]> {
  if (!ids.length) return []
  const results = await Promise.allSettled(ids.map(id => fetchProducto(id)))
  return results.filter((r): r is PromiseFulfilledResult<ProductoONE> => r.status === 'fulfilled').map(r => r.value)
}

// ─── PEDIDOS ─────────────────────────────────────────────────────────────────

/** Máximo de líneas por pedido. Las reglas de Firestore revisan cada línea y tienen un límite de
 *  1000 expresiones por escritura: con más de 10 líneas un pedido válido sería rechazado.
 *  Debe ser igual a maxItemsPedido() en firestore.rules. */
export const MAX_ITEMS_PEDIDO = 10

/** Caficultores de las líneas, sin repetir. Las reglas dejan leer el pedido a cada uno de ellos. */
function caficultorIdsDeItems(items: { caficultorId?: string }[]): string[] {
  return [...new Set(items.map(i => i.caficultorId).filter((c): c is string => !!c))]
}

async function registrarDniConsumidor(uid: string, dni: string): Promise<void> {
  const guardado = ((await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid))).data() as UsuarioONE | undefined)?.consumidor?.dni
  if (guardado && guardado !== dni) {
    throw new Error('Tu cuenta ya tiene otro DNI registrado. Compra con ese DNI o escríbenos por WhatsApp para corregirlo.')
  }
  await guardarConDocumentos(uid, { dni }, { 'consumidor.dni': dni, updatedAt: serverTimestamp() })
}

export async function createPedido(input: CreatePedidoInput): Promise<string> {
  if (input.items.length > MAX_ITEMS_PEDIDO) {
    throw new Error(`Un pedido puede tener hasta ${MAX_ITEMS_PEDIDO} productos distintos. Divide tu compra en dos pedidos.`)
  }
  // REG-01: el DNI del consumidor queda en su cuenta; si es de otra, no se crea el pedido.
  if (input.rolComprador !== 'buyer_b2b' && input.comprador?.tipoDocumento === 'DNI') {
    await registrarDniConsumidor(input.negocioId, input.comprador.documento)
  }
  const pedidoId = generarIdPedido()

  // Calcular items con subtotales — omitir menuId si es undefined
  const items = input.items.map((item) => ({
    productoId: item.productoId,
    productoNombre: item.productoNombre,
    caficultorId: item.caficultorId,
    caficultorNombre: item.caficultorNombre,
    presentacion: item.presentacion,
    qty: item.qty,
    unitCents: item.unitCents,
    subtotalCents: calcularSubtotalCents(item.unitCents, item.qty),
    ...(item.menuId ? { menuId: item.menuId } : {}),
  }))

  const subtotalCents = items.reduce((acc, item) => acc + item.subtotalCents, 0)
  const deliveryCents = input.deliveryCentsOverride ?? ONE_CONFIG.DELIVERY_CENTS
  // Seguro de carga: solo B2B y desde el umbral de config (SEG-02/03). Nunca al consumidor.
  const seguroCargaCents = calcularSeguroCarga(subtotalCents, input.rolComprador === 'buyer_b2b')
  const totalCents = subtotalCents + deliveryCents + seguroCargaCents

  // Construir pedido omitiendo campos undefined
  const pedido = {
    negocioId: input.negocioId,
    negocioNombre: input.negocioNombre,
    negocioEmail: input.negocioEmail,
    negocioTelefono: input.negocioTelefono,
    ...(input.negocioRazonSocial ? { negocioRazonSocial: input.negocioRazonSocial } : {}),
    ...(input.negocioRuc ? { negocioRuc: input.negocioRuc } : {}),
    ...(input.tipoComprobante ? { tipoComprobante: input.tipoComprobante } : {}),
    ...(input.comprador ? { comprador: input.comprador } : {}),
    ...(input.quienRecoge ? { quienRecoge: input.quienRecoge } : {}),
    nombreLocal: input.nombreLocal,
    distritoLocal: input.distritoLocal,
    items,
    caficultorIds: caficultorIdsDeItems(items),
    subtotalCents,
    deliveryCents,
    totalCents,
    ...(input.rolComprador ? { rolComprador: input.rolComprador } : {}),
    ...(seguroCargaCents > 0 ? {
      seguroCargaCents,
      seguroCarga: { pct: ONE_CONFIG.SEGURO_CARGA_PCT, montoCents: seguroCargaCents, estado: 'PENDIENTE' as const },
    } : {}),
    metodoPago: input.metodoPago,
    pagoStatus: 'pendiente' as const,
    logisticaStatus: 'preparando' as const,
    kitGenerado: false,
    calificado: false,
    recepcionConfirmada: false,
    esKitProveedor: input.esKitProveedor ?? false,
    ...(input.caficultorId ? { caficultorId: input.caficultorId } : {}),
    ...(input.grupoCheckoutId ? { grupoCheckoutId: input.grupoCheckoutId } : {}),
    ...(input.subPedidoLetra ? { subPedidoLetra: input.subPedidoLetra } : {}),
    ...(input.direccionEntrega ? { direccionEntrega: input.direccionEntrega } : {}),
    ...(input.envioDetalle ? { envioDetalle: input.envioDetalle } : {}),
    isReposicion: input.isReposicion ?? false,
    ...(input.reposicionIds?.length ? { reposicionIds: input.reposicionIds } : {}),
    ...(input.fichaRucUrl ? { fichaRucUrl: input.fichaRucUrl } : {}),
    ...(input.validacionB2b ? { validacionB2b: input.validacionB2b } : {}),
    // Plazo para pagar: 24 h un consumidor y 72 h una empresa
    expiresAt: input.rolComprador === 'buyer_b2b' ? expiraAtB2BPedido() : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  // Usar transacción para reservar kg de cada producto y guardar el pedido
  await runTransaction(db, async (tx) => {
    // ── FASE 1: todas las lecturas ──────────────────────────────────────────
    const prodRefs = items.map(item => doc(db, ONE_COLLECTIONS.PRODUCTOS, item.productoId))
    const prodSnaps = await Promise.all(prodRefs.map(ref => tx.get(ref)))

    const negocioRef = doc(db, ONE_COLLECTIONS.USUARIOS, input.negocioId)
    const negocioSnap = await tx.get(negocioRef)

    // ── FASE 2: validaciones ────────────────────────────────────────────────
    for (let i = 0; i < items.length; i++) {
      const snap = prodSnaps[i]
      const item = items[i]
      if (!snap.exists()) throw new Error(`Producto ${item.productoId} no existe`)
      const prod = snap.data() as ProductoONE
      const kgSolicitados = parseKgFromPresentacion(item.presentacion as FormatoONE, item.qty)
      const disponibles = prod.kgDisponibles - prod.kgReservados
      if (disponibles < kgSolicitados) throw new Error(`Stock insuficiente para ${item.productoNombre}`)
    }

    // ── FASE 3: todas las escrituras ────────────────────────────────────────
    for (let i = 0; i < items.length; i++) {
      const snap = prodSnaps[i]
      const item = items[i]
      const prod = snap.data() as ProductoONE
      const kgSolicitados = parseKgFromPresentacion(item.presentacion as FormatoONE, item.qty)
      tx.update(prodRefs[i], {
        kgReservados: prod.kgReservados + kgSolicitados,
        updatedAt: serverTimestamp(),
      })
    }

    const pedidoRef = doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId)
    tx.set(pedidoRef, { ...pedido, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })

    if (negocioSnap.exists()) {
      const negocioData = negocioSnap.data() as UsuarioONE
      const pedidoIds = negocioData.negocio?.pedidoIds ?? []
      // Primera compra B2C: el nombre y el teléfono del checkout completan el perfil si estaba vacío.
      const c = input.comprador
      tx.update(negocioRef, {
        'negocio.pedidoIds': [...pedidoIds, pedidoId],
        ...(c && !negocioData.nombre?.trim() ? { nombre: `${c.nombre} ${c.apellidos}`.trim() } : {}),
        ...(c?.telefono && !negocioData.telefono?.trim() ? { telefono: c.telefono } : {}),
      })
    }
  })

  void avisarPedido('pedido_creado', pedidoId)

  // Notificar al caficultor (best-effort)
  const _channelsUrl = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
  if (input.caficultorId) {
    getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, input.caficultorId)).then(snap => {
      if (!snap.exists()) return
      const caficultor = snap.data() as UsuarioONE
      if (!caficultor.email) return
      const totalCents = input.items.reduce((a, i) => a + i.unitCents * i.qty, 0) + (input.deliveryCentsOverride ?? 0)
      fetch(`${_channelsUrl}/api/v1/email/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template: 'nuevo_pedido_caficultor',
          to: caficultor.email,
          data: {
            caficultorNombre: caficultor.nombre,
            pedidoId,
            negocioNombre: input.negocioNombre,
            items: input.items.map(i => `${i.productoNombre} × ${i.qty}`).join(', '),
            totalCents: String(totalCents),
          },
        }),
      }).catch(() => {})
    }).catch(() => {})
  }

  return pedidoId
}

export async function createReposicion(input: CreateReposicionInput): Promise<string> {
  const nextOrderDate = new Date()
  nextOrderDate.setDate(nextOrderDate.getDate() + input.frecuenciaDias)
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.REPOSICIONES), {
    status: 'ACTIVE',
    buyerId: input.buyerId,
    sellerId: input.sellerId,
    productoId: input.productoId,
    productoNombre: input.productoNombre,
    pedidoOrigenId: input.pedidoOrigenId,
    frecuenciaDias: input.frecuenciaDias,
    cantidadUnidades: input.cantidadUnidades,
    presentacion: input.presentacion,
    nextOrderDate: nextOrderDate.toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return docRef.id
}

export async function linkReposicionesToPedido(pedidoId: string, reposicionIds: string[]): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    reposicionIds,
    updatedAt: serverTimestamp(),
  })
}

export async function fetchPedido(id: string): Promise<PedidoONE> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, id))
  if (!snap.exists()) throw new Error(`Pedido ${id} no encontrado`)
  const data = snap.data()
  return {
    id: snap.id,
    ...data,
    createdAt: normalizeDate(data.createdAt),
    updatedAt: normalizeDate(data.updatedAt),
  } as PedidoONE
}

export async function fetchPedidosByNegocio(uid: string): Promise<PedidoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PEDIDOS),
      where('negocioId', '==', uid),
    )
  )
  return snap.docs
    .map((d) => {
      const data = d.data()
      return {
        id: d.id,
        ...data,
        createdAt: normalizeDate(data.createdAt),
        updatedAt: normalizeDate(data.updatedAt),
      } as PedidoONE
    })
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

export async function fetchPedidosByCaficultor(caficultorId: string): Promise<PedidoONE[]> {
  // Las reglas solo dejan listar pedidos donde el caficultor participa: por caficultorId en raíz
  // (pedidos de un caficultor) o por caficultorIds (pedidos con varios caficultores).
  // Los pedidos antiguos sin caficultorIds se completan con scripts/backfill-caficultor-ids.mjs.
  const [snapRaiz, snapLista] = await Promise.all([
    getDocs(query(collection(db, ONE_COLLECTIONS.PEDIDOS), where('caficultorId', '==', caficultorId))),
    getDocs(query(collection(db, ONE_COLLECTIONS.PEDIDOS), where('caficultorIds', 'array-contains', caficultorId))),
  ])
  const porId = new Map<string, PedidoONE>()
  for (const d of [...snapRaiz.docs, ...snapLista.docs]) {
    const data = d.data()
    porId.set(d.id, { id: d.id, ...data, createdAt: normalizeDate(data.createdAt), updatedAt: normalizeDate(data.updatedAt) } as PedidoONE)
  }
  return [...porId.values()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

export async function fetchPedidosAdmin(): Promise<PedidoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PEDIDOS),
      orderBy('createdAt', 'desc')
    )
  )
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      id: d.id,
      ...data,
      createdAt: normalizeDate(data.createdAt),
      updatedAt: normalizeDate(data.updatedAt),
    } as PedidoONE
  })
}

export async function subirVoucher(pedidoId: string, url: string): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    voucherUrl: url,
    pagoStatus: 'voucher_subido',
    updatedAt: serverTimestamp(),
  })
}

/** Cambia cómo se pagará un pedido que aún no se paga (los que nacen de una oferta acordada). */
export async function cambiarMetodoPago(pedidoId: string, metodoPago: PedidoONE['metodoPago']): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), { metodoPago, updatedAt: serverTimestamp() })
}

// Obtener todos los pedidos de un grupo de checkout.
// Con negocioId (comprador) la consulta queda dentro de lo que las reglas le dejan leer; sin él, solo el admin.
export async function fetchPedidosByGrupo(grupoCheckoutId: string, negocioId?: string): Promise<PedidoONE[]> {
  const snap = await getDocs(
    negocioId
      ? query(collection(db, ONE_COLLECTIONS.PEDIDOS), where('grupoCheckoutId', '==', grupoCheckoutId), where('negocioId', '==', negocioId))
      : query(collection(db, ONE_COLLECTIONS.PEDIDOS), where('grupoCheckoutId', '==', grupoCheckoutId))
  )
  return snap.docs
    .map((d) => {
      const data = d.data()
      return {
        id: d.id,
        ...data,
        createdAt: normalizeDate(data.createdAt),
        updatedAt: normalizeDate(data.updatedAt),
      } as PedidoONE
    })
    .sort((a, b) => (a.subPedidoLetra ?? '').localeCompare(b.subPedidoLetra ?? ''))
}

// Subir voucher a todos los pedidos de un grupo (el comprobante cubre todos los sub-pedidos)
export async function subirVoucherGrupo(grupoCheckoutId: string, url: string): Promise<void> {
  const pedidos = await fetchPedidosByGrupo(grupoCheckoutId, auth.currentUser?.uid)
  await Promise.all(
    pedidos.map((p) =>
      updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, p.id), {
        voucherUrl: url,
        pagoStatus: 'voucher_subido',
        updatedAt: serverTimestamp(),
      })
    )
  )
}

/** Id fijo del cobro: un cobro por caficultor y pedido (evita duplicados si se verifica dos veces). */
export function idPagoCaficultor(pedidoId: string, caficultorId: string): string {
  return `${pedidoId}_${caficultorId}`
}

/** Caficultores del pedido: los de cada ítem (el checkout los guarda ahí) o el caficultorId del pedido. */
function caficultoresDelPedido(pedido: PedidoONE): Map<string, { nombre?: string; subtotalCents: number }> {
  const mapa = new Map<string, { nombre?: string; subtotalCents: number }>()
  for (const it of pedido.items ?? []) {
    if (!it.caficultorId) continue
    const prev = mapa.get(it.caficultorId) ?? { nombre: it.caficultorNombre, subtotalCents: 0 }
    prev.subtotalCents += it.subtotalCents ?? it.unitCents * it.qty
    mapa.set(it.caficultorId, prev)
  }
  if (!mapa.size && pedido.caficultorId) mapa.set(pedido.caficultorId, { subtotalCents: pedido.totalCents })
  return mapa
}

async function crearPagoCaficultor(pedido: PedidoONE): Promise<void> {
  const caficultores = caficultoresDelPedido(pedido)
  if (!caficultores.size) return
  // Plan de pagos: calcular fecha estimada (confirmación = ahora; Yape/transferencia = recepción inmediata)
  const ahora = new Date()
  const esB2B = pedido.items?.some(i => i.tipoCafe === 'verde' || i.tipoCafe === 'verde_grano' || i.tipoCafe === 'cafe_verde') ?? false
  const fechaPagoEstimada = esB2B
    ? calcularFechaPagoB2B(ahora, ahora, ahora).tPago
    : calcularFechaPagoB2C(ahora, ahora).tPago
  const unico = caficultores.size === 1
  for (const [caficultorId, info] of caficultores) {
    const ref = doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, idPagoCaficultor(pedido.id, caficultorId))
    if ((await getDoc(ref)).exists()) continue
    const cafSnap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, caficultorId))
    const caf = cafSnap.data() as UsuarioONE | undefined
    const cuentaDestino = caf?.caficultor?.cci ?? ''   // ESC-06: siempre el CCI del caficultor
    const tipoRegistroCaficultor = caf?.caficultor?.tipoRegistroCaficultor
    // Un solo caficultor: el total del pedido sin el seguro de carga. Varios: el subtotal de sus ítems
    // más el envío que cobró él (envioDetalle[cafId]); cada uno despacha su parte por su lado.
    // El seguro va aparte: se suma al cobro solo si el caficultor declaró el valor (SEG-05).
    const seguroTotal = pedido.seguroCarga?.montoCents ?? 0
    const subtotalPedido = pedido.subtotalCents || [...caficultores.values()].reduce((s, c) => s + c.subtotalCents, 0)
    const seguroCents = seguroTotal <= 0 ? 0
      : unico ? seguroTotal
      : Math.round(seguroTotal * info.subtotalCents / Math.max(subtotalPedido, 1))
    const envioCents = pedido.envioDetalle?.[caficultorId]?.costoCents ?? 0
    const montoCents = unico ? pedido.totalCents - seguroTotal : info.subtotalCents + envioCents
    const comision = calcularComision(montoCents, await obtenerComisionPct())
    await setDoc(ref, {
      caficultorId,
      caficultorNombre: caf?.nombre ?? info.nombre ?? '',
      pedidoId: pedido.id,
      pedidoRef: pedido.id,
      negocioNombre: pedido.nombreLocal || pedido.negocioNombre || '',
      montoBrutoCents: montoCents,
      montoNetoCents: comision.netoCents,
      // Se guarda el porcentaje aplicado para que el cobro no cambie si luego cambia la comisión.
      comisionPct: comision.porcentaje,
      comisionCents: comision.comisionCents,
      estado: 'RETENIDO',
      ...(seguroCents > 0 ? { seguroCargaCents: seguroCents, seguroCargaEstado: 'PENDIENTE' } : {}),
      cuentaDestino,
      tipoPago: esB2B ? 'B2B' : 'B2C',
      fechaPagoEstimada: fechaPagoEstimada.toISOString(),
      ...(tipoRegistroCaficultor ? { tipoRegistroCaficultor } : {}),
      createdAt: new Date().toISOString(),
    })
  }
}

/**
 * SEC-P02: revisa los montos de un pedido contra el catálogo antes de verificar el pago.
 * Las reglas solo comprueban que los montos sumen (subtotal = líneas, seguro 1% B2B ≥ umbral, total);
 * el precio de cada línea contra su lote, el caficultor del lote y los caficultores del pedido se
 * revisan aquí, en el navegador del admin, porque es el único paso por donde pasa el dinero.
 * Devuelve las diferencias en texto (vacío = todo calza).
 */
export async function revisarMontosPedido(pedido: PedidoONE): Promise<string[]> {
  const dif: string[] = []
  const soles = (c: number) => `S/ ${(c / 100).toFixed(2)}`
  const items = pedido.items ?? []
  const esCotizacion = !!(pedido as PedidoONE & { origenCotizacion?: string }).origenCotizacion
  const productos = await Promise.all(items.map(it =>
    getDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, it.productoId)).then(s => (s.exists() ? s.data() as ProductoONE : null)).catch(() => null)))
  items.forEach((it, i) => {
    const nombre = `${it.productoNombre ?? it.productoId} ${it.presentacion ?? ''}`.trim()
    if (!Number.isInteger(it.qty) || it.qty <= 0) dif.push(`${nombre}: cantidad no válida (${it.qty})`)
    if (it.subtotalCents !== it.unitCents * it.qty) dif.push(`${nombre}: el subtotal no es precio × cantidad`)
    const lote = productos[i]
    if (!lote) { dif.push(`${nombre}: el lote ya no existe en el catálogo`); return }
    if (lote.caficultorId !== it.caficultorId) dif.push(`${nombre}: el lote es de otro caficultor`)
    if (!esCotizacion) {
      const esperado = precioDeFormato(lote, it.presentacion)
      if (esperado !== it.unitCents) dif.push(`${nombre}: ${soles(it.unitCents)} en el pedido, ${soles(esperado)} en el catálogo hoy`)
    }
  })
  const cafs = caficultorIdsDeItems(items)
  const ids = pedido.caficultorIds ?? (pedido.caficultorId ? [pedido.caficultorId] : [])
  if (ids.length !== cafs.length || !cafs.every(c => ids.includes(c))) dif.push('Los caficultores del pedido no calzan con sus productos')
  const subtotal = items.reduce((a, it) => a + it.subtotalCents, 0)
  if (subtotal !== pedido.subtotalCents) dif.push(`Subtotal ${soles(pedido.subtotalCents)} y la suma de productos da ${soles(subtotal)}`)
  const seguro = calcularSeguroCarga(subtotal, pedido.rolComprador === 'buyer_b2b')
  if ((pedido.seguroCargaCents ?? 0) !== seguro) dif.push(`Seguro de carga ${soles(pedido.seguroCargaCents ?? 0)} y debería ser ${soles(seguro)}`)
  // Envío (SHP-03): el costo de cada caficultor contra su configuración de hoy.
  dif.push(...await revisarEnvioPedido(pedido, cafs, productos, soles))
  const total = subtotal + (pedido.deliveryCents ?? 0) + seguro
  if (total !== pedido.totalCents) dif.push(`Total ${soles(pedido.totalCents)} y debería ser ${soles(total)}`)
  // Pago con tarjeta: tiene que haber cargo de Culqi y por el total del pedido.
  if (pedido.metodoPago === 'culqi') {
    if (!pedido.culqiChargeId) dif.push('Pago con tarjeta sin cargo de Culqi registrado')
    else if (pedido.culqiMontoCents !== pedido.totalCents) dif.push(`Se cobraron ${soles(pedido.culqiMontoCents ?? 0)} con tarjeta y el total es ${soles(pedido.totalCents)}`)
  }
  return dif
}

async function revisarEnvioPedido(pedido: PedidoONE, cafs: string[], productos: Array<ProductoONE | null>, soles: (c: number) => string): Promise<string[]> {
  const dif: string[] = []
  const delivery = pedido.deliveryCents ?? 0
  const detalle = (pedido as PedidoONE & { envioDetalle?: Record<string, { tipo: ModoEnvio; agencia?: string; costoCents: number; gratis?: boolean; cotizacionId?: string; destinoUbigeo?: string }> }).envioDetalle
  if (pedido.origenCotizacion) {
    // El envío es el que acordaron las partes en la última ronda.
    const cot = await getDoc(doc(db, ONE_COLLECTIONS.COTIZACIONES, pedido.origenCotizacion))
    const rondas = (cot.data() as CotizacionONE | undefined)?.rondas ?? []
    const acordado = rondas[rondas.length - 1]?.envio?.costoCents ?? 0
    if (delivery !== acordado) dif.push(`Envío ${soles(delivery)} y en la negociación se acordó ${soles(acordado)}`)
    return dif
  }
  if (!detalle) {
    if (delivery !== 0) dif.push(`Envío ${soles(delivery)} sin detalle por caficultor`)
    return dif
  }
  let suma = 0
  for (const cafId of cafs) {
    const d = detalle[cafId]
    if (!d) { dif.push(`Falta el envío del caficultor ${cafId}`); continue }
    suma += d.costoCents ?? 0
    const kgCafe: KgCafe = { tostado: 0, verde: 0 }
    ;(pedido.items ?? []).forEach((it, i) => {
      if (it.caficultorId === cafId) kgCafe[cafeDe(productos[i])] += kgDePresentacion(it.presentacion ?? '', it.qty)
    })
    const kg = kgTotal(kgCafe)
    const cot = d.cotizacionId ? await cotizacionDelPedido(d.cotizacionId, pedido, cafId, kg, d.destinoUbigeo) : null
    if (typeof cot === 'string') dif.push(`Envío de ${cafId}: ${cot}`)
    // La configuración con la que se cotizó: si el caficultor la cambió después, el pedido sigue bien
    const guardada = cot && typeof cot !== 'string' ? cot.logistica : undefined
    const esperado = calcularEnvio(guardada ?? await fetchLogisticaCaficultor(cafId), d.tipo, kgCafe, typeof cot === 'string' ? null : cot, d.agencia)
    // Un envío que no se ofrece se avisa aunque diga S/ 0: nadie lo estaría pagando
    if (d.gratis && esperado.estado !== 'gratis' && esperado.costoCents === d.costoCents && esperado.estado !== 'no_disponible') {
      dif.push(`Envío de ${cafId}: el pedido dice gratis, pero no le toca con ${d.agencia ?? 'esa agencia'}`)
    } else if (esperado.costoCents !== d.costoCents || esperado.estado === 'no_disponible') {
      dif.push(`Envío de ${cafId} (${d.tipo}, ${kg} kg): ${soles(d.costoCents)} en el pedido, ${esperado.estado === 'coordinar' ? 'a coordinar' : esperado.estado === 'recoger' ? 'se paga al recoger' : esperado.estado === 'no_disponible' ? 'no se ofrece para ese peso o destino' : soles(esperado.costoCents)} con su configuración ${guardada ? 'al cotizar' : 'de hoy'}`)
    }
  }
  if (suma !== delivery) dif.push(`Envío ${soles(delivery)} y la suma por caficultor da ${soles(suma)}`)
  return dif
}

/** La cotización que cita el pedido, o el motivo por el que no vale: tiene que ser de ese comprador, caficultor, peso y destino. */
async function cotizacionDelPedido(id: string, pedido: PedidoONE, cafId: string, kg: number, destinoUbigeo?: string): Promise<(CotizacionFlete & { logistica?: LogisticaCaficultorONE }) | string> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.COTIZACIONES_FLETE, id))
  const c = snap.data() as (CotizacionFlete & { logistica?: LogisticaCaficultorONE; compradorId: string; caficultorId: string; venceAt: string }) | undefined
  if (!c) return 'la cotización del envío no existe'
  if (c.compradorId !== pedido.negocioId || c.caficultorId !== cafId || Math.abs(c.kg - kg) > 0.001 || c.destinoUbigeo !== destinoUbigeo) return 'la cotización del envío es de otro pedido'
  const creado = (pedido.createdAt as unknown as { toMillis?: () => number })?.toMillis?.() ?? new Date(pedido.createdAt as string).getTime()
  if (creado > new Date(c.venceAt).getTime()) return 'la cotización del envío ya había vencido'
  return { ...c, id }
}

/** Error de verificarPago cuando los montos no calzan con el catálogo; trae la lista para mostrarla. */
export class MontosDistintosError extends Error {
  constructor(public diferencias: string[]) {
    super('Los montos del pedido no calzan con el catálogo')
    this.name = 'MontosDistintosError'
  }
}

/** El comprador indica quién recoge o recibe, hasta que el caficultor despacha. */
export async function guardarQuienRecoge(pedidoId: string, q: QuienRecogeONE): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    quienRecoge: { nombre: q.nombre.trim(), dni: q.dni, telefono: q.telefono }, updatedAt: serverTimestamp(),
  })
}

export async function verificarPago(pedidoId: string, opciones: { aceptarDiferencias?: boolean } = {}): Promise<void> {
  const pedidoSnap = await getDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId))
  if (pedidoSnap.exists() && !opciones.aceptarDiferencias) {
    const dif = await revisarMontosPedido({ id: pedidoId, ...pedidoSnap.data() } as PedidoONE)
    if (dif.length) throw new MontosDistintosError(dif)
  }
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    pagoStatus: 'verificado',
    updatedAt: serverTimestamp(),
  })
  if (pedidoSnap.exists()) {
    await crearPagoCaficultor({ id: pedidoId, ...pedidoSnap.data() } as PedidoONE)
  }
  void avisarPedido('pago_verificado', pedidoId)
  // Notificar al comprador (best-effort)
  if (pedidoSnap.exists()) {
    const pedido = pedidoSnap.data() as PedidoONE
    const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
    const caficultorNombre = pedido.items?.[0]?.caficultorNombre ?? ''
    fetch(`${_ch}/api/v1/email/send`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template: 'pago_verificado', to: pedido.negocioEmail, data: { compradorNombre: pedido.negocioNombre, pedidoId, caficultorNombre } }),
    }).catch(() => {})
    if (pedido.negocioTelefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: pedido.negocioTelefono, body: `✅ Tu pago del pedido ${pedidoId} fue confirmado. ${caficultorNombre} ya está preparando tu café. 🌱` }),
      }).catch(() => {})
    }
  }
}

export async function verificarPagoGrupo(grupoCheckoutId: string, opciones: { aceptarDiferencias?: boolean } = {}): Promise<void> {
  const pedidos = await fetchPedidosByGrupo(grupoCheckoutId)
  if (!opciones.aceptarDiferencias) {
    const dif = (await Promise.all(pedidos.map(async p => (await revisarMontosPedido(p)).map(d => `${p.id}: ${d}`)))).flat()
    if (dif.length) throw new MontosDistintosError(dif)
  }
  await Promise.all(pedidos.map(async p => {
    await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, p.id), {
      pagoStatus: 'verificado',
      updatedAt: serverTimestamp(),
    })
    await crearPagoCaficultor(p)
    void avisarPedido('pago_verificado', p.id)
  }))
}

export async function rechazarPago(pedidoId: string): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    pagoStatus: 'rechazado',
    updatedAt: serverTimestamp(),
  })
  void avisarPedido('pago_rechazado', pedidoId)
}

export async function rechazarPagoGrupo(grupoCheckoutId: string): Promise<void> {
  const pedidos = await fetchPedidosByGrupo(grupoCheckoutId)
  await Promise.all(pedidos.map(p => updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, p.id), {
    pagoStatus: 'rechazado',
    updatedAt: serverTimestamp(),
  }).then(() => { void avisarPedido('pago_rechazado', p.id) })))
}

export async function updateLogistica(
  pedidoId: string,
  status: PedidoONE['logisticaStatus']
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    logisticaStatus: status,
    updatedAt: serverTimestamp(),
  })
}

export async function despacharAgencia(
  pedidoId: string,
  data: GuiaLista & { fotoDespacho?: string; caficultorId?: string; agencia?: string }
): Promise<void> {
  const base = {
    logisticaStatus: 'en_agencia',
    enAgenciaAt: new Date().toISOString(),
    codigoAgencia: data.codigoAgencia,
    ...(data.agencia ? { agencia: data.agencia } : {}),
    ...(data.fotoDespacho ? { fotoDespacho: data.fotoDespacho } : {}),
    updatedAt: serverTimestamp(),
  }
  if (data.caficultorId) {
    const key = `enviosCaficultor.${data.caficultorId}`
    await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
      ...base,
      [key]: {
        codigoAgencia: data.codigoAgencia,
        ...(data.guia ? { guia: data.guia } : {}),
        ...(data.claveRecojo ? { claveRecojo: data.claveRecojo } : {}),
        ...(data.agencia ? { agencia: data.agencia } : {}),
        ...(data.fotoDespacho ? { fotoDespacho: data.fotoDespacho } : {}),
        logisticaStatus: 'en_agencia',
        enAgenciaAt: base.enAgenciaAt,
      },
    })
  } else {
    await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), base)
  }
  void avisarPedido('despachado', pedidoId, data.caficultorId ? { caficultorId: data.caficultorId } : {})
  // Notificar al comprador (best-effort)
  const pedidoSnap2 = await getDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId))
  if (pedidoSnap2.exists()) {
    const pedido = pedidoSnap2.data() as PedidoONE
    const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
    fetch(`${_ch}/api/v1/email/send`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template: 'pedido_en_agencia', to: pedido.negocioEmail, data: { compradorNombre: pedido.negocioNombre, pedidoId, codigoAgencia: data.codigoAgencia, agencia: data.agencia ?? '' } }),
    }).catch(() => {})
    if (pedido.negocioTelefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: pedido.negocioTelefono, body: `🚚 Tu pedido ${pedidoId} fue despachado${data.agencia ? ` por ${agenciaLabel(data.agencia as PedidoONE['agencia'])}` : ''}. Código de seguimiento: *${data.codigoAgencia}*` }),
      }).catch(() => {})
    }
  }
}

/** Fecha de pago prometida al caficultor si la entrega se da por confirmada ahora (ESC-05). */
function fechaPagoPrometidaDesdeHoy(pedido: PedidoONE): Date {
  const esB2B = pedido.items?.some(i => i.tipoCafe === 'verde' || i.tipoCafe === 'verde_grano' || i.tipoCafe === 'cafe_verde') ?? false
  const ahora = new Date()
  // T_culqi: para Yape/transferencia ya estaba en la cuenta al verificar; usamos createdAt del pedido
  const tCulqi = pedido.createdAt ? new Date(normalizeDate(pedido.createdAt)) : ahora  // createdAt llega como Timestamp de Firestore
  const { tPago } = esB2B
    ? calcularFechaPagoB2B(ahora, ahora, tCulqi)
    : calcularFechaPagoB2C(ahora, tCulqi)
  return tPago
}

export async function confirmarRecepcion(pedidoId: string, enviosCaficultorIds?: string[]): Promise<void> {
  const updates: Record<string, unknown> = {
    logisticaStatus: 'entregado',
    recepcionConfirmada: true,
    escrowStatus: 'RELEASED',
    updatedAt: serverTimestamp(),
  }
  for (const cafId of (enviosCaficultorIds ?? [])) {
    updates[`enviosCaficultor.${cafId}.logisticaStatus`] = 'entregado'
  }
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), updates)
  void avisarPedido('recepcion_confirmada', pedidoId)
  // Plan de pagos (ESC-05): actualizar fechaPagoPrometida con T_conf real
  const pedidoSnap = await getDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId))
  if (pedidoSnap.exists()) {
    const pedido = pedidoSnap.data() as PedidoONE
    const tPago = fechaPagoPrometidaDesdeHoy(pedido)
    // Actualizar el cobro de cada caficultor con la fecha prometida definitiva.
    // Best-effort: si el cobro no existe o ya se liberó, la recepción igual queda confirmada.
    const cafIds = [...caficultoresDelPedido({ ...pedido, id: pedidoId } as PedidoONE).keys()]
    await Promise.allSettled(cafIds.map(cafId =>
      updateDoc(doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, idPagoCaficultor(pedidoId, cafId)), { fechaPagoPrometida: tPago.toISOString() })
    ))
  }
}

export async function confirmarRecepcionCaficultor(
  pedidoId: string,
  caficultorId: string,
  todosEntregados: boolean
): Promise<void> {
  const updates: Record<string, unknown> = {
    [`enviosCaficultor.${caficultorId}.logisticaStatus`]: 'entregado',
    updatedAt: serverTimestamp(),
  }
  if (todosEntregados) {
    updates.logisticaStatus = 'entregado'
    updates.recepcionConfirmada = true
  }
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), updates)
  if (todosEntregados) void avisarPedido('recepcion_confirmada', pedidoId)
}

export async function marcarEnDisputa(pedidoId: string, reclamoId?: string): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    logisticaStatus: 'en_disputa',
    ...(reclamoId ? { disputaId: reclamoId } : {}),
    updatedAt: serverTimestamp(),
  })
  void avisarPedido('disputa_abierta', pedidoId)
}

// ─── USUARIOS ─────────────────────────────────────────────────────────────────

export async function fetchNegocios(): Promise<UsuarioONE[]> {
  const snap = await getDocs(
    query(collection(db, ONE_COLLECTIONS.USUARIOS), where('rol', 'in', ['buyer_b2b', 'buyer_b2c']))
  )
  return snap.docs.map(d => ({ uid: d.id, ...d.data() } as UsuarioONE))
}

export async function fetchNegocio(uid: string): Promise<UsuarioONE | null> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid))
  if (!snap.exists()) return null
  return { uid: snap.id, ...snap.data() } as UsuarioONE
}

export async function fetchMenuNegocio(negocioId: string): Promise<ProductoONE[]> {
  const pedidosSnap = await getDocs(
    query(collection(db, ONE_COLLECTIONS.PEDIDOS), where('negocioId', '==', negocioId))
  )
  const productoIds = new Set(
    pedidosSnap.docs.flatMap(d => (d.data().items as { productoId: string }[]).map(i => i.productoId))
  )
  if (productoIds.size === 0) return []
  const productos: ProductoONE[] = []
  for (const id of productoIds) {
    const snap = await getDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, id))
    if (snap.exists()) {
      const data = snap.data()
      productos.push({ id: snap.id, ...data, createdAt: normalizeDate(data.createdAt), updatedAt: normalizeDate(data.updatedAt) } as ProductoONE)
    }
  }
  return productos
}

export async function updateStock(productoId: string, kgDisponibles: number): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, productoId), {
    kgDisponibles,
    updatedAt: serverTimestamp(),
  })
}

export async function crearProducto(
  data: Omit<ProductoONE, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.PRODUCTOS), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return docRef.id
}

export async function updateProducto(
  productoId: string,
  data: Partial<Omit<ProductoONE, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, productoId), {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

// ─── ESTADO DE LOTES ──────────────────────────────────────────────────────────
// El caficultor pausa y reactiva sus lotes; reactivar no pasa por revisión (INV, "sin re-revisión").
// Pasar de borrador, rechazado o en revisión a la venta solo lo hace el admin (aprobarLote).
// Las reglas de Firestore exigen lo mismo (estadoDelDuenoPermitido / revisionDelAdmin).

/** Pausa o reactiva un lote propio. Un lote sin stock libre vuelve como agotado. */
export async function cambiarEstadoLote(
  producto: Pick<ProductoONE, 'id' | 'kgDisponibles' | 'kgReservados'>,
  accion: 'pausar' | 'reactivar',
): Promise<StatusProductoONE> {
  const libre = (producto.kgDisponibles ?? 0) - (producto.kgReservados ?? 0)
  const status: StatusProductoONE = accion === 'pausar' ? 'pausado' : (libre > 0 ? 'activo' : 'agotado')
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, producto.id), { status, updatedAt: serverTimestamp() })
  return status
}

/** Repone el stock de un lote agotado: con stock libre vuelve a activo (INV-20). */
export async function reponerStockLote(
  producto: Pick<ProductoONE, 'id' | 'kgReservados'>,
  kgDisponibles: number,
): Promise<StatusProductoONE> {
  if (!Number.isFinite(kgDisponibles) || kgDisponibles <= 0) throw new Error('Ingresa los kg disponibles')
  const status: StatusProductoONE = kgDisponibles - (producto.kgReservados ?? 0) > 0 ? 'activo' : 'agotado'
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, producto.id), {
    kgDisponibles, status, updatedAt: serverTimestamp(),
  })
  return status
}

/**
 * Guarda los cambios que el caficultor hizo en su lote. Lee el lote otra vez al guardar: mientras editaba
 * pudieron reservar kg, pedir una muestra o cambiarle el estado.
 */
export async function editarLote(
  original: ProductoONE,
  cambios: Record<string, unknown>,
  destino: 'venta' | 'revision' | 'borrador',
  isDemo = false,
): Promise<Partial<ProductoONE>> {
  const ref = doc(db, ONE_COLLECTIONS.PRODUCTOS, original.id)
  const noEditable = (m: string) => Object.assign(new Error(m), { name: 'LoteNoEditable' })
  const calcular = (hoy: ProductoONE): Partial<ProductoONE> => {
    const status = normalizarStatusLote(hoy.status)
    if (status !== normalizarStatusLote(original.status) && ['en_revision', 'rechazado'].includes(status))
      throw noEditable('El estado de tu lote cambió. Vuelve a abrirlo antes de editar.')
    const kg = Number('kgDisponibles' in cambios ? cambios.kgDisponibles : hoy.kgDisponibles ?? 0)
    const reservados = hoy.kgReservados ?? 0
    if ('kgDisponibles' in cambios) {
      if (hoy.kgDisponibles !== original.kgDisponibles) throw noEditable('El stock cambió mientras editabas. Vuelve a abrir el lote.')
      if (kg < reservados) throw noEditable(`Tienes ${reservados} kg reservados en pedidos. El stock no puede ser menor.`)
    }
    const datos: Record<string, unknown> = { ...cambios }
    if (cambios.muestras) {
      const antes = ((original as { muestras?: Record<string, unknown> }).muestras ?? {})
      const ahora = ((hoy as { muestras?: Record<string, unknown> }).muestras ?? {})
      const nuevas = { ...(cambios.muestras as Record<string, unknown>) }
      // Si no tocó la cantidad, vale la de hoy: pudieron pedirle una muestra
      if (nuevas.stock === antes.stock) delete nuevas.stock
      datos.muestras = { ...ahora, ...nuevas }
    }
    const nuevo = destino === 'borrador' ? 'borrador' : estadoTrasEditar(status, destino === 'revision', kg - reservados)
    if (nuevo !== status) datos.status = nuevo
    return datos as Partial<ProductoONE>
  }
  if (isDemo) return calcular(original)
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw noEditable('Este lote ya no existe.')
    const datos = calcular(snap.data() as ProductoONE)
    tx.update(ref, { ...datos, updatedAt: serverTimestamp() })
    return datos
  })
}

/** Lotes que esperan la revisión del admin (web: en_revision, Android: pending_review). */
export async function fetchLotesEnRevision(): Promise<ProductoONE[]> {
  const snap = await getDocs(query(
    collection(db, ONE_COLLECTIONS.PRODUCTOS),
    where('status', 'in', ['en_revision', 'pending_review', 'PENDING_REVIEW']),
  ))
  return snap.docs
    .map(d => {
      const data = d.data()
      return { id: d.id, ...data, createdAt: normalizeDate(data.createdAt), updatedAt: normalizeDate(data.updatedAt) } as ProductoONE
    })
    .sort((a, b) => String(a.updatedAt ?? '').localeCompare(String(b.updatedAt ?? '')))
}

/** Admin: aprueba un lote en revisión y lo pone a la venta (o agotado si no tiene stock libre). */
export async function aprobarLote(producto: Pick<ProductoONE, 'id' | 'kgDisponibles' | 'kgReservados'>): Promise<StatusProductoONE> {
  const libre = (producto.kgDisponibles ?? 0) - (producto.kgReservados ?? 0)
  const status: StatusProductoONE = libre > 0 ? 'activo' : 'agotado'
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, producto.id), {
    status,
    rejectionReason: deleteField(),
    revisadoAt: new Date().toISOString(),
    revisadoPor: auth.currentUser?.email ?? '',
    updatedAt: serverTimestamp(),
  })
  return status
}

/** Admin: rechaza un lote en revisión con el motivo que verá el caficultor. */
export async function rechazarLote(productoId: string, motivo: string): Promise<void> {
  const texto = motivo.trim()
  if (!texto) throw new Error('Escribe el motivo del rechazo')
  await updateDoc(doc(db, ONE_COLLECTIONS.PRODUCTOS, productoId), {
    status: 'rechazado',
    rejectionReason: texto,
    revisadoAt: new Date().toISOString(),
    revisadoPor: auth.currentUser?.email ?? '',
    updatedAt: serverTimestamp(),
  })
}

export async function crearUsuario(
  uid: string,
  data: CreateUsuarioInput
): Promise<void> {
  await setDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    ...data,
    createdAt: serverTimestamp(),
  })
}

export async function fetchUsuario(uid: string): Promise<UsuarioONE> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid))
  if (!snap.exists()) throw new Error(`Usuario ${uid} no encontrado`)
  return { uid: snap.id, ...snap.data() } as UsuarioONE
}

export async function updateUsuario(
  uid: string,
  data: Partial<UsuarioONE>
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

export async function updateDireccionesNegocio(
  uid: string,
  direcciones: DireccionEnvioONE[]
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'negocio.direcciones': direcciones,
    updatedAt: serverTimestamp(),
  })
}

export async function toggleFavoritoConsumidor(uid: string, productoId: string, agregar: boolean): Promise<void> {
  const { arrayUnion, arrayRemove } = await import('firebase/firestore')
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'consumidor.favoritosIds': agregar ? arrayUnion(productoId) : arrayRemove(productoId),
    updatedAt: serverTimestamp(),
  })
}

export async function updateCaficultor(
  caficultorId: string,
  data: Partial<UsuarioONE['caficultor']>
): Promise<void> {
  // Los datos del caficultor ahora viven en one_usuarios sub-doc caficultor
  const updates: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data ?? {})) {
    updates[`caficultor.${key}`] = value
  }
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, caficultorId), updates)
}

// ─── KITS ─────────────────────────────────────────────────────────────────────

const PLACEHOLDER_PDF = 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1/tunaywasi/placeholder-kit.pdf'

export async function generarKit(
  pedidoId: string,
  nombreLocal: string,
  negocioId: string,
  productos: KitIdentidadONE['productos'],
  caficultorId?: string
): Promise<string> {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const qrUrl = caficultorId ? `${origin}/caficultor/${caficultorId}?qr=1` : undefined

  const kitData: Omit<KitIdentidadONE, 'id'> = {
    pedidoId,
    negocioId,
    nombreLocal,
    productos,
    menuPdfUrl: PLACEHOLDER_PDF,
    fichasUrl: PLACEHOLDER_PDF,
    qrUrl,
    instagramPackUrl: PLACEHOLDER_PDF,
    createdAt: new Date().toISOString(),
  }

  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.KITS), {
    ...kitData,
    createdAt: serverTimestamp(),
  })

  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId), {
    kitGenerado: true,
    kitId: docRef.id,
    updatedAt: serverTimestamp(),
  })

  return docRef.id
}

export async function fetchKit(kitId: string): Promise<KitIdentidadONE> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.KITS, kitId))
  if (!snap.exists()) throw new Error(`Kit ${kitId} no encontrado`)
  const data = snap.data()
  return {
    id: snap.id,
    ...data,
    createdAt: normalizeDate(data.createdAt),
  } as KitIdentidadONE
}

export async function fetchKitByPedido(
  pedidoId: string
): Promise<KitIdentidadONE | null> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.KITS),
      where('pedidoId', '==', pedidoId)
    )
  )
  if (snap.empty) return null
  const d = snap.docs[0]
  const data = d.data()
  return {
    id: d.id,
    ...data,
    createdAt: normalizeDate(data.createdAt),
  } as KitIdentidadONE
}

export async function actualizarUrlsKit(
  kitId: string,
  urls: Partial<Pick<KitIdentidadONE, 'menuPdfUrl' | 'fichasUrl' | 'qrUrl' | 'instagramPackUrl'>>
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.KITS, kitId), urls)
}

// ─── SOLICITUD CAFICULTOR (sin auth) ─────────────────────────────────────────

export interface SolicitudCaficultorInput {
  nombre: string
  region: string
  distrito: string
  altitudMsnm: number
  variedadPrincipal: string
  kgDisponibles: number
  email: string
  telefono: string
  fotoUrl?: string
}

export async function enviarSolicitudCaficultor(
  data: SolicitudCaficultorInput
): Promise<string> {
  const docRef = await addDoc(collection(db, 'one_solicitudes_caficultor'), {
    ...data,
    activo: false,
    solicitudPendiente: true,
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

// ─── CALIFICACIONES ──────────────────────────────────────────────────────────

export async function crearCalificacionCaficultor(
  input: CreateCalificacionCaficultorInput
): Promise<string> {
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.CALIFICACIONES_CAFICULTOR), {
    ...input,
    createdAt: serverTimestamp(),
  })

  await updateDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, input.pedidoId), {
    calificado: true,
    calificacionId: docRef.id,
    updatedAt: serverTimestamp(),
  })

  // El puntaje del caficultor (caficultor.scoreConfianza) lo recalcula la Lambda avisos-pedido:
  // las reglas no dejan que el comprador escriba en one_usuarios del caficultor.
  void avisarPedido('calificacion_creada', input.pedidoId)

  return docRef.id
}

export async function fetchCalificacionesByCaficultor(
  caficultorId: string
): Promise<CalificacionCaficultor[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.CALIFICACIONES_CAFICULTOR),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data(), createdAt: normalizeDate(d.data().createdAt) } as CalificacionCaficultor))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

export async function crearCalificacionCafeteria(
  input: CreateCalificacionCafeteriaInput
): Promise<string> {
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.CALIFICACIONES_CAFETERIA), {
    ...input,
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

export async function fetchCalificacionesCafeteria(
  caficultorId: string
): Promise<CalificacionCafeteria[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.CALIFICACIONES_CAFETERIA),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data(), createdAt: normalizeDate(d.data().createdAt) } as CalificacionCafeteria))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
}

// ─── Menús ────────────────────────────────────────────────────────────────────

export async function fetchMenuActivo(negocioId: string): Promise<MenuONE | null> {
  const menus = await fetchMenusByNegocio(negocioId)
  return menus.find((m) => m.activo) ?? null
}

export async function fetchMenusByNegocio(negocioId: string): Promise<MenuONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.MENUS),
      where('negocioId', '==', negocioId),
    )
  )
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...d.data(),
      createdAt: normalizeDate(d.data().createdAt),
      updatedAt: normalizeDate(d.data().updatedAt),
    } as MenuONE))
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))
}

export async function createMenu(input: CreateMenuInput): Promise<string> {
  const qrUrl = `${window.location.origin}/negocio/${input.negocioId}?menu=`
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.MENUS), {
    negocioId: input.negocioId,
    nombre: input.nombre,
    descripcion: input.descripcion ?? null,
    cafesIds: input.cafesIds,
    activo: false,
    qrUrl: qrUrl + 'PLACEHOLDER',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  await updateDoc(docRef, { qrUrl: qrUrl + docRef.id })
  return docRef.id
}

export async function updateMenu(
  menuId: string,
  data: Partial<Omit<MenuONE, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.MENUS, menuId), {
    ...data,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteMenu(menuId: string): Promise<void> {
  await deleteDoc(doc(db, ONE_COLLECTIONS.MENUS, menuId))
}

export async function setMenuActivo(negocioId: string, menuId: string): Promise<void> {
  const menus = await fetchMenusByNegocio(negocioId)
  await Promise.all(
    menus.map((m) =>
      updateDoc(doc(db, ONE_COLLECTIONS.MENUS, m.id), {
        activo: m.id === menuId,
        updatedAt: serverTimestamp(),
      })
    )
  )
}

// ─── CHAT / MENSAJES ─────────────────────────────────────────────────────────

export async function sendMensaje(input: SendMensajeInput): Promise<string> {
  const docRef = await addDoc(collection(db, ONE_COLLECTIONS.MENSAJES), {
    pedidoId: input.pedidoId,
    ...(input.caficultorId ? { caficultorId: input.caficultorId } : {}),
    autorId: input.autorId,
    autorNombre: input.autorNombre,
    autorRol: input.autorRol,
    texto: input.texto,
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
    tipo: input.tipo ?? (input.imageUrl ? 'imagen' : 'texto'),
    createdAt: serverTimestamp(),
  })
  // El mensaje de seguimiento ya tiene su propio aviso ('despachado')
  if (input.tipo !== 'tracking') void avisarPedido('mensaje_nuevo', input.pedidoId, { mensajeId: docRef.id })
  return docRef.id
}

export async function fetchMensajesByPedido(pedidoId: string, caficultorId?: string): Promise<MensajePedidoONE[]> {
  const constraints = [where('pedidoId', '==', pedidoId)]
  if (caficultorId) constraints.push(where('caficultorId', '==', caficultorId))
  const snap = await getDocs(query(collection(db, ONE_COLLECTIONS.MENSAJES), ...constraints))
  return snap.docs
    .map((d) => ({
      id: d.id,
      ...d.data(),
      createdAt: normalizeDate(d.data().createdAt),
    } as MensajePedidoONE))
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))
}

// ─── LOGÍSTICA CAFICULTOR ────────────────────────────────────────────────────

export async function fetchUbigeos(): Promise<UbigeoONE[]> {
  const snap = await getDocs(collection(db, ONE_COLLECTIONS.UBIGEOS))
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as UbigeoONE))
}

/** Agencias de un distrito (id = código INEI). Vacío si no hay ninguna registrada; lanza si no se pudo leer. */
export async function fetchAgenciasDistrito(codigoInei: string): Promise<AgenciaLogisticaONE[]> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.UBIGEOS, codigoInei))
  return (snap.data() as UbigeoONE | undefined)?.agencias ?? []
}

/** Distritos con agencias de un departamento (primeros 2 dígitos del código INEI). */
export async function fetchDistritosConAgencias(codigoDepto: string): Promise<UbigeoONE[]> {
  const snap = await getDocs(query(collection(db, ONE_COLLECTIONS.UBIGEOS),
    where(documentId(), '>=', `${codigoDepto}0000`), where(documentId(), '<=', `${codigoDepto}9999`)))
  return snap.docs.map(d => ({ ...d.data(), id: d.id }) as UbigeoONE).filter(u => u.agencias?.length)
}

export async function fetchLogisticaCaficultor(caficultorId: string): Promise<LogisticaCaficultorONE | null> {
  // Primero la copia pública (one_logistica): el comprador no puede leer el perfil de un caficultor
  // con KYC o habilitación de tostado (regla get de one_usuarios). Si no existe, el perfil.
  try {
    const pub = await getDoc(doc(db, ONE_COLLECTIONS.LOGISTICA, caficultorId))
    if (pub.exists() && pub.data()?.ubigeo) {
      const { caficultorId: _id, updatedAt: _u, ...logistica } = pub.data() as Record<string, unknown>
      return logistica as unknown as LogisticaCaficultorONE
    }
  } catch {
    // reglas sin desplegar o sin red: probar el perfil
  }
  try {
    const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, caficultorId))
    if (!snap.exists()) return null
    const data = snap.data()
    // Soporte para estructura nueva (caficultor.logistica) y legacy (caficultor.direccion)
    const logistica = data?.caficultor?.logistica ?? data?.caficultor?.direccion ?? null
    if (!logistica?.ubigeo) return null
    // Merge con campos sueltos en caficultor raíz (legacy: campos guardados antes de la estructura logistica)
    const caf = data?.caficultor ?? {}
    return {
      ...(caf.tarifaFijaAgenciaSoles !== undefined && { tarifaFijaAgenciaSoles: caf.tarifaFijaAgenciaSoles }),
      ...(caf.tarifaFijaDomicilioSoles !== undefined && { tarifaFijaDomicilioSoles: caf.tarifaFijaDomicilioSoles }),
      ...logistica,  // logistica gana sobre legacy si tiene el campo
    } as LogisticaCaficultorONE
  } catch {
    return null
  }
}

export async function saveLogisticaCaficultor(input: SaveLogisticaInput): Promise<void> {
  const origenTexto = `${input.distrito}, ${input.provincia}, ${input.departamento}`
  const logistica: Record<string, unknown> = {
    ubigeo: input.ubigeo,
    departamento: input.departamento,
    provincia: input.provincia,
    distrito: input.distrito,
    origenTexto,
    agencias: input.agencias,
    agenciasMap: input.agenciasMap,
    agenciasActivas: input.agenciasActivas,
    agenciasPermiteDomicilio: input.agenciasPermiteDomicilio,
    ...(input.agenciasDetalle && { agenciasDetalle: input.agenciasDetalle }),
    ...(input.gratisTostadoActivo !== undefined && { gratisTostadoActivo: input.gratisTostadoActivo }),
    ...(input.gratisTostadoKg !== undefined && { gratisTostadoKg: input.gratisTostadoKg }),
    ...(input.gratisVerdeActivo !== undefined && { gratisVerdeActivo: input.gratisVerdeActivo }),
    ...(input.gratisVerdeKg !== undefined && { gratisVerdeKg: input.gratisVerdeKg }),
    ...(input.gratisAgenciaActivo !== undefined && { gratisAgenciaActivo: input.gratisAgenciaActivo }),
    ...(input.gratisAgenciaKg !== undefined && { gratisAgenciaKg: input.gratisAgenciaKg }),
    ...(input.gratisDomicilioActivo !== undefined && { gratisDomicilioActivo: input.gratisDomicilioActivo }),
    ...(input.gratisDomicilioKg !== undefined && { gratisDomicilioKg: input.gratisDomicilioKg }),
    ...(input.tarifaFijaAgenciaSoles !== undefined && { tarifaFijaAgenciaSoles: input.tarifaFijaAgenciaSoles }),
    ...(input.tarifaFijaDomicilioSoles !== undefined && { tarifaFijaDomicilioSoles: input.tarifaFijaDomicilioSoles }),
  }
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, input.caficultorId), { 'caficultor.logistica': logistica })
  // Copia pública para que los compradores vean el envío gratis. Si falla no bloquea el guardado.
  try {
    const publica: Record<string, unknown> = { caficultorId: input.caficultorId, updatedAt: serverTimestamp() }
    for (const k of CAMPOS_LOGISTICA_PUBLICA) if (logistica[k] !== undefined) publica[k] = logistica[k]
    await setDoc(doc(db, ONE_COLLECTIONS.LOGISTICA, input.caficultorId), publica)
  } catch (e) {
    console.warn('No se pudo guardar la copia pública del envío (one_logistica)', e)
  }
}

// ─── CUENTAS B2B ─────────────────────────────────────────────────────────────

export async function registrarEmpresaB2B(uid: string, empresa: EmpresaB2B): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    empresa: { ...empresa, solicitudAt: new Date().toISOString() },
  })
}

/**
 * Empresa registrada desde Inicio. Con updateDoc: setDoc no interpreta 'empresa.ruc' como ruta y guardaba
 * un campo suelto con ese nombre. `estadoAprobacion` solo se pone si aún no existe (lo exigen las reglas).
 */
export async function guardarEmpresaB2B(
  uid: string,
  datos: { ruc: string; razonSocial: string; dirFiscal?: string; razonSocialManual?: boolean },
): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.USUARIOS, uid)
  const actual = (await getDoc(ref)).data()?.empresa as Partial<EmpresaB2B> | undefined
  await guardarConDocumentos(uid, { ruc: datos.ruc }, {
    'empresa.ruc': datos.ruc,
    'empresa.razonSocial': datos.razonSocial,
    ...(datos.razonSocialManual === undefined ? {} : { 'empresa.razonSocialManual': datos.razonSocialManual }),
    ...(datos.dirFiscal ? { 'empresa.dirFiscal': datos.dirFiscal } : {}),
    'empresa.solicitudAt': new Date().toISOString(),
    ...(actual?.estadoAprobacion ? {} : { 'empresa.estadoAprobacion': 'PENDING_APPROVAL' }),
  })
}

/**
 * B2B-06: datos de la empresa que el comprador envía con su primer pedido. Solo los guarda: la
 * validación (SUNAT + Ficha RUC) y la aprobación las hace el job nocturno `scripts/activacion-b2b`.
 * `estadoAprobacion` solo se pone si aún no existe (las reglas no dejan al dueño cambiarlo).
 */
export async function guardarEmpresaParaValidacion(
  uid: string,
  datos: { ruc: string; razonSocial: string; fichaRucUrl: string; dirFiscal?: string; encargado?: EncargadoCompraB2B; razonSocialManual?: boolean },
): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.USUARIOS, uid)
  const actual = (await getDoc(ref)).data()?.empresa as Partial<EmpresaB2B> | undefined
  await guardarConDocumentos(uid, { ruc: datos.ruc }, {
    'empresa.ruc': datos.ruc,
    'empresa.razonSocial': datos.razonSocial,
    'empresa.fichaRucUrl': datos.fichaRucUrl,
    ...(datos.dirFiscal ? { 'empresa.dirFiscal': datos.dirFiscal } : {}),
    ...(datos.encargado ? { 'empresa.encargado': datos.encargado } : {}),
    ...(datos.razonSocialManual === undefined ? {} : { 'empresa.razonSocialManual': datos.razonSocialManual }),
    'empresa.solicitudAt': new Date().toISOString(),
    ...(actual?.estadoAprobacion ? {} : { 'empresa.estadoAprobacion': 'PENDING_APPROVAL' }),
  })
}

export async function guardarBancoB2B(uid: string, cuenta: Omit<CuentaBancariaB2B, 'guardadoAt'>): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'empresa.cuentaBancaria': { ...cuenta, guardadoAt: new Date().toISOString() },
  })
}

export async function subirDocB2B(
  uid: string,
  campo: keyof DocsB2B,
  archivo: File,
): Promise<string> {
  // Poder notarial y contrato llevan datos personales: van a Storage privado (dueño + admin)
  const url = await subirArchivoPrivado(archivo, 'empresa', uid)
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    [`empresa.docs.${campo}`]: url,
  })
  return url
}

export async function marcarDocsEnviadosB2B(uid: string): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'empresa.docs.enviadoAt': new Date().toISOString(),
    'empresa.estadoAprobacion': 'PENDING_APPROVAL',
  })
}

/** La empresa acepta el contrato de comprador vigente. Las reglas exigen la hora del servidor y no dejan cambiar la firma. */
export async function firmarContratoB2B(uid: string, empresa: Pick<EmpresaB2B, 'ruc' | 'razonSocial'>, f: FirmanteContrato): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'empresa.contrato': {
      version: CONTRATO_VERSION, nombre: f.nombre.trim().replace(/\s+/g, ' '), dni: f.dni, cargo: f.cargo,
      ruc: empresa.ruc, razonSocial: empresa.razonSocial, firmadoAt: serverTimestamp(),
    },
  })
}

export async function fetchSolicitudesB2B(estado?: EmpresaB2B['estadoAprobacion']): Promise<SolicitudB2B[]> {
  const q = estado
    ? query(collection(db, ONE_COLLECTIONS.USUARIOS), where('empresa.estadoAprobacion', '==', estado))
    : query(collection(db, ONE_COLLECTIONS.USUARIOS), where('empresa', '!=', null))
  const snap = await getDocs(q)
  return snap.docs
    .map(d => {
      const data = d.data()
      if (!data.empresa) return null
      return {
        uid: d.id,
        nombre: data.nombre ?? '',
        email: data.email ?? '',
        telefono: data.telefono,
        empresa: data.empresa as EmpresaB2B,
        createdAt: normalizeDate(data.createdAt),
      } as SolicitudB2B
    })
    .filter((s): s is SolicitudB2B => s !== null)
}

/** Horas que tiene el comprador para pagar el pedido en validación una vez aprobada su empresa (igual que el job). */
export const HORAS_PARA_PAGAR_B2B = 48
export const MOTIVO_RECHAZO_B2B_MINIMO = 10

/**
 * B2B-08: el admin decide desde el panel. En una sola operación deja su revisión en
 * one_b2b_revisiones, cambia el estado de la empresa y mueve sus pedidos en validación,
 * igual que el job nocturno. Las reglas solo aceptan esta escritura junto con la revisión.
 */
async function decidirSolicitudB2B(
  uid: string,
  admin: { uid: string; email: string },
  resultado: 'APROBADO' | 'RECHAZADO',
  motivo = '',
): Promise<void> {
  const mensaje = motivo.trim()
  if (resultado === 'RECHAZADO' && mensaje.length < MOTIVO_RECHAZO_B2B_MINIMO) {
    throw new Error(`Escribe el motivo del rechazo (mínimo ${MOTIVO_RECHAZO_B2B_MINIMO} caracteres).`)
  }
  const pedidos = await getDocs(query(collection(db, ONE_COLLECTIONS.PEDIDOS),
    where('negocioId', '==', uid), where('validacionB2b', '==', 'PENDIENTE_VALIDACION')))
  const revision = doc(collection(db, 'one_b2b_revisiones'))
  const ahora = new Date().toISOString()
  const lote = writeBatch(db)
  lote.set(revision, {
    uid,
    origen: 'ADMIN',
    resultado,
    mensaje,
    pedidos: pedidos.docs.map(p => p.id),
    adminUid: admin.uid,
    adminEmail: admin.email,
    fecha: serverTimestamp(),
  })
  lote.update(doc(db, ONE_COLLECTIONS.USUARIOS, uid), {
    'empresa.estadoAprobacion': resultado === 'APROBADO' ? 'APPROVED' : 'REJECTED',
    'empresa.aprobadoPor': admin.uid,
    'empresa.aprobadoAt': ahora,
    'empresa.motivoRechazo': resultado === 'APROBADO' ? deleteField() : mensaje,
    'empresa.revisionId': revision.id,
    updatedAt: serverTimestamp(),
  })
  for (const p of pedidos.docs) {
    lote.update(p.ref, resultado === 'APROBADO'
      ? { validacionB2b: 'APROBADA', expiresAt: new Date(Date.now() + HORAS_PARA_PAGAR_B2B * 3600_000).toISOString(), updatedAt: serverTimestamp() }
      : { validacionB2b: 'RECHAZADA', updatedAt: serverTimestamp() })
  }
  await lote.commit()
}

export async function aprobarSolicitudB2B(uid: string, admin: { uid: string; email: string }): Promise<void> {
  await decidirSolicitudB2B(uid, admin, 'APROBADO')
  // Notificar al comprador B2B (best-effort)
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid)).catch(() => null)
  if (snap?.exists()) {
    const usuario = snap.data() as UsuarioONE
    const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
    if (usuario.email) {
      fetch(`${_ch}/api/v1/email/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'resultado_b2b', to: usuario.email, data: { nombre: usuario.nombre, razonSocial: usuario.empresa?.razonSocial ?? '', aprobado: 'true' } }) }).catch(() => {})
    }
    if (usuario.telefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: usuario.telefono, body: `✅ ¡Tu cuenta B2B de ${usuario.empresa?.razonSocial ?? 'tu empresa'} fue aprobada en TunayWasi! Ya puedes hacer pedidos mayoristas.` }) }).catch(() => {})
    }
  }
}

export async function rechazarSolicitudB2B(uid: string, admin: { uid: string; email: string }, motivo: string): Promise<void> {
  await decidirSolicitudB2B(uid, admin, 'RECHAZADO', motivo)
  // Notificar al comprador B2B (best-effort)
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid)).catch(() => null)
  if (snap?.exists()) {
    const usuario = snap.data() as UsuarioONE
    const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
    if (usuario.email) {
      fetch(`${_ch}/api/v1/email/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'resultado_b2b', to: usuario.email, data: { nombre: usuario.nombre, razonSocial: usuario.empresa?.razonSocial ?? '', aprobado: 'false', motivo } }) }).catch(() => {})
    }
    if (usuario.telefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: usuario.telefono, body: `Tu solicitud B2B para ${usuario.empresa?.razonSocial ?? 'tu empresa'} no pudo ser aprobada. Motivo: ${motivo}` }) }).catch(() => {})
    }
  }
}

// ─── COTIZACIONES B2B ─────────────────────────────────────────────────────────

/** OFR-02: plazo para responder una oferta. */
function plazoRespuesta(): string {
  return new Date(Date.now() + HORAS_RESPUESTA * 60 * 60 * 1000).toISOString()
}

/** ORD-03: B2B orders expire in 72 h (3 days) after payment window opens */
function expiraAtB2BPedido(): string {
  return new Date(Date.now() + HORAS_PAGO * 60 * 60 * 1000).toISOString()
}

export async function createCotizacion(input: CreateCotizacionInput): Promise<string> {
  const now = new Date().toISOString()
  const ronda1 = {
    ronda: 1,
    autorRol: 'buyer_b2b',
    kgSolicitados: input.kgSolicitados,
    precioOfertadoCents: input.precioOfertadoCents,
    plazoEntrega: input.plazoEntrega,
    mensaje: input.mensaje ?? '',
    ...(input.envio ? { envio: input.envio } : {}),
    ...(input.metodoPago ? { metodoPago: input.metodoPago } : {}),
    createdAt: now,
  }
  const payload = {
    productoId: input.productoId,
    productoNombre: input.productoNombre,
    caficultorId: input.caficultorId,
    caficultorNombre: input.caficultorNombre,
    negocioId: input.negocioId,
    negocioNombre: input.negocioNombre,
    negocioRazonSocial: input.negocioRazonSocial ?? '',
    ...(input.negocioRuc ? { negocioRuc: input.negocioRuc } : {}),
    estado: 'ENVIADA',
    rondas: [ronda1],
    rondaActual: 1,
    ...(input.precioListaCents ? { precioListaCents: input.precioListaCents } : {}),
    ...(input.muestra ? { muestraId: input.muestra.id } : {}),
    expiraAt: plazoRespuesta(),
    createdAt: now,
    updatedAt: now,
  }
  console.debug('[Cotizacion] Intentando crear cotización en Firestore:', {
    negocioId: payload.negocioId,
    productoId: payload.productoId,
    collection: ONE_COLLECTIONS.COTIZACIONES,
  })
  try {
    const ref = doc(collection(db, ONE_COLLECTIONS.COTIZACIONES))
    const lote = writeBatch(db)
    lote.set(ref, payload)
    // MUE-08: la muestra catada queda cerrada con su primera oferta; las siguientes se suman a la misma muestra.
    if (input.muestra?.estado === 'catada') {
      lote.update(refMuestra(input.muestra.id), { estado: 'ofertada', ofertaId: ref.id, fechaCierre: now, updatedAt: now })
    }
    await lote.commit()
    console.debug('[Cotizacion] Cotización creada con ID:', ref.id)
    return ref.id
  } catch (err) {
    console.error('[Cotizacion] Error en Firestore addDoc:', err)
    throw err
  }
}

export async function fetchCotizacionesNegocio(negocioId: string): Promise<CotizacionONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.COTIZACIONES),
      where('negocioId', '==', negocioId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as CotizacionONE))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}

export async function fetchCotizacionesCaficultor(caficultorId: string): Promise<CotizacionONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.COTIZACIONES),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as CotizacionONE))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}

/** Responde una oferta. Al aceptar devuelve el id del pedido creado. */
export async function responderCotizacion(input: ResponderCotizacionInput): Promise<string | undefined> {
  const ref = doc(db, ONE_COLLECTIONS.COTIZACIONES, input.cotizacionId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('Cotización no encontrada')
  const cot = snap.data() as CotizacionONE
  if (estaVencida(cot)) throw new Error('La oferta venció sin respuesta')
  if (!estaAbierta(cot)) throw new Error('Esta negociación ya está cerrada')

  // createPedidoFromCotizacion marca la cotización y crea el pedido en la misma escritura.
  if (input.accion === 'aceptar') return createPedidoFromCotizacion(input.cotizacionId)
  if (input.accion === 'rechazar') {
    await updateDoc(ref, { estado: 'RECHAZADA', updatedAt: new Date().toISOString(), expiraAt: null })
    return
  }

  // contraofertar
  const rondaSig = cot.rondaActual + 1
  if (rondaSig > MAX_RONDAS) throw new Error(`Máximo ${MAX_RONDAS} rondas de negociación`)
  const previa = cot.rondas[cot.rondas.length - 1]
  const kg = input.kgSolicitados ?? previa.kgSolicitados
  const precio = input.precioOfertadoCents ?? previa.precioOfertadoCents
  const envio = input.envio ?? (previa.envio
    ? ponerEnvio(previa.envio, await fetchLogisticaCaficultor(cot.caficultorId), kg, precio, cot.precioListaCents ?? 0, previa)
    : undefined)
  const metodoPago = input.metodoPago ?? previa.metodoPago
  const nuevaRonda = {
    ronda: rondaSig,
    autorRol: input.autorRol,
    kgSolicitados: kg,
    precioOfertadoCents: precio,
    plazoEntrega: input.plazoEntrega ?? previa.plazoEntrega,
    mensaje: input.mensaje ?? '',
    ...(envio ? { envio } : {}),
    ...(metodoPago ? { metodoPago } : {}),
    createdAt: new Date().toISOString(),
  }
  await updateDoc(ref, {
    estado: input.autorRol === 'buyer_b2b' ? 'CONTRAOFERTA' : 'RESPONDIDA',
    rondas: [...cot.rondas, nuevaRonda],
    rondaActual: rondaSig,
    expiraAt: plazoRespuesta(),
    updatedAt: new Date().toISOString(),
  })
}

// Crea un pedido a partir de una cotización ACEPTADA usando una batch write atómica.
// Retorna el pedidoId generado.
export async function createPedidoFromCotizacion(cotizacionId: string): Promise<string> {
  const cotRef = doc(db, ONE_COLLECTIONS.COTIZACIONES, cotizacionId)
  const cotSnap = await getDoc(cotRef)
  if (!cotSnap.exists()) throw new Error(`Cotización ${cotizacionId} no encontrada`)
  const cot = cotSnap.data() as CotizacionONE

  // Precio acordado = última ronda de negociación
  const ultimaRonda = cot.rondas[cot.rondas.length - 1]
  const kgSolicitados = ultimaRonda.kgSolicitados
  const precioKgCents = ultimaRonda.precioOfertadoCents
  const subtotalCents = Math.round(precioKgCents * kgSolicitados)
  // Pedido B2B: lleva seguro de carga desde el umbral, igual que en el checkout (SEG-02/03).
  const seguroCargaCents = calcularSeguroCarga(subtotalCents, true)
  // Envío acordado en la última ronda: lo paga el negocio junto con el pedido.
  const envio = ultimaRonda.envio
  const deliveryCents = envio?.costoCents ?? 0
  const totalCents = subtotalCents + deliveryCents + seguroCargaCents
  // A domicilio la lleva la agencia que configuró el caficultor: queda en el pedido para que sepa por dónde enviar
  const porDomicilio = envio?.modo === 'domicilio' ? agenciaDomicilio(await fetchLogisticaCaficultor(cot.caficultorId).catch(() => null)) : undefined
  const agenciaEnvio = porDomicilio?.id ?? envio?.agenciaId
  const agenciaNombre = porDomicilio?.nombre ?? envio?.agenciaNombre

  const pedidoId = generarIdPedido()
  const now = new Date().toISOString()

  const pedido = {
    id: pedidoId,
    negocioId: cot.negocioId,
    negocioNombre: cot.negocioNombre,
    negocioEmail: '',
    negocioTelefono: '',
    ...(cot.negocioRazonSocial ? { negocioRazonSocial: cot.negocioRazonSocial } : {}),
    nombreLocal: cot.negocioNombre,
    distritoLocal: '',
    caficultorId: cot.caficultorId,
    items: [
      {
        productoId: cot.productoId,
        productoNombre: cot.productoNombre,
        caficultorId: cot.caficultorId,
        caficultorNombre: cot.caficultorNombre,
        presentacion: `${kgSolicitados}kg` as FormatoONE,
        qty: 1,
        unitCents: subtotalCents,
        subtotalCents,
      },
    ],
    caficultorIds: [cot.caficultorId],
    subtotalCents,
    deliveryCents,
    totalCents,
    ...(envio ? {
      envioDetalle: {
        [cot.caficultorId]: {
          tipo: envio.modo, ...(agenciaEnvio ? { agencia: agenciaEnvio } : {}), ...(agenciaNombre ? { agenciaNombre } : {}),
          costoCents: envio.costoCents, gratis: envio.estado === 'gratis',
          ...(seRecogeYPaga(envio) ? { pagoAlRecoger: true } : {}),
        },
      },
      ...(envio.direccion ? { direccionEntrega: envio.direccion } : {}),
      notasEntrega: `Despacho: ${ultimaRonda.plazoEntrega}`,
    } : {}),
    ...(seguroCargaCents > 0 ? {
      seguroCargaCents,
      seguroCarga: { pct: ONE_CONFIG.SEGURO_CARGA_PCT, montoCents: seguroCargaCents, estado: 'PENDIENTE' as const },
    } : {}),
    metodoPago: ultimaRonda.metodoPago ?? 'transferencia',
    pagoStatus: 'pendiente' as const,
    logisticaStatus: 'preparando' as const,
    estado: 'confirmado',
    origenCotizacion: cotizacionId,
    // ORD-03: B2B orders expire in 72 h (3 days) — not 24h like B2C
    expiraAt: expiraAtB2BPedido(),
    // B2B-05 / TRIB-02: fiscal fields forwarded from cotización
    rolComprador: 'buyer_b2b',
    ...(cot.negocioRuc ? { rucEmpresa: cot.negocioRuc } : {}),
    ...(cot.negocioRazonSocial ? { razonSocialEmpresa: cot.negocioRazonSocial } : {}),
    // buyer_b2b always receives factura per TRIB-02
    tipoComprobante: 'factura',
    payment: { status: 'RETAINED' },
    kitGenerado: false,
    calificado: false,
    recepcionConfirmada: false,
    esKitProveedor: false,
    isReposicion: false,
    createdAt: now,
    updatedAt: now,
  }

  const batch = writeBatch(db)

  const pedidoRef = doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId)
  batch.set(pedidoRef, pedido)

  batch.update(cotRef, {
    estado: 'ACEPTADA',
    pedidoId,
    expiraAt: null,
    updatedAt: now,
  })

  await batch.commit()
  void avisarPedido('pedido_creado', pedidoId)

  return pedidoId
}

// ─── PAGOS CAFICULTOR ─────────────────────────────────────────────────────────

export async function fetchPagosByCaficultor(caficultorId: string): Promise<PagoCaficultorONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as PagoCaficultorONE))
    .sort((a, b) => ((b as any).createdAt ?? '').localeCompare((a as any).createdAt ?? ''))
}

export class SinCciError extends Error {
  constructor() { super('El caficultor no tiene un CCI válido registrado. Pídele que lo añada en Cobros.') }
}

/**
 * ESC-06: solo se liquida al CCI propio que el caficultor tenga registrado en este momento.
 * Sin la constancia de la transferencia no se libera: el caficultor la ve en Mis cobros.
 */
export async function liberarPago(
  pagoId: string,
  adminUid: string,
  metodoPago: string,
  numeroComprobante: string | undefined,
  constancia: { url: string; numeroOperacion?: string },
): Promise<void> {
  if (!constancia?.url) throw new Error('Adjunta la constancia de la transferencia antes de liberar el pago.')
  const ref = doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, pagoId)
  const pagoSnap = await getDoc(ref)
  const caficultorId = pagoSnap.data()?.caficultorId as string | undefined
  const perfil = caficultorId ? (await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, caficultorId))).data() as UsuarioONE | undefined : undefined
  const cuentaDestino = normalizarCci(perfil?.caficultor?.cci ?? '')
  if (!esCciValido(cuentaDestino)) throw new SinCciError()
  // Seguro de carga (SEG-05): se suma al cobro solo si el caficultor subió la guía con el valor declarado.
  const pagoData0 = pagoSnap.data() as PagoCaficultorONE | undefined
  const seguroCents = pagoData0?.seguroCargaCents ?? 0
  let seguroUpdate: Record<string, unknown> = {}
  if (seguroCents > 0 && pagoData0?.seguroCargaEstado === 'PENDIENTE') {
    const pedidoSnap = await getDoc(doc(db, ONE_COLLECTIONS.PEDIDOS, pagoData0.pedidoId))
    const estadoSeguro = (pedidoSnap.data() as PedidoONE | undefined)?.seguroCarga?.estado
    if (estadoSeguro === 'DECLARADO') {
      seguroUpdate = { seguroCargaEstado: 'ABONADO', montoNetoCents: pagoData0.montoNetoCents + seguroCents }
    } else if (estadoSeguro === 'SIN_SERVICIO') {
      seguroUpdate = { seguroCargaEstado: 'DEVUELTO_COMPRADOR' }
    } else {
      throw new Error('El caficultor aún no indicó si declaró el valor del seguro de carga en la agencia.')
    }
  }
  await updateDoc(ref, {
    ...seguroUpdate,
    estado: 'LIBERADO',
    metodoPago,
    cuentaDestino,
    liberadoPor: adminUid,
    liberadoAt: new Date().toISOString(),
    ...(numeroComprobante ? { numeroComprobante } : {}),
    constanciaUrl: constancia.url,
    ...(constancia.numeroOperacion ? { numeroOperacion: constancia.numeroOperacion } : {}),
  })
  const pedidoDelPago = (pagoSnap.data()?.pedidoId ?? pagoSnap.data()?.pedidoRef) as string | undefined
  if (pedidoDelPago && !pagoSnap.data()?.muestraId) void avisarPedido('pago_liberado', pedidoDelPago, { pagoId })
  // Notificar al caficultor (best-effort)
  if (perfil?.email) {
    const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
    const pagoData = pagoSnap.data()
    const netoFinal = (seguroUpdate.montoNetoCents as number | undefined) ?? pagoData?.montoNetoCents ?? 0
    fetch(`${_ch}/api/v1/email/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template: 'liquidacion_caficultor', to: perfil.email, data: { caficultorNombre: perfil.nombre, pedidoId: pagoData?.pedidoRef ?? pagoId, montoCents: String(netoFinal), metodoPago, cuentaDestino } }) }).catch(() => {})
    if (perfil.telefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: perfil.telefono, body: `💸 Tu pago del pedido ${pagoData?.pedidoRef ?? pagoId} fue liquidado vía ${metodoPago}. S/ ${(netoFinal / 100).toFixed(2)}` }) }).catch(() => {})
    }
  }
}

// ─── EVIDENCIAS / REVIEWER ───────────────────────────────────────────────────

export async function fetchEvidenciasPendientes(): Promise<EvidenciaONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.EVIDENCIAS),
      where('estado', 'in', ['PENDING_REVIEW', 'DISPUTED']),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as EvidenciaONE))
    .sort((a, b) => ((a as any).createdAt ?? '').localeCompare((b as any).createdAt ?? ''))
}

/** Las del dueño: las reglas exigen filtrar por caficultorId. */
export async function fetchEvidenciasByProducto(productoId: string, caficultorId: string): Promise<EvidenciaONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.EVIDENCIAS),
      where('productoId', '==', productoId),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as EvidenciaONE))
    .sort((a, b) => ((b as any).createdAt ?? '').localeCompare((a as any).createdAt ?? ''))
}

/** Lo verificado de un lote. Solo la leen negocios aprobados, el dueño y el admin. */
export async function fetchFichaLote(productoId: string): Promise<FichaLoteONE | null> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.FICHAS_LOTE, productoId))
  return snap.exists() ? snap.data() as FichaLoteONE : null
}

/** Motivo que se le puede mostrar al admin tal cual. */
export class EvidenciaError extends Error {}

/** WhatsApp al caficultor con la respuesta (si falla, la revisión igual queda guardada). */
async function avisarEvidencia(caficultorId: string, body: string): Promise<void> {
  const caf = (await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, caficultorId))).data() as UsuarioONE | undefined
  if (!caf?.telefono) return
  await fetch(`${import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'}/api/v1/notify/whatsapp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: caf.telefono, body }),
  })
}

/** Aprueba el documento y sube el nivel del lote en una sola operación. Va por pasos: no se salta de N1 a N3. */
export async function aprobarEvidencia(input: AprobarEvidenciaInput): Promise<NivelEvidencia> {
  const ref = doc(db, ONE_COLLECTIONS.EVIDENCIAS, input.evidenciaId)
  const { ev, nivel } = await runTransaction(db, async tx => {
    const ev = (await tx.get(ref)).data() as EvidenciaONE | undefined
    if (!ev || !['PENDING_REVIEW', 'DISPUTED'].includes(ev.estado)) throw new EvidenciaError('Este documento ya fue revisado.')
    const fichaRef = doc(db, ONE_COLLECTIONS.FICHAS_LOTE, ev.productoId)
    const loteRef = doc(db, ONE_COLLECTIONS.PRODUCTOS, ev.productoId)
    const lote = await tx.get(loteRef)
    if (!lote.exists()) throw new EvidenciaError('El lote ya no existe. Rechaza el documento.')
    const antes = (await tx.get(fichaRef)).data() as FichaLoteONE | undefined
    const documentos = [...(antes?.documentos ?? []).filter(d => d.tipo !== input.tipo), { evidenciaId: input.evidenciaId, tipo: input.tipo, emisor: input.emisor, fecha: input.fecha }]
    const nivelDoc = TIPOS[input.tipo].nivel
    const nivel = nivelDe(documentos)
    if (nivelDoc === 'N3' && nivel !== 'N3') throw new EvidenciaError('Este lote aún no es Verificado. Primero necesita un documento de ese paso.')
    const now = new Date().toISOString()
    tx.update(ref, {
      estado: 'APPROVED', nivel: nivelDoc, tipoDocumento: input.tipo, emisor: input.emisor, fechaDocumento: input.fecha,
      revisadoPor: input.reviewerUid, revisadoAt: now, updatedAt: now,
    })
    if (nivelDoc !== 'N1') {
      tx.set(fichaRef, { productoId: ev.productoId, caficultorId: ev.caficultorId, nivel, documentos, datos: { ...antes?.datos, ...input.datos }, updatedAt: now })
      tx.update(loteRef, { evidenciaNivel: nivel, evidenciaStatus: 'APPROVED', updatedAt: serverTimestamp() })
    }
    return { ev, nivel }
  })
  void avisarEvidencia(ev.caficultorId, `✅ Aprobamos tu documento de «${ev.productoNombre}».${nivel === 'N1' ? '' : ` Tu lote es ${NOMBRE_NIVEL[nivel]}.`}`).catch(() => {})
  return nivel
}

export async function rechazarEvidencia(input: RechazarEvidenciaInput): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.EVIDENCIAS, input.evidenciaId)
  const ev = await runTransaction(db, async tx => {
    const ev = (await tx.get(ref)).data() as EvidenciaONE | undefined
    if (!ev || !['PENDING_REVIEW', 'DISPUTED'].includes(ev.estado)) throw new EvidenciaError('Este documento ya fue revisado.')
    const now = new Date().toISOString()
    tx.update(ref, { estado: 'REJECTED', revisadoPor: input.reviewerUid, revisadoAt: now, motivoRechazo: input.motivo, updatedAt: now })
    return ev
  })
  void avisarEvidencia(ev.caficultorId, `Tu documento de «${ev.productoNombre}» necesita una corrección. Motivo: ${input.motivo}`).catch(() => {})
}

export async function crearEvidencia(input: {
  productoId: string
  productoNombre: string
  caficultorId: string
  caficultorNombre: string
  nivel: NivelEvidencia
  tipoDocumento: string
  emisor: string
  fechaDocumento: string
  titulo: string
  archivoUrl: string
  archivoTipo: 'imagen' | 'pdf'
}): Promise<string> {
  const now = new Date().toISOString()
  const ref = await addDoc(collection(db, ONE_COLLECTIONS.EVIDENCIAS), {
    ...input,
    estado: 'PENDING_REVIEW',
    createdAt: now,
    updatedAt: now,
  })
  return ref.id
}

// ─── RECLAMOS / DEVOLUCIONES ─────────────────────────────────────────────────

/** Plazo del caficultor para dar su versión (docs: operaciones/resolucion-disputas.md §10). */
export const HORAS_HABILES_RESPUESTA_CAFICULTOR = 24
const OFFSET_LIMA_MS = -5 * 60 * 60 * 1000  // Perú no usa horario de verano

/**
 * Suma horas hábiles contando solo de lunes a viernes en hora de Lima.
 * Si empieza en fin de semana, el conteo arranca el lunes a las 00:00 de Lima.
 */
export function sumarHorasHabilesLima(desde: Date, horas: number): Date {
  let t = desde.getTime()
  let restanteMs = horas * 60 * 60 * 1000
  const DIA = 24 * 60 * 60 * 1000
  while (restanteMs > 0) {
    const lima = new Date(t + OFFSET_LIMA_MS)
    const dia = lima.getUTCDay()
    const inicioDiaLima = Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), lima.getUTCDate()) - OFFSET_LIMA_MS
    if (dia === 0 || dia === 6) {
      t = inicioDiaLima + (dia === 6 ? 2 : 1) * DIA
      continue
    }
    const finDia = inicioDiaLima + DIA
    const avance = Math.min(restanteMs, finDia - t)
    t += avance
    restanteMs -= avance
  }
  return new Date(t)
}

/** El caficultor da su versión del reclamo. Una sola vez y dentro del plazo (las reglas lo exigen). */
export async function responderReclamo(
  reclamoId: string,
  input: { descripcion: string; fotosUrls: string[] },
  caficultorUid: string,
): Promise<void> {
  const now = new Date().toISOString()
  await updateDoc(doc(db, ONE_COLLECTIONS.RECLAMOS, reclamoId), {
    respuestaCaficultor: {
      descripcion: input.descripcion,
      fotosUrls: input.fotosUrls,
      respondidoPor: caficultorUid,
      respondidoAt: now,
    },
    updatedAt: now,
  })
}

export async function createReclamo(input: CreateReclamoInput, uid: string): Promise<string> {
  const now = new Date().toISOString()
  const plazo = sumarHorasHabilesLima(new Date(), HORAS_HABILES_RESPUESTA_CAFICULTOR)
  const ref = await addDoc(collection(db, ONE_COLLECTIONS.RECLAMOS), {
    ...input,
    fotosUrls: input.fotosUrls ?? [],
    estado: 'ABIERTO',
    plazoRespuestaCaficultorAt: plazo.toISOString(),
    plazoRespuestaCaficultorTs: Timestamp.fromDate(plazo),
    creadoPor: uid,
    createdAt: now,
    updatedAt: now,
  })
  // Alertar al admin (best-effort)
  const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL ?? 'operaciones@tunaywasi.com'
  const adminPhone = import.meta.env.VITE_ADMIN_PHONE ?? ''
  fetch(`${_ch}/api/v1/email/send`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ template: 'disputa_abierta', to: adminEmail, data: { pedidoId: input.pedidoId, negocioNombre: input.negocioNombre ?? '', caficultorNombre: input.caficultorNombre ?? '', tipo: input.tipo ?? '', descripcion: input.descripcion ?? '', reclamoId: ref.id } }),
  }).catch(() => {})
  if (adminPhone) {
    fetch(`${_ch}/api/v1/notify/whatsapp`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: adminPhone, body: `🔴 Nueva disputa\nPedido: ${input.pedidoId}\nComprador: ${input.negocioNombre ?? ''}\nReclamo: ${ref.id}` }),
    }).catch(() => {})
  }
  return ref.id
}

export async function fetchReclamosByNegocio(negocioId: string): Promise<ReclamoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.RECLAMOS),
      where('negocioId', '==', negocioId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as ReclamoONE))
    .sort((a, b) => ((b as any).createdAt ?? '').localeCompare((a as any).createdAt ?? ''))
}

export async function fetchReclamosByCaficultor(caficultorId: string): Promise<ReclamoONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.RECLAMOS),
      where('caficultorId', '==', caficultorId),
    )
  )
  return snap.docs
    .map(d => ({ id: d.id, ...d.data() } as ReclamoONE))
    .sort((a, b) => ((b as any).createdAt ?? '').localeCompare((a as any).createdAt ?? ''))
}

export async function fetchReclamoById(reclamoId: string): Promise<ReclamoONE | null> {
  const snap = await getDoc(doc(db, ONE_COLLECTIONS.RECLAMOS, reclamoId))
  if (!snap.exists()) return null
  return { id: snap.id, ...snap.data() } as ReclamoONE
}

// ─── RECLAMOS ADMIN ───────────────────────────────────────────────────────────

/** Trae todos los reclamos (vista admin) ordenados por fecha desc, sin filtro de uid */
export async function fetchReclamosAdmin(): Promise<ReclamoONE[]> {
  let snap
  try {
    snap = await getDocs(
      query(
        collection(db, ONE_COLLECTIONS.RECLAMOS),
        orderBy('createdAt', 'desc')
      )
    )
  } catch (err) {
    // Fallback: si orderBy falla (p.ej. docs sin createdAt o índice pendiente),
    // traer la colección entera y ordenar en cliente.
    console.warn('[fetchReclamosAdmin] orderBy falló, usando fallback sin orden:', err)
    snap = await getDocs(collection(db, ONE_COLLECTIONS.RECLAMOS))
  }
  const docs = snap.docs.map(d => ({
    id: d.id,
    ...d.data(),
    createdAt: normalizeDate(d.data().createdAt),
    updatedAt: normalizeDate(d.data().updatedAt),
  } as ReclamoONE))
  // Ordenar en cliente para garantizar resultado correcto en ambos casos
  return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export type DecisionDisputa = 'RESOLUCION_COMPRADOR' | 'RESOLUCION_CAFICULTOR'

export interface ResolverDisputaInput {
  reclamoId: string
  decision: DecisionDisputa
  refundPct?: number          // 0–100, si es RESOLUCION_COMPRADOR
  notaInterna: string
  notaComprador?: string
  notaCaficultor?: string
  reviewerUid: string
}

/**
 * Paso 1 — Registra la decisión humana y pasa el reclamo a DECISION_PENDIENTE.
 * Escribe en one_auditoria el evento.
 */
export async function resolverDisputa(input: ResolverDisputaInput): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.RECLAMOS, input.reclamoId)
  const now = new Date().toISOString()

  const humanDecision: Record<string, unknown> = {
    decision: input.decision,
    ...(input.refundPct !== undefined && { refundPct: input.refundPct }),
    notaInterna: input.notaInterna,
    ...(input.notaComprador ? { notaComprador: input.notaComprador } : {}),
    ...(input.notaCaficultor ? { notaCaficultor: input.notaCaficultor } : {}),
    registradoPor: input.reviewerUid,
    registradoAt: now,
  }

  await updateDoc(ref, {
    humanDecision,
    estado: 'DECISION_PENDIENTE' as const,
    revisadoPor: input.reviewerUid,
    revisadoAt: now,
    updatedAt: now,
  })

  // Auditoria
  await addDoc(collection(db, 'one_auditoria'), {
    tipo: 'DISPUTA_DECISION',
    reclamoId: input.reclamoId,
    decision: input.decision,
    ...(input.refundPct !== undefined && { refundPct: input.refundPct }),
    reviewerUid: input.reviewerUid,
    createdAt: now,
  })
}

/**
 * Paso 2 — Confirma la ejecución financiera.
 * Cambia estado a EJECUCION_FINANCIERA y luego a RESUELTO_COMPRADOR / RESUELTO_CAFICULTOR.
 * En producción real, aquí se llamaría al proveedor de pagos.
 */
export async function confirmarEjecucionFinanciera(reclamoId: string, reviewerUid: string): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.RECLAMOS, reclamoId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('Reclamo no encontrado')
  const reclamo = snap.data() as ReclamoONE & { humanDecision?: { decision: string } }
  const now = new Date().toISOString()

  const estadoFinal = reclamo.humanDecision?.decision === 'RESOLUCION_COMPRADOR'
    ? 'RESUELTO_COMPRADOR'
    : 'RESUELTO_CAFICULTOR'

  await updateDoc(ref, {
    estado: 'EJECUCION_FINANCIERA' as const,
    updatedAt: now,
  })

  // Efecto sobre el pedido y el cobro del caficultor (docs: disputas-y-reclamos.md, "Efecto de la resolución").
  // Fase 1 sin proveedor de pagos: el reembolso al comprador queda como transferencia manual pendiente.
  let efecto: Awaited<ReturnType<typeof aplicarResolucionDisputa>>
  try {
    efecto = await aplicarResolucionDisputa(reclamo, estadoFinal)
  } catch (err) {
    await updateDoc(ref, {
      estado: 'EJECUCION_FALLIDA' as ReclamoONE['estado'],
      financialExecution: { status: 'FALLIDA', currency: 'PEN', error: String((err as Error)?.message ?? err) },
      updatedAt: new Date().toISOString(),
    })
    throw err
  }

  await updateDoc(ref, {
    estado: estadoFinal as ReclamoONE['estado'],
    ...(efecto.montoReembolsoCents !== undefined ? { montoReembolsoCents: efecto.montoReembolsoCents } : {}),
    financialExecution: efecto.financialExecution,
    updatedAt: new Date().toISOString(),
  })

  await addDoc(collection(db, 'one_auditoria'), {
    tipo: 'DISPUTA_EJECUTADA',
    reclamoId,
    estadoFinal,
    pedidoAntes: efecto.pedidoAntes,
    pagoAntes: efecto.pagoAntes,
    pagoDespues: efecto.pagoDespues,
    reviewerUid,
    createdAt: now,
  })
  // Notificar a comprador y caficultor (best-effort)
  const _ch = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
  const reclamoFull = snap.data() as ReclamoONE & { humanDecision?: { decision: string } }
  const compradorSnap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, reclamoFull.negocioId)).catch(() => null)
  const caficultorSnap = await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, reclamoFull.caficultorId)).catch(() => null)
  const pedidoRef = reclamoFull.pedidoRef ?? reclamoId
  if (compradorSnap?.exists()) {
    const comprador = compradorSnap.data() as UsuarioONE
    if (comprador.email) {
      fetch(`${_ch}/api/v1/email/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'disputa_resuelta', to: comprador.email, data: { nombre: comprador.nombre, pedidoId: pedidoRef, decision: estadoFinal } }) }).catch(() => {})
    }
    if (comprador.telefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: comprador.telefono, body: `Resolución de disputa — Pedido ${pedidoRef}: ${estadoFinal === 'RESUELTO_COMPRADOR' ? 'a favor del comprador ✅' : 'a favor del caficultor'}` }) }).catch(() => {})
    }
  }
  if (caficultorSnap?.exists()) {
    const caficultor = caficultorSnap.data() as UsuarioONE
    if (caficultor.email) {
      fetch(`${_ch}/api/v1/email/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'disputa_resuelta', to: caficultor.email, data: { nombre: caficultor.nombre, pedidoId: pedidoRef, decision: estadoFinal } }) }).catch(() => {})
    }
    if (caficultor.telefono) {
      fetch(`${_ch}/api/v1/notify/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: caficultor.telefono, body: `Resolución de disputa — Pedido ${pedidoRef}: ${estadoFinal === 'RESUELTO_CAFICULTOR' ? 'a tu favor ✅' : 'a favor del comprador'}` }) }).catch(() => {})
    }
  }
}

/**
 * Aplica la decisión del reclamo al pedido y al cobro del caficultor.
 * - A favor del caficultor: pedido entregado y el cobro recibe su fecha de pago.
 * - A favor del comprador: se descuenta refundPct del cobro (100% → ANULADO) y el pedido queda resuelto_ok.
 */
async function aplicarResolucionDisputa(
  reclamo: ReclamoONE,
  estadoFinal: 'RESUELTO_COMPRADOR' | 'RESUELTO_CAFICULTOR',
) {
  const pedidoRef = doc(db, ONE_COLLECTIONS.PEDIDOS, reclamo.pedidoId)
  const pedidoSnap = await getDoc(pedidoRef)
  if (!pedidoSnap.exists()) throw new Error('Pedido del reclamo no encontrado')
  const pedido = { id: pedidoSnap.id, ...pedidoSnap.data() } as PedidoONE
  // Reintento: si la resolución ya se aplicó al pedido, no se vuelve a descontar el cobro
  if (pedido.resolucionDisputa) {
    return {
      pedidoAntes: null, pagoAntes: null, pagoDespues: null,
      montoReembolsoCents: pedido.resolucionDisputa.montoReembolsoCents,
      financialExecution: reclamo.financialExecution ?? { status: 'LIBERACION_PROGRAMADA' as const, currency: 'PEN' as const },
    }
  }
  const pagoRef = doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, idPagoCaficultor(reclamo.pedidoId, reclamo.caficultorId))
  const pagoSnap = await getDoc(pagoRef)
  const pago = pagoSnap.exists() ? (pagoSnap.data() as PagoCaficultorONE) : null
  if (pago?.estado === 'LIBERADO') throw new Error('El cobro del caficultor ya fue liberado; resuélvelo a mano')

  const ahoraIso = new Date().toISOString()
  const tPago = fechaPagoPrometidaDesdeHoy(pedido).toISOString()
  const pedidoAntes = { logisticaStatus: pedido.logisticaStatus, escrowStatus: pedido.escrowStatus ?? null }
  const pagoAntes = pago ? { estado: pago.estado, montoBrutoCents: pago.montoBrutoCents, montoNetoCents: pago.montoNetoCents } : null

  if (estadoFinal === 'RESUELTO_CAFICULTOR') {
    await updateDoc(pedidoRef, {
      logisticaStatus: 'entregado',
      recepcionConfirmada: true,
      escrowStatus: 'RELEASED',
      resolucionDisputa: { estado: estadoFinal, resueltoAt: ahoraIso },
      updatedAt: serverTimestamp(),
    })
    let pagoDespues = null
    if (pago) {
      pagoDespues = { fechaPagoPrometida: tPago }
      await updateDoc(pagoRef, pagoDespues)
    }
    return {
      pedidoAntes, pagoAntes, pagoDespues,
      montoReembolsoCents: undefined as number | undefined,
      financialExecution: { status: 'LIBERACION_PROGRAMADA' as const, currency: 'PEN' as const, executedAt: ahoraIso, ...(pago ? { amountCents: pago.montoNetoCents } : {}) },
    }
  }

  // A favor del comprador
  const refundPct = Math.min(100, Math.max(0, reclamo.humanDecision?.refundPct ?? 100))
  const brutoCents = pago?.montoBrutoCents ?? (pedido.totalCents - (pedido.seguroCarga?.montoCents ?? 0))
  const montoReembolsoCents = Math.round(brutoCents * refundPct / 100)
  const restoCents = brutoCents - montoReembolsoCents
  // Seguro de carga (SEG-05): si el caficultor no lo usó (marcó "agencia sin servicio de valor declarado"
  // o nunca llegó a indicarlo), vuelve al comprador dentro del mismo reembolso manual.
  // Si declaró el valor en la agencia, el seguro sigue en su cobro como hasta ahora.
  const seguroDelCobroCents = pago
    ? (pago.seguroCargaCents ?? 0)
    : (caficultoresDelPedido(pedido).size <= 1 ? (pedido.seguroCarga?.montoCents ?? 0) : 0)
  const estadoSeguro = pedido.seguroCarga?.estado
  const seguroDevueltoCents =
    seguroDelCobroCents > 0 &&
    (estadoSeguro === 'SIN_SERVICIO' || estadoSeguro === 'PENDIENTE') &&
    (!pago || pago.seguroCargaEstado === undefined || pago.seguroCargaEstado === 'PENDIENTE')
      ? seguroDelCobroCents : 0
  const totalADevolverCents = montoReembolsoCents + seguroDevueltoCents
  const seguroEnCobro = seguroDevueltoCents > 0 ? { seguroCargaEstado: 'DEVUELTO_COMPRADOR' } : {}
  let pagoDespues: Record<string, unknown> | null = null
  if (pago) {
    // Mantener el porcentaje de comisión con el que se creó el cobro
    const pctCobro = pago.comisionPct ??
      (pago.montoBrutoCents > 0 ? Math.round((pago.montoBrutoCents - pago.montoNetoCents) * 10000 / pago.montoBrutoCents) / 100 : 0)
    const resto = calcularComision(restoCents, pctCobro)
    pagoDespues = restoCents <= 0
      ? { estado: 'ANULADO', montoBrutoCents: 0, montoNetoCents: 0, comisionCents: 0, reembolsoCents: montoReembolsoCents, ...seguroEnCobro }
      : { montoBrutoCents: restoCents, montoNetoCents: resto.netoCents, comisionCents: resto.comisionCents, reembolsoCents: montoReembolsoCents, fechaPagoPrometida: tPago, ...seguroEnCobro }
    await updateDoc(pagoRef, pagoDespues)
  }
  await updateDoc(pedidoRef, {
    logisticaStatus: 'resuelto_ok',
    recepcionConfirmada: true,
    escrowStatus: refundPct >= 100 ? 'REFUNDED' : 'RELEASED',
    resolucionDisputa: {
      estado: estadoFinal, refundPct, montoReembolsoCents, resueltoAt: ahoraIso,
      ...(seguroDevueltoCents > 0 ? { seguroDevueltoCents } : {}),
    },
    updatedAt: serverTimestamp(),
  })
  return {
    pedidoAntes, pagoAntes, pagoDespues,
    montoReembolsoCents,
    financialExecution: totalADevolverCents > 0
      ? {
          status: 'REEMBOLSO_MANUAL_PENDIENTE' as const, amountCents: totalADevolverCents, currency: 'PEN' as const,
          ...(seguroDevueltoCents > 0 ? { seguroCargaCents: seguroDevueltoCents } : {}),
        }
      : { status: 'LIBERACION_PROGRAMADA' as const, currency: 'PEN' as const, executedAt: ahoraIso },
  }
}

/** El admin registra que hizo la transferencia manual del reembolso al comprador. */
export async function marcarReembolsoHecho(reclamoId: string, nota: string, reviewerUid: string): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.RECLAMOS, reclamoId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('Reclamo no encontrado')
  const reclamo = snap.data() as ReclamoONE
  const now = new Date().toISOString()
  await updateDoc(ref, {
    financialExecution: {
      ...(reclamo.financialExecution ?? { currency: 'PEN' }),
      status: 'REEMBOLSADO',
      executedAt: now,
      nota,
    },
    updatedAt: now,
  })
  await addDoc(collection(db, 'one_auditoria'), {
    tipo: 'REEMBOLSO_MANUAL', reclamoId, nota, reviewerUid, createdAt: now,
  })
}

/**
 * Reintenta la ejecución financiera después de un fallo.
 * Reactiva al estado EJECUCION_FINANCIERA para un nuevo intento.
 */
export async function reintentarEjecucionFinanciera(reclamoId: string, reviewerUid: string): Promise<void> {
  return confirmarEjecucionFinanciera(reclamoId, reviewerUid)
}

/**
 * Envía solicitud de información adicional al comprador.
 * Cambia estado a ESPERANDO_INFO.
 */
export async function solicitarInfoDisputa(reclamoId: string, nota: string, reviewerUid: string): Promise<void> {
  const ref = doc(db, ONE_COLLECTIONS.RECLAMOS, reclamoId)
  const now = new Date().toISOString()
  await updateDoc(ref, {
    estado: 'ESPERANDO_INFO' as const,
    notaTW: nota,
    revisadoPor: reviewerUid,
    revisadoAt: now,
    updatedAt: now,
  })
  await addDoc(collection(db, 'one_auditoria'), {
    tipo: 'DISPUTA_SOLICITUD_INFO',
    reclamoId,
    nota,
    reviewerUid,
    createdAt: now,
  })
}

// US-447: Cancelar pedido — solo desde pagoStatus=verificado + logisticaStatus=preparando
// Al cancelar: pedido marcado cancelado=true, pago en custodia a reembolsar, stock restaurado.
export async function cancelarPedido(pedidoId: string, motivo: string): Promise<void> {
  const pedidoRef = doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId)
  await runTransaction(db, async (tx) => {
    const pedidoSnap = await tx.get(pedidoRef)
    if (!pedidoSnap.exists()) throw new Error('Pedido no encontrado')
    const pedido = pedidoSnap.data()
    if (pedido.cancelado) throw new Error('El pedido ya fue cancelado')
    if (pedido.pagoStatus !== 'verificado' || pedido.logisticaStatus !== 'preparando') {
      throw new Error('Solo se puede cancelar un pedido en estado PAID (pago verificado, aún no despachado)')
    }
    // El stock reservado (kgReservados) lo devuelve jobs/pedidos: el comprador no puede escribir en el lote.
    tx.update(pedidoRef, {
      cancelado: true,
      motivoCancelacion: motivo,
      canceladoAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  })
  void avisarPedido('pedido_cancelado', pedidoId)
}

// Cancela un pedido expirado por no subir voucher (pagoStatus === 'pendiente').
// El stock reservado lo devuelve jobs/pedidos (antes sumaba a kgDisponibles por error).
// NO permite cancelar si pagoStatus === 'verificado' o 'voucher_subido' — esos van por cancelarPedido().
export async function cancelarPedidoExpirado(pedidoId: string, adminUid?: string): Promise<void> {
  const pedidoRef = doc(db, ONE_COLLECTIONS.PEDIDOS, pedidoId)
  await runTransaction(db, async (tx) => {
    const pedidoSnap = await tx.get(pedidoRef)
    if (!pedidoSnap.exists()) throw new Error('Pedido no encontrado')
    const pedido = pedidoSnap.data()

    if (pedido.cancelado) throw new Error('El pedido ya fue cancelado')

    if (pedido.pagoStatus === 'verificado' || pedido.pagoStatus === 'voucher_subido') {
      throw new Error(
        `No se puede cancelar como expirado un pedido con pagoStatus="${pedido.pagoStatus}". Usar cancelarPedido() para pedidos en flujo normal.`
      )
    }

    if (pedido.pagoStatus !== 'pendiente') {
      throw new Error(
        `cancelarPedidoExpirado solo acepta pagoStatus="pendiente". Estado actual: "${pedido.pagoStatus}"`
      )
    }

    // El stock reservado (kgReservados) lo devuelve jobs/pedidos en su siguiente pasada.
    tx.update(pedidoRef, {
      cancelado: true,
      motivoCancelacion: 'PAYMENT_EXPIRED',
      cancellationReason: 'PAYMENT_EXPIRED',
      canceladoAt: new Date().toISOString(),
      ...(adminUid ? { canceladoPor: adminUid } : {}),
      updatedAt: new Date().toISOString(),
    })
  })
}

// ─── Muestras ────────────────────────────────────────────────────────────────

// Reglas y textos en ./muestras.ts. Cada cambio de estado lo revisan también las reglas de Firestore.
const refMuestra = (id: string) => doc(db, ONE_COLLECTIONS.MUESTRAS, id)
const ahoraISO = () => new Date().toISOString()

async function buscarMuestras(campo: 'buyerId' | 'caficultorId', uid: string): Promise<Muestra[]> {
  const snap = await getDocs(query(collection(db, ONE_COLLECTIONS.MUESTRAS), where(campo, '==', uid)))
  return snap.docs.map(d => leerMuestra(d.id, d.data()))
    .sort((a, b) => (b.fechaSolicitud ?? '').localeCompare(a.fechaSolicitud ?? ''))
}
export const getMuestrasByNegocio = (negocioId: string) => buscarMuestras('buyerId', negocioId)
export const getMuestrasByCaficultor = (caficultorId: string) => buscarMuestras('caficultorId', caficultorId)

/** Crea la solicitud y aparta una muestra del lote en la misma transacción. No cobra nada (MUE-04). */
export async function solicitarMuestra(data: SolicitarMuestraInput): Promise<string> {
  // MUE-02: las reglas no pueden contar documentos, así que el tope se revisa aquí justo antes de crear.
  const mias = await getMuestrasByNegocio(data.buyerId)
  const ref = doc(collection(db, ONE_COLLECTIONS.MUESTRAS))
  const loteRef = doc(db, ONE_COLLECTIONS.PRODUCTOS, data.loteId)
  // Solo el puntaje que confirmó un documento aprobado, no el que declara el caficultor.
  const puntajeVerificado = (await fetchFichaLote(data.loteId).catch(() => null))?.datos.puntaje
  await runTransaction(db, async tx => {
    const snap = await tx.get(loteRef)
    const crudo = snap.data()
    const lote = crudo && { id: snap.id, ...crudo, status: normalizarStatusLote(crudo.status) } as ProductoONE | undefined
    const error = errorSolicitud(lote, mias, data.buyerId)
    if (error) throw new MuestraError(error)
    const config = configMuestra(lote)!
    const now = ahoraISO()
    tx.update(loteRef, { 'muestras.stock': config.stock - 1, 'muestras.ultimaMuestraId': ref.id, updatedAt: serverTimestamp() })
    tx.set(ref, {
      buyerId: data.buyerId,
      empresaId: data.buyerId,
      buyerNombre: data.buyerNombre,
      ...(data.buyerContacto ? { buyerContacto: data.buyerContacto } : {}),
      caficultorId: lote!.caficultorId,
      caficultorNombre: lote!.caficultorNombre ?? '',
      ...(lote!.caficultorRegion ? { region: lote!.caficultorRegion } : {}),
      loteId: lote!.id,
      loteNombre: lote!.nombre,
      ...(lote!.variedad ? { variedad: lote!.variedad } : {}),
      ...(lote!.proceso ? { proceso: lote!.proceso } : {}),
      ...(puntajeVerificado ? { puntajeLote: puntajeVerificado } : {}),
      pesoGramos: config.pesoGramos,
      costoMuestraCents: config.costoCents,
      envio: data.envio,
      totalCents: config.costoCents + data.envio.costoCents,
      metodoPago: data.metodoPago,
      pagoStatus: 'pendiente',
      ...(data.notaComprador?.trim() ? { notaComprador: data.notaComprador.trim().slice(0, 300) } : {}),
      estado: 'pendiente',
      fechaSolicitud: now,
      createdAt: now,
      updatedAt: now,
    })
  })
  return ref.id
}

/** Motivo que se puede mostrar tal cual a quien usa la app. */
export class MuestraError extends Error {}

/** Lee la muestra y la cambia en una transacción: si la otra parte la movió antes, avisa en vez de pisarla. */
async function moverMuestra(
  id: string, desde: EstadoMuestra[], cambios: (m: Muestra) => Record<string, unknown>, devolverStock = false,
): Promise<void> {
  await runTransaction(db, async tx => {
    const snap = await tx.get(refMuestra(id))
    if (!snap.exists()) throw new MuestraError('No encontramos esta muestra.')
    const m = leerMuestra(id, snap.data())
    if (!desde.includes(m.estado)) throw new MuestraError('El estado de la muestra cambió. Revisa cómo está ahora.')
    const loteRef = doc(db, ONE_COLLECTIONS.PRODUCTOS, m.loteId || '-')
    // Las solicitudes anteriores a este flujo (sin envío) no apartaron stock.
    const lote = devolverStock && m.envio ? await tx.get(loteRef) : null
    const stock = lote?.data()?.muestras?.stock
    if (typeof stock === 'number') {
      tx.update(loteRef, { 'muestras.stock': stock + 1, 'muestras.ultimaMuestraId': id, updatedAt: serverTimestamp() })
    }
    tx.update(refMuestra(id), { ...cambios(m), updatedAt: ahoraISO() })
  })
}

/** MUE-06. Si no hay nada que cobrar, se salta el pago. */
export const aceptarMuestra = (id: string) => moverMuestra(id, ['pendiente'], m => m.totalCents > 0
  ? { estado: 'por_pagar', fechaAceptada: ahoraISO() }
  : { estado: 'preparando', fechaAceptada: ahoraISO(), fechaPreparando: ahoraISO() })

export const declinarMuestra = (id: string, motivo: string) =>
  moverMuestra(id, ['pendiente'], () => ({ estado: 'declinada', motivoDeclinacion: motivo, fechaCierre: ahoraISO() }), true)

/** Registra el envío o corrige la agencia y el código si ya se envió. */
export const enviarMuestra = (id: string, agencia: string, codigo: string) =>
  moverMuestra(id, ['preparando', 'despachada'], m => ({
    agenciaEnvio: agencia, codigoTracking: codigo.trim(),
    ...(m.estado === 'preparando' ? { estado: 'despachada', fechaDespachada: ahoraISO() } : {}),
  }))

/** MUE-07 */
export const cancelarMuestra = (id: string) =>
  moverMuestra(id, ['pendiente', 'por_pagar'], m => {
    if (!puedeCancelar(m)) throw new MuestraError('Ya enviaste el pago: esta muestra no se puede cancelar.')
    return { estado: 'cancelada', fechaCierre: ahoraISO() }
  }, true)

export const recibirMuestra = (id: string) =>
  moverMuestra(id, ['despachada'], () => ({ estado: 'recibida', fechaRecibida: ahoraISO() }))

export const catarMuestra = (id: string, cata: { puntaje: number; sabores: string[]; notas: string }) =>
  moverMuestra(id, ['recibida'], () => ({
    estado: 'catada', cataPuntajeSca: cata.puntaje, cataSabores: cata.sabores, cataNotes: cata.notas.trim(), fechaCatada: ahoraISO(),
  }))

export const descartarMuestra = (id: string) =>
  moverMuestra(id, ['recibida', 'catada'], () => ({ estado: 'descartada', fechaCierre: ahoraISO() }))

export const cambiarMetodoPagoMuestra = (id: string, metodoPago: Muestra['metodoPago']) =>
  updateDoc(refMuestra(id), { metodoPago, updatedAt: ahoraISO() })

export const subirVoucherMuestra = (id: string, voucherUrl: string) =>
  updateDoc(refMuestra(id), { voucherUrl, pagoStatus: 'voucher_subido', updatedAt: ahoraISO() })

// ── Admin: el pago de una muestra se revisa como el de un pedido ──
export async function fetchMuestrasPorVerificar(): Promise<Muestra[]> {
  const snap = await getDocs(query(collection(db, ONE_COLLECTIONS.MUESTRAS), where('pagoStatus', '==', 'voucher_subido')))
  return snap.docs.map(d => leerMuestra(d.id, d.data())).filter(m => m.estado === 'por_pagar')
}

/** Confirma el pago, avisa al caficultor con el estado y registra lo que se le debe por la muestra y el envío. */
export async function verificarPagoMuestra(m: Muestra): Promise<void> {
  const refPago = doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, idPagoCaficultor(m.id, m.caficultorId))
  const caf = (await getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, m.caficultorId))).data() as UsuarioONE | undefined
  const comision = calcularComision(m.totalCents, await obtenerComisionPct())
  const ahora = new Date()
  await runTransaction(db, async tx => {
    const snap = await tx.get(refMuestra(m.id))
    const pago = await tx.get(refPago)
    const actual = snap.exists() ? leerMuestra(m.id, snap.data()) : null
    if (!actual || !pagoEnRevision(actual)) throw new MuestraError('Esta muestra ya no tiene un pago por revisar.')
    tx.update(refMuestra(m.id), { estado: 'preparando', pagoStatus: 'verificado', fechaPreparando: ahora.toISOString(), updatedAt: ahora.toISOString() })
    if (pago.exists()) return
    tx.set(refPago, {
      caficultorId: m.caficultorId,
      caficultorNombre: caf?.nombre ?? m.caficultorNombre,
      pedidoId: m.id,
      pedidoRef: `Muestra ${codigoMuestra(m.id)}`,
      muestraId: m.id,
      negocioNombre: m.buyerNombre,
      montoBrutoCents: m.totalCents,
      montoNetoCents: comision.netoCents,
      comisionPct: comision.porcentaje,
      comisionCents: comision.comisionCents,
      estado: 'RETENIDO',
      cuentaDestino: caf?.caficultor?.cci ?? '',
      tipoPago: 'B2B',
      fechaPagoEstimada: calcularFechaPagoB2B(ahora, ahora, ahora).tPago.toISOString(),
      ...(caf?.caficultor?.tipoRegistroCaficultor ? { tipoRegistroCaficultor: caf.caficultor.tipoRegistroCaficultor } : {}),
      createdAt: ahora.toISOString(),
    })
  })
}

export const rechazarPagoMuestra = (id: string) =>
  moverMuestra(id, ['por_pagar'], () => ({ pagoStatus: 'rechazado' }))

// ─── Incidentes ───────────────────────────────────────────────────────────────

/** Lee incidentes en estado PENDIENTE_APROBACION para revisión admin. */
export async function fetchIncidentesPendientes(): Promise<IncidenteONE[]> {
  const snap = await getDocs(
    query(
      collection(db, ONE_COLLECTIONS.INCIDENTES),
      where('estado', '==', 'PENDIENTE_APROBACION'),
      orderBy('createdAt', 'desc'),
    )
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as IncidenteONE))
}

/** Lee todos los incidentes para el panel admin (con filtro opcional por estado). */
export async function fetchIncidentesAdmin(estado?: EstadoIncidente): Promise<IncidenteONE[]> {
  const q = estado
    ? query(
        collection(db, ONE_COLLECTIONS.INCIDENTES),
        where('estado', '==', estado),
        orderBy('createdAt', 'desc'),
      )
    : query(
        collection(db, ONE_COLLECTIONS.INCIDENTES),
        orderBy('createdAt', 'desc'),
      )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as IncidenteONE))
}

/** Aprueba la respuesta propuesta por el agente. Pasa a RESUELTO o ESCALADO_DEV según clasificación. */
export async function aprobarIncidente(
  incidenteId: string,
  adminUid: string,
  respuestaEditada?: string,
): Promise<{ githubIssueUrl: string | null }> {
  const ref = doc(db, ONE_COLLECTIONS.INCIDENTES, incidenteId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error(`Incidente ${incidenteId} no encontrado`)
  const inc = snap.data() as IncidenteONE
  const esDesarrollo = inc.aiAnalisis?.esProblemaDesarrollo ?? false
  const nuevoEstado: EstadoIncidente = esDesarrollo ? 'ESCALADO_DEV' : 'RESUELTO'
  const ahora = new Date().toISOString()

  // Llamar a tunaywasi-ai para crear GitHub Issue y/o enviar email
  let githubIssueUrl: string | null = null
  try {
    const tunaywasiAiUrl = import.meta.env.VITE_TUNAYWASI_AI_URL ?? 'http://localhost:3001'
    const resp = await fetch(`${tunaywasiAiUrl}/api/v1/incidents/${incidenteId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ incidente: inc, respuestaEditada, adminUid }),
    })
    if (resp.ok) {
      const data = await resp.json()
      githubIssueUrl = data.githubIssueUrl ?? null
    }
  } catch {
    // best-effort — no fallar la aprobación si tunaywasi-ai no responde
  }

  await updateDoc(ref, {
    estado: nuevoEstado,
    ...(githubIssueUrl ? { githubIssueUrl } : {}),
    'aiAnalisis.respuestaUsuarioPropuesta': respuestaEditada ?? inc.aiAnalisis?.respuestaUsuarioPropuesta ?? null,
    'aiAnalisis.aprobadoPor': adminUid,
    'aiAnalisis.aprobadoAt': ahora,
    updatedAt: ahora,
  })

  return { githubIssueUrl }
}

/** Rechaza la respuesta propuesta. Pasa a EN_REVISION_MANUAL para que el admin resuelva manualmente. */
export async function rechazarIncidente(
  incidenteId: string,
  adminUid: string,
  nota?: string,
): Promise<void> {
  await updateDoc(doc(db, ONE_COLLECTIONS.INCIDENTES, incidenteId), {
    estado: 'EN_REVISION_MANUAL' as EstadoIncidente,
    'aiAnalisis.rechazadoPor': adminUid,
    'aiAnalisis.rechazadoAt': new Date().toISOString(),
    'aiAnalisis.notaRechazo': nota ?? '',
    updatedAt: new Date().toISOString(),
  })
}
