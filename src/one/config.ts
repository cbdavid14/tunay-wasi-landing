// TunayWasi ONE — constantes del modelo
// Modelo: caficultor tuesta, empaca y envía directo al negocio.
// TW es plataforma de conexión + pagos. No toca el café físicamente.

export const ONE_CONFIG = {
  // El caficultor fija su precioBaseKgCents ya incluyendo tueste y empaque.
  // TW no agrega costos de producción — ese costo es responsabilidad del caficultor.
  // Comisión por defecto. El valor vigente se lee de Firestore configurations/comision
  // (campo porcentaje), igual que en Android: ver obtenerComisionPct en comision.ts.
  // Este 0 solo se usa si ese documento no existe o no se puede leer.
  COMISION_PORCENTAJE: 0,           // Beta sin comisión (decidido el 2026-12-14)
  // Registro como socio de cooperativa: apagado mientras no se trabaja con cooperativas (17 dic 2026).
  // Quien ya se registró así la sigue viendo.
  COOPERATIVA_HABILITADA: false,
  DELIVERY_CENTS: 0,                // Envío coordina el caficultor directo al negocio
  MAX_DELIVERY_CENTS: 200_000,      // Tope del envío de un pedido (= maxDeliveryCents en firestore.rules)

  // Seguro de carga (business-rules SEG-01..05). Solo B2B; al consumidor (B2C) nunca se le cobra.
  // Único lugar donde se definen: pantallas, cálculos y cobros leen de aquí (ver calcularSeguroCarga).
  UMBRAL_SEGURO_CARGA_CENTS: 50000, // S/ 500 de productos: desde aquí el seguro B2B es obligatorio
  SEGURO_CARGA_PCT: 1,              // % del valor de los productos

  // Datos de pago — leer de variables de entorno (definir en .env.local o en Firebase Hosting env)
  YAPE_NUMERO: (import.meta.env.VITE_YAPE_NUMERO as string) || '',
  BCP_CCI: (import.meta.env.VITE_BCP_CCI as string) || '',
  BCP_TITULAR: (import.meta.env.VITE_BCP_TITULAR as string) || 'AL PASO LIVE S.A.C.',
  BCP_CUENTA: (import.meta.env.VITE_BCP_CUENTA as string) || '',

  // WhatsApp admin para notificaciones
  ADMIN_WHATSAPP: (import.meta.env.VITE_ADMIN_WHATSAPP as string) || '',

  // Generador de IDs de pedido
  PEDIDO_PREFIX: 'ONE',
  PEDIDO_YEAR: new Date().getFullYear(),
} as const

// Precio al negocio = exactamente lo que fija el caficultor por kg × cantidad
// El caficultor ya incluyó tueste, empaque y su margen en precioBaseKgCents.
export function calcularPrecioFinal(precioBaseKgCents: number, formato: '250g' | '500g' | '1kg' | '5kg' | '10kg' | '20kg' | '1quintal' | '1saco'): number {
  const kgs: Record<string, number> = { '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60 }
  return Math.round(precioBaseKgCents * (kgs[formato] ?? 1))
}

// Presentaciones para lotes FIXED (B2C + B2B pequeño volumen)
export const FORMATOS_FIXED: readonly string[] = ['250g', '500g', '1kg', '5kg', '10kg']

// Volúmenes para lotes NEGOTIABLE (B2B, siempre mayorista) — PR-05
export const FORMATOS_NEGOTIABLE: readonly string[] = ['10kg', '20kg', '1quintal', '1saco']

// Colecciones Firestore
export const ONE_COLLECTIONS = {
  CAFICULTORES: 'one_caficultores',
  PRODUCTOS: 'one_productos',
  PEDIDOS: 'one_pedidos',
  USUARIOS: 'one_usuarios',
  KITS: 'one_kits',
  CALIFICACIONES_CAFICULTOR: 'one_calificaciones_caficultor',
  CALIFICACIONES_CAFETERIA: 'one_calificaciones_cafeteria',
  MENUS: 'one_menus',
  MENSAJES: 'one_mensajes',
  UBIGEOS: 'ubigeos',
  MUESTRAS: 'one_muestras',
  COTIZACIONES: 'one_cotizaciones',
  PAGOS_CAFICULTOR: 'one_pagos_caficultor',
  EVIDENCIAS: 'one_evidencias',
  RECLAMOS: 'one_reclamos',
  REPOSICIONES: 'one_reposiciones',
  INCIDENTES: 'one_incidentes',
  // Copia pública de caficultor.logistica (solo envío): la lee el comprador, que no puede leer
  // el perfil de un caficultor con KYC o habilitación de tostado.
  LOGISTICA: 'one_logistica',
  COTIZACIONES_FLETE: 'one_cotizaciones_flete',   // solo la escribe lambda/cotizar-flete
} as const

/** Campos de caficultor.logistica que se copian a one_logistica (solo envío, nada personal). */
export const CAMPOS_LOGISTICA_PUBLICA = [
  'ubigeo', 'departamento', 'provincia', 'distrito', 'origenTexto',
  'agencias', 'agenciasMap', 'agenciasActivas', 'agenciasPermiteDomicilio', 'agenciasDetalle',
  'gratisTostadoActivo', 'gratisTostadoKg', 'gratisVerdeActivo', 'gratisVerdeKg', 
  'gratisAgenciaActivo', 'gratisAgenciaKg', 'gratisDomicilioActivo', 'gratisDomicilioKg',
  'tarifaFijaAgenciaSoles', 'tarifaFijaDomicilioSoles',
] as const

// ─── Design system dark unificado ───────────────────────────────────────────
// Netflix-style: bg oscuro #0a0a0a, cards #141414, crema, terra, sage
export const C = {
  bg: '#0a0a0a',
  card: '#141414',
  cardHover: '#1e1e1e',
  border: '#2a2a2a',
  cream: '#f4ece1',
  creamMuted: '#c4b297',
  terra: '#c96e4b',
  terraHover: '#b85d3a',
  sage: '#8faf8a',
  green: '#1f3028',
  white: '#ffffff',
  muted: '#666666',
  yellow: '#f39c12',
  red: '#e74c3c',
  blue: '#4a90c4',
  purple: '#9b59b6',
  text: '#e8e0d8',
  textSub: '#a09080',
} as const

// ─── Etiquetas de proceso para UI
export const PROCESO_LABELS: Record<string, string> = {
  lavado: 'Lavado',
  natural: 'Natural',
  honey: 'Honey',
  anaerobico: 'Anaeróbico',
}

// Etiquetas de formato para UI
export const FORMATO_LABELS: Record<string, string> = {
  '250g':     '250 g',
  '500g':     '500 g',
  '1kg':      '1 kg',
  '5kg':      '5 kg',
  '10kg':     '10 kg',
  '20kg':     '20 kg',
  '1quintal': '1 quintal (46 kg)',
  '1saco':    '1 saco (~60 kg)',
}

// Etiquetas de estado de pago para UI
export const PAGO_STATUS_LABELS: Record<string, string> = {
  pendiente: 'Pendiente de pago',
  voucher_subido: 'Voucher enviado',
  verificado: 'Pago verificado',
  rechazado: 'Pago rechazado',
}

// Etiquetas de estado de logística para UI
export const LOGISTICA_STATUS_LABELS: Record<string, string> = {
  preparando: 'Preparando',
  despachado: 'En camino',
  entregado: 'Entregado',
}

/**
 * Calcula la comisión de TunayWasi y el neto del caficultor a partir del monto bruto.
 * Usa ONE_CONFIG.COMISION_PORCENTAJE salvo que se pase otro porcentaje
 * (por ejemplo, el que quedó guardado en un cobro ya creado).
 */
/** Seguro de carga de un pedido: solo B2B y desde el umbral; 0 en cualquier otro caso (SEG-02/03/04). */
export function calcularSeguroCarga(productosCents: number, esB2b: boolean): number {
  if (!esB2b || productosCents < ONE_CONFIG.UMBRAL_SEGURO_CARGA_CENTS) return 0
  return Math.round(productosCents * ONE_CONFIG.SEGURO_CARGA_PCT / 100)
}

/** El pedido supera el umbral del seguro (sirve también para el aviso al caficultor en B2C, SEG-06). */
export function superaUmbralSeguro(productosCents: number): boolean {
  return productosCents >= ONE_CONFIG.UMBRAL_SEGURO_CARGA_CENTS
}

export function calcularComision(
  brutoCents: number,
  porcentaje: number = ONE_CONFIG.COMISION_PORCENTAJE,
): { porcentaje: number; comisionCents: number; netoCents: number } {
  const comisionCents = Math.round(brutoCents * porcentaje / 100)
  return { porcentaje, comisionCents, netoCents: brutoCents - comisionCents }
}
