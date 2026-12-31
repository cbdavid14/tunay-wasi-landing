// TunayWasi ONE — tipos de datos
// Noviembre 2026 — alineado al esquema Android
import type { GuiaEnvioONE } from './guia'

// ─── CAFICULTOR ─────────────────────────────────────────────────────────────
// El perfil del caficultor ahora vive dentro de one_usuarios (rol='seller')
// CaficultorONE es la vista pública del caficultor para el catálogo

export interface CaficultorONE {
  id: string
  nombre: string
  foto: string                    // URL Firebase Storage o Cloudinary
  region: string                  // "Cajamarca"
  distrito: string                // "San Ignacio"
  altitudMsnm: number             // 1800
  historia: string                // Texto corto ~100 palabras
  nombreFinca?: string            // caficultor.nombreFinca (Mi Finca)
  variedades?: string             // texto libre: "Caturra, Bourbon"
  hectareas?: number
  certificacion?: string          // organico | comercio_justo | rainforest | utz
  coordenadas?: {
    lat: number
    lng: number
  }
  activo: boolean
  createdAt: string

  // Score de confianza — agregado de calificaciones de negocios
  scoreConfianza?: number         // Promedio 1-5, calculado al guardar calificación
  totalCalificaciones?: number    // Conteo total para mostrar "basado en N pedidos"
}

// ─── PRODUCTO ────────────────────────────────────────────────────────────────

export type ProcesoONE = 'lavado' | 'natural' | 'honey' | 'anaerobico'
export type StatusProductoONE = 'activo' | 'agotado' | 'pausado' | 'en_revision' | 'rechazado' | 'borrador'
export type PresentacionONE = 'tostado_grano' | 'tostado_molido'
export type NivelTuesteONE = 'claro' | 'medio' | 'oscuro'
// tipoCafe — campo Firestore para distinguir café verde (sin tostar) de tostado/molido
export type TipoCafeONE = 'verde' | 'verde_grano' | 'cafe_verde' | 'tostado' | 'tostado_grano' | 'tostado_molido' | 'molido'

/** TRIB-01: tipos que exigen RUC propio (10 o 20) y Registro Sanitario DIGESA aprobados (TYPE_B / TYPE_C). */
export const TIPOS_CAFE_PROCESADO: readonly TipoCafeONE[] = ['tostado', 'tostado_grano', 'tostado_molido', 'molido']
export function esCafeProcesado(tipo?: TipoCafeONE | null): boolean {
  return !!tipo && TIPOS_CAFE_PROCESADO.includes(tipo)
}

export type TostadoValidationStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'

/** Datos que el caficultor envía una sola vez para vender café tostado o molido (TRIB-01). */
export interface HabilitacionTostado {
  ruc: string                       // RUC 10 (persona con negocio) o RUC 20
  razonSocial: string               // nombre o razón social según SUNAT
  registroSanitarioDigesa: string   // código del Registro Sanitario DIGESA
  certificadoPath: string           // ruta privada en Firebase Storage (privado/digesa/{uid}/...)
  certificadoTipo?: string          // image/jpeg | application/pdf
  sunatEstado?: string              // ACTIVO, si se pudo consultar al enviar
  sunatCondicion?: string           // HABIDO, si se pudo consultar al enviar
  enviadoAt?: unknown
  motivoRechazo?: string            // solo cuando el admin la rechaza
  revisadoPor?: string
  revisadoAt?: unknown
  // Revisión automática del RUC por el job de KYC (flujo 2). Nunca aprueba: RUC_OK pasa al admin.
  revisionRuc?: { resultado: 'RUC_OK' | 'RECHAZADA'; motivos: string[]; version?: number; huella?: string; fecha?: unknown }
}

// Costos privados del caficultor — no se exponen al comprador
export interface CostosProductoONE {
  precioVerdeKgCents: number      // Lo que paga al productor por kg verde
  costoTuesteKgCents: number      // Cobro de tostadora por kg
  costoBolsaUndCents: number      // Costo de bolsa/empaque por unidad
  margenPct: number               // 10 | 20 | 30 | 40 | 50
}

export interface ProductoONE {
  id: string
  caficultorId: string            // FK → one_usuarios (rol=caficultor)
  caficultorNombre: string        // Desnormalizado para queries rápidas
  caficultorRegion?: string       // Desnormalizado para agrupar en carrito

  // Identidad del café
  nombre: string                  // "Bourbon Lavado — Los Alisos"
  variedad: string                // "Bourbon"
  proceso: ProcesoONE
  presentacion: PresentacionONE  // 'tostado_grano' | 'tostado_molido'
  tipoCafe?: TipoCafeONE         // Campo Firestore: 'verde' | 'tostado' | 'tostado_molido' | etc.
  nivelTueste: NivelTuesteONE    // definido por el caficultor según variedad/proceso
  altitudMsnm: number
  cosecha: string                 // "06/2026"
  notasSabor: string[]            // ["durazno", "panela", "chocolate"] — verificados post-tueste
  descripcion: string             // Texto libre ~50 palabras

  // Calidad (referencial, sin Q-Grader por ahora)
  puntajeReferencial?: number     // ~86 pts — declarado por caficultor
  notaReferencial: string         // "Puntaje referencial — certificación independiente próximamente"
  // CAL-02 guard: el backend debe serializar puntajeReferencial SOLO si existe evidencia N2/N3 con
  // estado APPROVED. Para defensa en frontend, estos campos opcionales permiten una verificación
  // adicional cuando el backend los proporciona.
  evidenciaNivel?: 'N1' | 'N2' | 'N3'       // Nivel máximo de evidencia APPROVED asociada al lote
  evidenciaStatus?: 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED' | 'DISPUTED'  // Estado de la evidencia de mayor nivel

  // Costos privados — solo visibles para el caficultor en su portal
  costos: CostosProductoONE

  // Precio base por kg en centavos (ej: 5000 = S/50.00/kg)
  // Los formatos (250g, 500g, 1kg, 5kg) se calculan en el frontend desde este valor
  precioBaseKgCents: number

  // Stock
  kgDisponibles: number
  kgReservados: number

  status: StatusProductoONE
  revisadoAt?: string             // ISO — última revisión del admin (aprobarLote / rechazarLote)
  /** Muestras que ofrece el caficultor (MUE-03). `precio` en soles; `peso` como «200g». */
  muestras?: { on?: boolean; costo?: 'gratis' | 'pagada'; precio?: number; peso?: string; stock?: number; ultimaMuestraId?: string } | null
  rejectionReason?: string        // Solo presente cuando status === 'rechazado' y fraud:false
  pricingMode?: 'FIXED' | 'NEGOTIABLE'  // NEGOTIABLE habilita flujo de cotización B2B
  kgMinPedido?: number            // Volumen mínimo del lote verde, lo define el caficultor (PR-05)
  pedidoMin?: number | null       // El mismo mínimo, con el nombre que guarda "Agregar lote"
  pesosVentaKg?: number[]         // Café verde: pesos en que lo vende el caficultor (ver pesos.ts)
  formatosDisponibles?: FormatoONE[]    // Presentaciones que ofrece (solo tostado/molido)
  fotos: string[]                 // URLs Firebase Storage (hasta 5)
  foto: string                    // Foto principal (primera de fotos o legacy)

  createdAt: string
  updatedAt: string
}

// Helper: calcula precio de una presentación a partir de precioBaseKgCents
export function calcPrecio(precioBaseKgCents: number, presentacionKg: number, descuentoPct = 0): number {
  const precio = precioBaseKgCents * presentacionKg
  return Math.round(precio * (1 - descuentoPct / 100))
}

// Presentaciones disponibles con sus kg equivalentes
export const PRESENTACIONES = [
  { label: '250g', kg: 0.25, presentacion: '250g' },
  { label: '500g', kg: 0.5,  presentacion: '500g' },
  { label: '1kg',  kg: 1.0,  presentacion: '1kg'  },
  { label: '5kg',  kg: 5.0,  presentacion: '5kg'  },
] as const

// FIXED → presentaciones pequeñas B2C/B2B; NEGOTIABLE → volúmenes B2B (PR-05)
export type FormatoONE = '250g' | '500g' | '1kg' | '5kg' | '10kg' | '20kg' | '1quintal' | '1saco' | `${number}kg`

// ─── PEDIDO ──────────────────────────────────────────────────────────────────

export type PagoStatusONE = 'pendiente' | 'voucher_subido' | 'verificado' | 'rechazado'
export type LogisticaStatusONE = 'preparando' | 'en_agencia' | 'entregado' | 'en_disputa' | 'resuelto_ok'
// 'servientrega' ya no se ofrece (no está en la lista de agencias): solo queda para leer pedidos antiguos.
export type AgenciaONE = 'olva' | 'shalom' | 'cruz_del_sur_cargo' | 'otra' | 'servientrega'

export interface ItemPedidoONE {
  productoId: string
  productoNombre: string
  caficultorId: string            // FK → one_usuarios (rol=caficultor)
  caficultorNombre: string
  presentacion: FormatoONE        // '250g' | '500g' | '1kg' | '5kg' (alineado con Android)
  qty: number                     // Número de unidades de la presentación
  unitCents: number               // Precio unitario en centavos
  subtotalCents: number
  tipoCafe?: TipoCafeONE          // Denormalizado del producto — 'verde' detecta B2B para plan de pagos
  menuId?: string                 // FK → one_menus (si viene de "Reponer menú")
}

export interface PedidoONE {
  id: string                      // ONE-{año}-{4 dígitos random}

  // Nuevo modelo: un caficultor por pedido
  caficultorId?: string           // FK → one_usuarios (rol=caficultor) — requerido en modelo nuevo

  // Grupo de checkout (cuando se compraron productos de múltiples caficultores)
  grupoCheckoutId?: string        // Formato: "grupo-{timestamp}-{negocioId.slice(0,6)}"
  subPedidoLetra?: string         // 'A' | 'B' | 'C' | ... — orden dentro del grupo

  // Comprador (negocio)
  negocioId: string               // FK → one_usuarios (rol=buyer_b2b | buyer_b2c)
  negocioNombre: string
  negocioEmail: string
  negocioTelefono: string
  negocioRazonSocial?: string     // Razón social empresa B2B
  negocioRuc?: string             // RUC empresa B2B
  tipoComprobante?: 'boleta' | 'factura'   // una empresa siempre pide factura
  comprador?: CompradorPedidoONE  // B2C: nombre y documento para la boleta
  quienRecoge?: QuienRecogeONE    // B2B: quién recoge o recibe; el comprador lo cambia hasta el despacho
  validacionB2b?: 'PENDIENTE_VALIDACION' | 'APROBADA' | 'RECHAZADA'  // B2B-06: primer pedido de una empresa

  // Datos del local
  nombreLocal: string             // "Café El Origen"
  distritoLocal: string           // "Miraflores"

  items: ItemPedidoONE[]
  caficultorIds?: string[]        // caficultores de las líneas; las reglas dejan leer el pedido a cada uno

  // Totales
  subtotalCents: number
  deliveryCents: number
  seguroCargaCents?: number       // Seguro de carga B2B (SEG-03); ya incluido en totalCents
  totalCents: number
  rolComprador?: 'buyer_b2c' | 'buyer_b2b'

  // Pago
  metodoPago: 'yape' | 'transferencia' | 'culqi'
  pagoStatus: PagoStatusONE
  // Cobro con tarjeta: solo lo escribe la Lambda culqi-pagar
  culqiChargeId?: string
  culqiMontoCents?: number
  culqiPagadoAt?: unknown
  voucherUrl?: string

  // Logística
  direccionEntrega?: string
  logisticaStatus: LogisticaStatusONE
  notasEntrega?: string
  disputaId?: string
  // Resumen de la resolución del reclamo (lo escribe el admin al ejecutar la decisión)
  resolucionDisputa?: {
    estado: 'RESUELTO_COMPRADOR' | 'RESUELTO_CAFICULTOR'
    refundPct?: number
    montoReembolsoCents?: number
    seguroDevueltoCents?: number  // seguro de carga que vuelve al comprador (agencia sin servicio o sin indicar)
    resueltoAt: string
  }

  // Envío por agencia
  agencia?: AgenciaONE
  codigoAgencia?: string
  fotoDespacho?: string
  fotoEmbalajeUrl?: string        // foto del paquete embalado antes de despachar (SEG-07)
  valorDeclaradoEnAgencia?: boolean  // check opcional en B2C sobre el umbral (SEG-06)
  valorDeclaradoAt?: string
  // Seguro de carga B2B ≥ umbral (SEG-03/05). Lo paga el comprador; el caficultor lo compra en ventanilla.
  seguroCarga?: {
    pct: number
    montoCents: number
    estado: 'PENDIENTE' | 'DECLARADO' | 'SIN_SERVICIO'
    fotoGuiaUrl?: string          // guía con el valor declarado
    resueltoAt?: string
  }
  recepcionConfirmada: boolean

  // DEPRECATED — modelo anterior (pedido multi-caficultor). Mantener por compatibilidad con pedidos legacy.
  // En el modelo nuevo cada pedido tiene un solo caficultor — usar caficultorId en raíz.
  envioDetalle?: Record<string, {
    tipo: 'agencia' | 'domicilio'
    agencia?: string
    costoCents: number
    gratis: boolean
    /** Más de 5 kg o agencia sin precio en línea: el comprador paga el envío en la agencia. */
    pagoAlRecoger?: boolean
    estimadoCents?: number          // precio referencial, no se cobró
    cotizacionId?: string           // one_cotizaciones_flete
    destinoUbigeo?: string          // distrito donde se recoge o se entrega
    destinoTexto?: string           // «Miraflores, Lima, Lima»
    agenciaNombre?: string          // nombre visible; en domicilio, la que hace la entrega
    costoAgenciaCents?: number      // lo que cobra la agencia, sin el margen
    agenciaOrigen?: { nombre: string; direccion: string }    // dónde lo deja el caficultor
    agenciaDestino?: { nombre: string; direccion: string }   // dónde lo recoge el comprador
  }>

  // DEPRECATED — modelo anterior (pedido multi-caficultor). Mantener por compatibilidad con pedidos legacy.
  // En el modelo nuevo la logística vive en los campos raíz del pedido (logisticaStatus, codigoAgencia, etc.)
  enviosCaficultor?: Record<string, {
    codigoAgencia: string
    agencia?: AgenciaONE
    fotoDespacho?: string
    fotoEmbalajeUrl?: string
    logisticaStatus: LogisticaStatusONE
    enAgenciaAt?: string          // cuándo lo dejó en la agencia
    guia?: GuiaEnvioONE           // Shalom y Olva: datos de la guía (src/one/guia.ts)
    claveRecojo?: string          // opcional: la que puso el caficultor en la agencia; el comprador la necesita para recoger
  }>

  // Seguimiento por caficultor. Solo lo escribe el servidor (jobs/pedidos) con lo que responde el courier.
  rastreo?: Record<string, {
    estado: 'PREPARING' | 'IN_TRANSIT' | 'AT_AGENCY' | 'DELIVERED' | 'REJECTED' | 'UNKNOWN'
    textoCourier?: string
    entregadoAt?: string          // inicio de los 7 días de la confirmación automática (ESC-02)
    consultadoAt: string
  }>
  // Pasaron 7 días del despacho sin saber si llegó, o el courier lo devolvió: lo revisa el admin.
  revisionEntrega?: {
    estado: 'PENDIENTE' | 'RESUELTA'
    motivo: 'SIN_CONFIRMAR' | 'DEVUELTO' | 'FECHA_INCOHERENTE'
    desde: string
  }

  // Kit de identidad
  kitGenerado: boolean
  kitId?: string                  // FK → one_kits

  // Calificación post-entrega
  calificado: boolean
  calificacionId?: string

  esKitProveedor: boolean

  // Escrow (ESC-04): estado financiero de la custodia de fondos
  escrowStatus?: 'HELD' | 'RELEASED' | 'REFUNDED' | 'DISPUTED'

  // Cancelación (US-447): solo desde PAID, antes de despacho
  origenCotizacion?: string       // cotización aceptada de la que nació el pedido (createPedidoFromCotizacion)
  cancelado?: boolean
  motivoCancelacion?: string
  cancellationReason?: string    // "BUYER_REQUEST" | "SELLER_CANCELLED" | "PAYMENT_EXPIRED" | "ADMIN"
  canceladoAt?: string

  isReposicion?: boolean
  reposicionIds?: string[]

  // ORD-02: expiresAt = createdAt + 24h — comprador tiene 24h para subir voucher
  expiresAt?: string
  expiraAt?: string               // lo mismo, en los pedidos que nacen de una cotización (72 h)

  createdAt: string
  updatedAt: string
}

// ─── USUARIO ─────────────────────────────────────────────────────────────────

export type RolONE = 'buyer_b2c' | 'buyer_b2b' | 'seller' | 'admin'
export type EtapaNegocio = 'planificando' | 'proxima_apertura' | 'abierto'

// Estado de aprobación B2B — controlado solo por admin (US-02)
export type EstadoAprobacionB2B = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

// TRIB-04: modalidad tributaria del caficultor
export type TipoRegistroCaficultor = 'SOLO_DNI' | 'RUC_PROPIO' | 'COOPERATIVA'

export interface ConsumidorB2C {
  dni?: string
  dirEntrega?: string | null
  referencia?: string | null
  favoritosIds?: string[]
}

export interface DireccionEnvioONE {
  id: string
  tipo: string               // 'local' | 'domicilio' | 'almacen'
  nombre: string
  direccion: string
  distrito: string
  provincia: string
  departamento: string
  codigoPostal: string
  referencia: string
  telefono: string
  esPrincipal: boolean
}

export interface NegocioB2B {
  nombreLocal: string
  distritoLocal: string
  fotoLocal?: string
  descripcion?: string
  etapa: EtapaNegocio
  fechaAperturaEstimada?: string
  pedidoIds: string[]
  scoreConfianza?: number
  totalCalificaciones?: number
  direcciones?: DireccionEnvioONE[]
}

export interface CuentaBancariaB2B {
  banco: string
  tipoCuenta: 'corriente' | 'ahorros'
  numeroCuenta: string
  cci: string
  titular: string
  guardadoAt: string
}

export interface DocsB2B {
  fichaSunatUrl?: string
  poderNotarialUrl?: string
  contratoEscaneadoUrl?: string
  enviadoAt?: string
}

export interface EncargadoCompraB2B {
  dni: string                        // 8 dígitos
  nombre: string
  cargo?: string
  whatsapp?: string
}

/** Datos que el checkout B2B junta además del RUC, la razón social y la Ficha RUC. */
export interface DatosEmpresaExtra {
  dirFiscal: string
  encargado: EncargadoCompraB2B
  razonSocialManual?: boolean
}

/** Firma del contrato de comprador: quién aceptó, por qué empresa y qué versión. La hora la pone el servidor. */
export interface ContratoFirmadoB2B {
  version: string
  nombre: string
  dni: string
  cargo: string
  ruc: string
  razonSocial: string
  firmadoAt: { toDate?: () => Date } | null
}

export interface EmpresaB2B {
  ruc: string                        // 11 dígitos, validado SUNAT · único en el sistema (REG-02) · fuente única del RUC B2B (no usar negocio.ruc)
  razonSocial: string                // Auto-completado SUNAT
  razonSocialManual?: boolean        // SUNAT no respondió en el registro: la escribió la persona (verificar)
  dirFiscal: string
  dirEnvio: string
  encargado?: EncargadoCompraB2B       // quien compra a nombre de la empresa (B2B-06)
  contactoNombre?: string            // representante y correo que guarda la app Android en Datos de empresa
  contactoEmail?: string
  fichaRucUrl?: string               // Ficha RUC enviada al pedir la validación
  estadoAprobacion: EstadoAprobacionB2B
  aprobadoPor?: string               // uid del admin que aprobó/rechazó
  aprobadoAt?: string
  motivoRechazo?: string
  solicitudAt: string                // Fecha de envío de la solicitud
  cuentaBancaria?: CuentaBancariaB2B
  docs?: DocsB2B
  contrato?: ContratoFirmadoB2B      // aceptación del contrato de comprador; una vez firmado no se cambia
}

export interface UsuarioONE {
  uid: string
  rol: RolONE
  nombre: string
  email?: string
  telefono?: string
  /** Correo de Google con el que pidió probar la app Android. Lo escribe la Lambda invitarApp; `enviadaAt`: la invitación salió. */
  appAndroid?: { correo: string; enviadaAt?: unknown }

  // Solo para buyer_b2c (consumidor final)
  consumidor?: ConsumidorB2C

  // Solo para buyer_b2b (comprador comercial — datos del local/cafetería)
  negocio?: NegocioB2B

  // Solo para buyer_b2b (datos fiscales — requiere aprobación admin)
  empresa?: EmpresaB2B

  // Solo para seller (caficultor)
  caficultor?: {
    region: string
    distrito: string
    altitudMsnm?: number
    historia?: string
    foto?: string
    coordenadas?: { lat: number; lng: number }
    activo: boolean
    proceso?: string
    kgDisponibles?: number
    cci?: string                      // cuenta de cobro: CCI propio, a su nombre, en todas las modalidades (ESC-06)
    numeroYape?: string               // opcional (SOLO_DNI y RUC_PROPIO); no es la cuenta de cobro
    banco?: string
    numeroCuenta?: string
    // Identidad y modalidad tributaria (TRIB-04 · REG-01→REG-04)
    dni?: string                                   // inmutable — reservado en one_documentos (DNI_)
    tipoRegistroCaficultor?: TipoRegistroCaficultor
    ruc?: string                                   // solo RUC_PROPIO — reservado (RUC_)
    rucCooperativa?: string                        // solo COOPERATIVA — RUC 20 compartido, NO reservado (REG-03)
    // TRIB-01: habilitación progresiva para vender café tostado (TYPE_B) o molido (TYPE_C).
    // El dueño solo puede dejarla en PENDING_REVIEW; APPROVED/REJECTED los pone el admin.
    tostadoValidationStatus?: TostadoValidationStatus
    habilitacionTostado?: HabilitacionTostado
  }

  createdAt: string

  // KYC — verificación de identidad caficultor
  estadoKyc?: 'PENDING_REVIEW' | 'ACTIVO' | 'RECHAZADO'
  fotoDniUrl?: string
  fotoSelfieUrl?: string
  // Web: rutas privadas priv:// (archivosPrivados.ts); antes, gs:// de Storage
  kycDocs?: { anverso?: string; reverso?: string; selfie?: string; submittedAt?: unknown }
  kycConsentimiento?: { aceptado: boolean; version: string; canal: "web" | "android"; fecha?: unknown }
}

// Vista para el panel admin (incluye datos B2B resumidos)
export interface SolicitudB2B {
  uid: string
  nombre: string
  email: string
  telefono?: string
  empresa: EmpresaB2B
  createdAt: string
}

// ─── KIT DE IDENTIDAD ────────────────────────────────────────────────────────

export interface ProductoEnKitONE {
  caficultorNombre: string
  caficultorFoto: string
  caficultorRegion: string
  caficultorAltitud: number
  caficultorHistoria: string
  productoNombre: string
  variedad: string
  proceso: string
  notasSabor: string[]
  puntajeReferencial?: number
}

export interface KitIdentidadONE {
  id: string
  pedidoId: string                // FK → one_pedidos
  negocioId: string
  nombreLocal: string

  productos: ProductoEnKitONE[]

  menuPdfUrl?: string
  fichasUrl?: string
  qrUrl?: string
  instagramPackUrl?: string

  createdAt: string
}

// ─── INPUTS PARA CREAR ───────────────────────────────────────────────────────

/** Comprador B2C tal como lo llena en el checkout (boleta). Lo ven el comprador, sus caficultores y el admin. */
export interface CompradorPedidoONE {
  nombre: string
  apellidos: string
  telefono: string
  tipoDocumento: 'DNI' | 'CE' | 'Pasaporte'
  documento: string
  consentimientoOfertas: boolean
  consentimientoPerfiles: boolean
}

/** Quién recoge en la agencia o recibe el paquete. El caficultor da estos datos al despachar. */
export interface QuienRecogeONE {
  nombre: string
  dni: string
  telefono: string
}

export interface CreatePedidoInput {
  negocioId: string
  negocioNombre: string
  negocioEmail: string
  negocioTelefono: string
  negocioRazonSocial?: string
  negocioRuc?: string
  tipoComprobante?: 'boleta' | 'factura'   // una empresa siempre pide factura
  nombreLocal: string
  distritoLocal: string
  items: Omit<ItemPedidoONE, 'subtotalCents'>[]
  metodoPago: 'yape' | 'transferencia' | 'culqi'
  direccionEntrega?: string
  agencia?: AgenciaONE
  esKitProveedor: boolean
  isReposicion?: boolean
  reposicionIds?: string[]
  envioDetalle?: PedidoONE['envioDetalle']
  deliveryCentsOverride?: number
  // Nuevo modelo: campos para pedido por caficultor
  caficultorId?: string           // El único caficultor de este pedido (nuevo modelo)
  grupoCheckoutId?: string        // ID compartido entre pedidos del mismo checkout
  subPedidoLetra?: string         // 'A', 'B', 'C'... — orden dentro del grupo
  fichaRucUrl?: string            // URL Cloudinary de la ficha RUC para validación B2B
  rolComprador?: 'buyer_b2c' | 'buyer_b2b'  // decide si aplica el seguro de carga (SEG-02/03)
  // B2B-06: primer pedido de una empresa aún no aprobada. No se cobra hasta que el job nocturno la valide.
  validacionB2b?: 'PENDIENTE_VALIDACION'
  comprador?: CompradorPedidoONE  // B2C: datos para la boleta
  quienRecoge?: QuienRecogeONE    // B2B: sin él, recoge el comprador
}

export interface CreateUsuarioInput {
  uid: string
  rol: RolONE
  nombre: string
  email?: string
  telefono?: string
  consumidor?: ConsumidorB2C
  negocio?: NegocioB2B
  empresa?: EmpresaB2B
  caficultor?: UsuarioONE['caficultor']
  estadoKyc?: 'PENDING_REVIEW' | 'ACTIVO' | 'RECHAZADO'
  fotoDniUrl?: string
  fotoSelfieUrl?: string
}

// ─── CALIFICACIONES ──────────────────────────────────────────────────────────

// Negocio califica al caficultor después de recibir el pedido
export interface CalificacionCaficultor {
  id: string
  pedidoId: string                // FK → one_pedidos (1 calificación por pedido)
  caficultorId: string            // FK → one_usuarios (rol=caficultor)
  negocioId: string               // FK → one_usuarios (rol=buyer_b2b | buyer_b2c)
  negocioNombre: string           // Desnormalizado
  nombreLocal: string             // Negocio que califica
  estrellas: 1 | 2 | 3 | 4 | 5
  comentario?: string
  createdAt: string
}

// Cliente final califica la cafetería desde PerfilCaficultor (QR en la mesa)
export interface CalificacionCafeteria {
  id: string
  caficultorId: string
  productoId?: string
  nombreLocal: string
  distritoLocal: string
  estrellas: 1 | 2 | 3 | 4 | 5
  comentario?: string
  createdAt: string
}

export interface CreateCalificacionCaficultorInput {
  pedidoId: string
  caficultorId: string
  negocioId: string
  negocioNombre: string
  nombreLocal: string
  estrellas: 1 | 2 | 3 | 4 | 5
  comentario?: string
}

export interface CreateCalificacionCafeteriaInput {
  caficultorId: string
  productoId?: string
  nombreLocal: string
  distritoLocal: string
  estrellas: 1 | 2 | 3 | 4 | 5
  comentario?: string
}

// ─── CHAT / MENSAJES ─────────────────────────────────────────────────────────

export type AutorMensajeONE = 'buyer_b2b' | 'seller'

export interface MensajePedidoONE {
  id: string
  pedidoId: string
  caficultorId?: string            // hilo por caficultor (multi-vendor)
  autorId: string                  // uid del remitente
  autorNombre: string
  autorRol: AutorMensajeONE
  texto: string
  imageUrl?: string                // imagen adjunta opcional
  tipo: 'texto' | 'tracking' | 'imagen'
  createdAt: string
}

export interface SendMensajeInput {
  pedidoId: string
  caficultorId?: string
  autorId: string
  autorNombre: string
  autorRol: AutorMensajeONE
  texto: string
  imageUrl?: string
  tipo?: MensajePedidoONE['tipo']
}

// ─── LOGÍSTICA CAFICULTOR ─────────────────────────────────────────────────────

export interface AgenciaLogisticaONE {
  id: string
  nombre: string
  direccion?: string
  horario?: string
  permiteRecojo?: boolean      // si el comprador puede recoger en esta agencia (sin el campo: sí)
  permiteDomicilio?: boolean   // si esta agencia también hace entrega a domicilio
  precioDomicilioSoles?: number  // lo que cobra el caficultor por esa entrega (hasta 5 kg); sin precio no se ofrece
  diasMin?: number             // tiempo estimado mínimo de tránsito (días hábiles)
  diasMax?: number             // tiempo estimado máximo de tránsito (días hábiles)
}

export interface UbigeoONE {
  id: string
  departamento: string
  provincia: string
  distrito: string
  agencias: AgenciaLogisticaONE[]
}

export interface LogisticaCaficultorONE {
  ubigeo: string
  departamento: string
  provincia: string
  distrito: string
  origenTexto: string
  agencias: string[]                          // IDs de agencias activas
  agenciasMap: Record<string, string>         // id → nombre
  agenciasActivas: Record<string, boolean>
  agenciasPermiteDomicilio: Record<string, boolean>  // legacy — usar AgenciaLogisticaONE.permiteDomicilio
  agenciasDetalle?: Record<string, AgenciaLogisticaONE>  // id → detalle completo (días, domicilio)
  // Envío gratis a agencia, por tipo de café (SHP-03). gratisAgencia*: un solo número para los dos, de antes de separarlos
  gratisTostadoActivo?: boolean
  gratisTostadoKg?: number
  gratisVerdeActivo?: boolean
  gratisVerdeKg?: number
  gratisAgenciaActivo?: boolean
  gratisAgenciaKg?: number
  gratisDomicilioActivo?: boolean
  gratisDomicilioKg?: number
  tarifaFijaAgenciaSoles?: number
  tarifaFijaDomicilioSoles?: number
}

export interface SaveLogisticaInput {
  caficultorId: string
  ubigeo: string
  departamento: string
  provincia: string
  distrito: string
  agencias: string[]
  agenciasMap: Record<string, string>
  agenciasActivas: Record<string, boolean>
  agenciasPermiteDomicilio: Record<string, boolean>
  agenciasDetalle?: Record<string, AgenciaLogisticaONE>
  // Envío gratis a agencia, por tipo de café (SHP-03). gratisAgencia*: un solo número para los dos, de antes de separarlos
  gratisTostadoActivo?: boolean
  gratisTostadoKg?: number
  gratisVerdeActivo?: boolean
  gratisVerdeKg?: number
  gratisAgenciaActivo?: boolean
  gratisAgenciaKg?: number
  gratisDomicilioActivo?: boolean
  gratisDomicilioKg?: number
  tarifaFijaAgenciaSoles?: number
  tarifaFijaDomicilioSoles?: number
}



export interface PreparacionMenu {
  nombre: string                        // "Espresso", "V60", "Cold Brew"
  precio: number                        // En soles (ej: 12)
  metodo: string                        // "Espresso", "Filtrado V60", etc.
  categoria: 'ESPRESSO' | 'FILTER' | 'FRÍO'
  caficultorNombre: string              // "Aydé Lloclla Díaz"
  origen: string                        // "Geisha Natural · Aydé Lloclla · Cajamarca"
  notas: string[]                       // ["durazno", "panela", "jazmín"]
}

export interface MenuONE {
  id: string
  negocioId: string               // FK → one_usuarios (rol=buyer_b2b | buyer_b2c)
  nombre: string
  descripcion?: string
  cafesIds: string[]
  preparaciones: PreparacionMenu[]
  activo: boolean
  qrUrl: string
  createdAt: string
  updatedAt: string
}

export interface CreateMenuInput {
  negocioId: string
  nombre: string
  descripcion?: string
  cafesIds: string[]
  preparaciones?: PreparacionMenu[]
}

// ─── COTIZACIONES B2B ─────────────────────────────────────────────────────────
// Flujo: negocio solicita → caficultor responde → hasta 3 rondas (US-B2B-04/05)

export type EstadoCotizacion =
  | 'ENVIADA'        // negocio envió solicitud inicial
  | 'RESPONDIDA'     // caficultor respondió (precio final o contraoferta del caficultor)
  | 'CONTRAOFERTA'   // comprador contraofertó (la pelota está en el caficultor)
  | 'ACEPTADA'       // negocio aceptó la oferta del caficultor
  | 'RECHAZADA'      // cualquiera rechazó en alguna ronda
  | 'EXPIRADA'       // sin respuesta en 7 días

export type MetodoPagoTrato = PedidoONE['metodoPago']

/** Entrega acordada en una ronda y lo que paga el negocio por ella. */
export interface EnvioRonda {
  modo: 'agencia' | 'domicilio'
  agenciaId?: string
  agenciaNombre?: string
  direccion?: string
  costoCents: number
  /** recoger: el negocio lo paga en la agencia. no_disponible: no se puede enviar así la oferta (errorOferta), nunca se guarda. */
  estado: 'gratis' | 'tarifa' | 'coordinar' | 'recoger' | 'no_disponible'
  destinoTexto?: string              // muestras a agencia: distrito y sede donde se recoge
  cotizacionId?: string              // muestras: one_cotizaciones_flete con la que se calculó
  ajustado?: boolean                 // el caficultor cambió el costo en su contraoferta (hoy, solo para incluirlo gratis)
}

export interface RondaCotizacion {
  ronda: number                      // 1, 2 o 3
  autorRol: 'buyer_b2b' | 'seller'
  kgSolicitados: number
  precioOfertadoCents: number        // precio por kg en centavos
  plazoEntrega: string               // "7 días", "10-15 días"
  mensaje?: string
  envio?: EnvioRonda                 // sin valor en ofertas anteriores a diciembre 2026 o hechas en Android
  metodoPago?: MetodoPagoTrato
  createdAt: string
}

export interface CotizacionONE {
  id: string
  productoId: string
  productoNombre: string
  caficultorId: string
  caficultorNombre: string
  negocioId: string
  negocioNombre: string
  negocioRazonSocial?: string        // razón social de la empresa B2B
  negocioRuc?: string                // RUC empresa B2B (B2B-05 / TRIB-02)
  estado: EstadoCotizacion
  rondas: RondaCotizacion[]
  rondaActual: number                // 1–3
  precioListaCents?: number          // precio por kg del lote al abrir la negociación (OFR-05)
  expiraAt?: string | null           // ISO — 48 h para responder (OFR-02); null al ACEPTAR/RECHAZAR
  pedidoId?: string                  // si se convirtió en pedido
  muestraId?: string                 // muestra catada de la que nació la oferta (MUE-08)
  createdAt: string
  updatedAt: string
}

export interface CreateCotizacionInput {
  productoId: string
  productoNombre: string
  caficultorId: string
  caficultorNombre: string
  negocioId: string
  negocioNombre: string
  negocioRazonSocial?: string
  negocioRuc?: string               // RUC empresa B2B — forwarded to pedido on accept
  kgSolicitados: number
  precioOfertadoCents: number
  plazoEntrega: string
  mensaje?: string
  precioListaCents?: number
  envio?: EnvioRonda
  metodoPago?: MetodoPagoTrato
  /** Muestra catada (pasa a «ofertada») o ya ofertada del mismo lote. */
  muestra?: Pick<Muestra, 'id' | 'estado'>
}

export interface ResponderCotizacionInput {
  cotizacionId: string
  autorRol: 'buyer_b2b' | 'seller'
  accion: 'aceptar' | 'rechazar' | 'contraofertar'
  kgSolicitados?: number
  precioOfertadoCents?: number
  plazoEntrega?: string
  mensaje?: string
  envio?: EnvioRonda                 // sin valor: se mantiene la entrega y se recalcula su costo
  metodoPago?: MetodoPagoTrato
}

// ─── PAGOS CAFICULTOR ─────────────────────────────────────────────────────────
// Registro de cada pago liberado por TW al caficultor (custodia → pago)

export type EstadoPagoCaficultor = 'PENDIENTE' | 'LIBERADO' | 'RETENIDO' | 'ANULADO'  // ANULADO: reclamo con reembolso total
// ESC-05 INVARIANTE: caficultor recibe solo vía transferencia bancaria (BCP/Interbank/BN) — sin Yape
export type MetodoPagoCaficultor = 'transferencia_bcp' | 'transferencia_interbank' | 'transferencia_bn'

export interface PagoCaficultorONE {
  id: string
  caficultorId: string
  pedidoId: string
  pedidoRef: string                  // e.g. "ONE-2026-0042"
  negocioNombre: string
  caficultorNombre?: string
  montoBrutoCents: number            // Total del pedido
  montoNetoCents: number             // Después de comisión TW (fase 1 = mismo)
  comisionPct?: number               // % de comisión aplicado al crear el cobro (ONE_CONFIG.COMISION_PORCENTAJE)
  comisionCents?: number             // Comisión TW en céntimos
  estado: EstadoPagoCaficultor
  metodoPago?: MetodoPagoCaficultor
  cuentaDestino?: string             // CCI (BCP/Interbank/BN) — ESC-05: solo transferencia bancaria
  liberadoPor?: string               // UID del admin que liberó
  liberadoAt?: string                // ISO
  constanciaUrl?: string             // Constancia de la transferencia (imagen o PDF), obligatoria al liberar
  numeroOperacion?: string           // N.º de operación bancaria de la transferencia
  reembolsoCents?: number            // descontado del cobro por un reclamo resuelto a favor del comprador
  // Seguro de carga B2B (SEG-05): lo pagó el comprador; se suma al cobro solo si el caficultor declaró el valor
  seguroCargaCents?: number
  seguroCargaEstado?: 'PENDIENTE' | 'ABONADO' | 'DEVUELTO_COMPRADOR'
  motivo?: string                    // Si está retenido: motivo
  // Plan de pagos (Regla de los Dos Candados + Regla del Calendario)
  tipoPago?: 'B2C' | 'B2B'
  muestraId?: string                 // cobro de una muestra: pedidoId lleva el id de la muestra
  fechaPagoEstimada?: string         // ISO — estimada al verificar voucher
  fechaPagoPrometida?: string        // ISO — definitiva al confirmar recepción
  createdAt: string
}

// ─── EVIDENCIAS / REVIEWER ───────────────────────────────────────────────────
// Gestión N1/N2/N3 de evidencias de calidad para lotes (US-27, US-33)

export type NivelEvidencia = 'N1' | 'N2' | 'N3'
export type EstadoEvidencia =
  | 'PENDING_REVIEW'   // Subida por caficultor, esperando revisión
  | 'APPROVED'         // Aprobada por reviewer
  | 'REJECTED'         // Rechazada con motivo
  | 'DISPUTED'         // Caficultor apeló el rechazo

export interface EvidenciaONE {
  id: string
  productoId: string
  productoNombre: string
  caficultorId: string
  caficultorNombre: string
  nivel: NivelEvidencia              // Paso para el que se subió (src/one/evidencias.ts)
  tipoDocumento?: string             // Código de TIPOS (evidencias.ts); falta en evidencias antiguas
  emisor?: string                    // Laboratorio, cooperativa, catador…
  fechaDocumento?: string            // YYYY-MM-DD
  titulo: string                     // Nombre que da el caficultor
  descripcion?: string
  archivoUrl: string                 // URL Firebase Storage
  archivoTipo: 'imagen' | 'pdf'
  estado: EstadoEvidencia
  revisadoPor?: string               // UID del reviewer
  revisadoAt?: string                // ISO
  motivoRechazo?: string
  aiSuggest?: string                 // Sugerencia automática del sistema
  createdAt: string
  updatedAt: string
}

/** one_fichas_lote/{productoId}: lo verificado de un lote. Lo escribe el admin; lo leen negocios aprobados y el dueño. */
export interface FichaLoteONE {
  productoId: string
  caficultorId: string
  nivel: NivelEvidencia
  documentos: { evidenciaId: string; tipo: string; emisor: string; fecha: string }[]
  datos: { humedad?: number; criba?: number; rendimiento?: number; puntaje?: number }
  updatedAt: string
}

export interface AprobarEvidenciaInput {
  evidenciaId: string
  reviewerUid: string
  tipo: string
  emisor: string
  fecha: string
  datos: FichaLoteONE['datos']
}

export interface RechazarEvidenciaInput {
  evidenciaId: string
  reviewerUid: string
  motivo: string
}

// ─── RECLAMOS / DEVOLUCIONES ─────────────────────────────────────────────────
// Negocio reporta problema → TW intermedia → resolución en ≤48h

export type TipoReclamo =
  | 'producto_danado'       // Café llegó dañado o deteriorado
  | 'cantidad_incorrecta'   // Faltan unidades o kg
  | 'producto_incorrecto'   // Enviaron producto diferente al pedido
  | 'calidad_no_corresponde' // Calidad real difiere de la descripción
  | 'entrega_tardía'        // Superó el plazo acordado
  | 'otro'

export type EstadoReclamo =
  // ── Estados v1 (compatibilidad) ────────────────────────────────────────────
  | 'ABIERTO'               // Recién reportado, pendiente de revisión TW
  | 'EN_REVISION'           // TW está evaluando
  | 'ESPERANDO_INFO'        // TW pide más info al negocio
  | 'RESUELTO_FAVOR'        // Resuelto a favor del negocio (reembolso/reenvío)
  | 'RESUELTO_PARCIAL'      // Resolución parcial acordada
  | 'CERRADO'               // Sin proceder (improcedente o plazo expirado)
  // ── Estados v2.0 — Modelo operativo ────────────────────────────────────────
  | 'ESCALADO'              // Escalado a revisor especial
  | 'DECISION_PENDIENTE'    // Decisión tomada, pendiente de ejecución
  | 'RESOLUCION_COMPRADOR'  // Resolución a favor del comprador (en proceso)
  | 'RESOLUCION_CAFICULTOR' // Resolución a favor del caficultor (en proceso)
  | 'EJECUCION_FINANCIERA'  // Reembolso en proceso de pago
  | 'RESUELTO_COMPRADOR'    // Reembolso aprobado y ejecutado
  | 'RESUELTO_CAFICULTOR'   // Cerrado sin reembolso
  | 'EJECUCION_FALLIDA'     // Error en la ejecución del reembolso

export type ResolucionReclamo =
  | 'reembolso_total'
  | 'reembolso_parcial'
  | 'reenvio_producto'
  | 'descuento_proximo_pedido'
  | 'sin_lugar'

export interface ReclamoONE {
  id: string
  pedidoId: string
  pedidoRef: string               // e.g. "ONE-2026-0042"
  negocioId: string
  negocioNombre: string
  caficultorId: string
  caficultorNombre: string
  tipo: TipoReclamo
  descripcion: string
  fotosUrls: string[]             // hasta 3 fotos de evidencia
  estado: EstadoReclamo
  resolucion?: ResolucionReclamo
  // Plazo para la versión del caficultor: 24 horas hábiles (L-V, hora de Lima)
  plazoRespuestaCaficultorAt?: string
  plazoRespuestaCaficultorTs?: unknown   // mismo plazo como Timestamp, para las reglas de Firestore
  respuestaCaficultor?: {
    descripcion: string
    fotosUrls: string[]
    respondidoPor: string
    respondidoAt: string
  }
  humanDecision?: {
    decision: 'RESOLUCION_COMPRADOR' | 'RESOLUCION_CAFICULTOR'
    refundPct?: number
    notaInterna: string
    notaComprador?: string
    notaCaficultor?: string
    registradoPor: string
    registradoAt: string
  }
  financialExecution?: {
    status: 'LIBERACION_PROGRAMADA' | 'REEMBOLSO_MANUAL_PENDIENTE' | 'REEMBOLSADO' | 'FALLIDA'
    amountCents?: number            // total a devolver al comprador (reembolso + seguro de carga si aplica)
    seguroCargaCents?: number       // parte de amountCents que es el seguro de carga devuelto
    currency: 'PEN'
    executedAt?: string
    nota?: string
    error?: string
  }
  montoReembolsoCents?: number    // si aplica reembolso total/parcial
  notaTW?: string                 // Nota interna del admin al resolver
  creadoPor: string               // uid del negocio
  revisadoPor?: string            // uid del admin
  revisadoAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateReclamoInput {
  pedidoId: string
  pedidoRef: string
  negocioId: string
  negocioNombre: string
  caficultorId: string
  caficultorNombre: string
  tipo: TipoReclamo
  descripcion: string
  fotosUrls?: string[]
}

// ─── REPOSICIÓN / ABASTECIMIENTO ─────────────────────────────────────────────
// Solo para buyer_b2b APPROVED (ABAST-01)

export type FrecuenciaReposicion = 15 | 30 | 45 | 60

export interface ReposicionItemConfig {
  productoId: string
  productoNombre: string
  caficultorId: string
  activa: boolean
  frecuenciaDias: FrecuenciaReposicion
  cantidadUnidades: number
  presentacion: FormatoONE
  esTypeA: boolean
}

export type EstadoReposicion = 'ACTIVE' | 'PAUSED' | 'CANCELLED'

export interface ReposicionONE {
  id: string
  status: EstadoReposicion
  buyerId: string
  sellerId: string
  productoId: string
  productoNombre: string
  pedidoOrigenId: string
  frecuenciaDias: FrecuenciaReposicion
  cantidadUnidades: number
  presentacion: FormatoONE
  nextOrderDate: string
  createdAt: string
  updatedAt: string
}

export interface CreateReposicionInput {
  buyerId: string
  sellerId: string
  productoId: string
  productoNombre: string
  pedidoOrigenId: string
  frecuenciaDias: FrecuenciaReposicion
  cantidadUnidades: number
  presentacion: FormatoONE
}

// ─── Muestras ────────────────────────────────────────────────────────────────
// Estados y reglas: business-rules §10c. Los nombres anteriores (solicitada, enviada, evaluada, rechazada, expirada)
// se convierten al leer: ver normalizarEstado en src/one/muestras.ts.
export type EstadoMuestra = 'pendiente' | 'por_pagar' | 'preparando' | 'despachada' | 'recibida' | 'catada' | 'ofertada'
  | 'descartada' | 'declinada' | 'cancelada'

export interface Muestra {
  id: string
  // Empresa compradora (B2B)
  buyerId: string
  buyerNombre: string
  buyerContacto?: string
  // Caficultor
  caficultorId: string
  caficultorNombre: string
  finca?: string
  region?: string
  // Lote
  loteId: string
  loteNombre: string
  variedad?: string
  proceso?: string
  puntajeLote?: number           // puntaje de la ficha del lote al pedirla, si tiene evidencia verificada
  // Detalles de la muestra
  pesoGramos: number
  notaComprador?: string
  motivoDeclinacion?: string
  // Entrega y pago (MUE-04): muestra + envío se pagan juntos, solo si el caficultor acepta
  envio?: EnvioRonda
  costoMuestraCents: number
  totalCents: number
  metodoPago?: MetodoPagoTrato
  pagoStatus?: 'pendiente' | 'voucher_subido' | 'verificado' | 'rechazado'
  voucherUrl?: string
  culqiChargeId?: string
  culqiMontoCents?: number
  // Envío del caficultor
  codigoTracking?: string
  agenciaEnvio?: string
  // Estado
  estado: EstadoMuestra
  // Fechas (ISO)
  fechaSolicitud?: string
  fechaAceptada?: string
  fechaPreparando?: string       // pago confirmado
  fechaDespachada?: string
  fechaRecibida?: string
  fechaCatada?: string
  fechaCierre?: string           // ofertada, descartada, declinada o cancelada
  // Catación (la ven el negocio y el caficultor del lote; no cambia el puntaje del lote)
  cataPuntajeSca?: number
  cataSabores?: string[]
  cataNotes?: string
  ofertaId?: string
  createdAt: string
  updatedAt: string
}

export interface SolicitarMuestraInput {
  loteId: string
  buyerId: string
  buyerNombre: string
  buyerContacto?: string
  envio: EnvioRonda
  metodoPago: MetodoPagoTrato
  notaComprador?: string
}

// ─── Incidentes ───────────────────────────────────────────────────────────────

export type EstadoIncidente =
  | 'ABIERTO'
  | 'PENDIENTE_APROBACION'
  | 'EN_REVISION_MANUAL'
  | 'ESCALADO_DEV'
  | 'RESUELTO_PENDIENTE_MERGE'
  | 'RESUELTO'

export type UrgenciaIncidente = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAJA'
export type DestinatarioIncidente = 'operaciones' | 'desarrollo' | 'ambos'

export interface IncidenteONE {
  id: string
  tipo: 'usuario' | 'sistema'
  origen: 'whatsapp' | 'email' | 'job' | 'formulario'
  estado: EstadoIncidente
  severidad: UrgenciaIncidente
  categoria: string
  descripcion: string
  entidadAfectada?: { coleccion: string; id: string | null } | null
  repoAfectado?: string | null
  reportadoPor?: { uid?: string; nombre?: string; contacto?: string } | null
  aiAnalisis?: {
    destinatario: DestinatarioIncidente
    urgencia: UrgenciaIncidente
    esProblemaDesarrollo: boolean
    respuestaUsuarioPropuesta?: string | null
    accionSugerida: string
    razonamiento: string
    modelo: string
    clasificadoAt: string
  } | null
  githubIssueUrl?: string | null
  githubPrUrl?: string | null
  resolucion?: string | null
  createdAt: string
  updatedAt: string
}
